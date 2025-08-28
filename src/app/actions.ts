// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, RouteInfo, OptimizationConfig } from '@/lib/data';
import { CITIES } from '@/lib/data';
import { explainRouteAssignments } from '@/ai/flows/explain-route-assignments';

const FormSchema = z.object({
  fleetMode: z.string(),
  inputType: z.enum(['csv', 'manual']),
  city: z.string().optional(),
  vehicles: z.string(), // Can be CSV data or JSON string of locations
  demands: z.string(), // Can be CSV data or JSON string of locations
  rain: z.string().optional(),
  traffic: z.string().optional(),
  demandHotspots: z.string().optional(),
});


// Mock Geocoding Data Store
const geocodeCache = new Map<string, { lat: number; lng: number }>();

function getMockCoords(key: string, center: { lat: number; lng: number }) {
  if (geocodeCache.has(key)) {
    return geocodeCache.get(key)!;
  }
  const coords = {
    lat: center.lat + (Math.random() - 0.5) * 0.1,
    lng: center.lng + (Math.random() - 0.5) * 0.1,
  };
  geocodeCache.set(key, coords);
  return coords;
}

// Haversine distance calculation
function getDistance(pos1: { lat: number; lng: number }, pos2: { lat: number; lng: number }) {
  const R = 6371e3; // metres
  const φ1 = (pos1.lat * Math.PI) / 180;
  const φ2 = (pos2.lat * Math.PI) / 180;
  const Δφ = ((pos2.lat - pos1.lat) * Math.PI) / 180;
  const Δλ = ((pos2.lng - pos1.lng) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in metres
}

async function getDirections(origin: any, destination: any, waypoints: any[] = []) {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      throw new Error('Google Maps API key is missing.');
    }
    const waypointString = waypoints.map(wp => `via:${wp.lat},${wp.lng}`).join('|');
    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&waypoints=${waypointString}&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
        console.error('Directions API error:', data.error_message);
        // Fallback to straight line if directions fail
        const allPoints = [origin, ...waypoints, destination];
        return {
            path: allPoints,
            distance: allPoints.reduce((dist, point, i) => {
                if (i === 0) return 0;
                return dist + getDistance(allPoints[i-1], point);
            }, 0),
            duration: 0,
        };
    }

    const leg = data.routes[0].legs[0];
    const path = google.maps.geometry.encoding.decodePath(data.routes[0].overview_polyline.points);
    
    return {
        path: path.map(p => ({lat: p.lat(), lng: p.lng()})),
        distance: data.routes[0].legs.reduce((acc: number, leg: any) => acc + leg.distance.value, 0),
        duration: data.routes[0].legs.reduce((acc: number, leg: any) => acc + leg.duration.value, 0), // in seconds
    };
}


export async function runOptimization(
  prevState: OptimizationResult | undefined,
  formData: FormData
): Promise<OptimizationResult> {
  try {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = FormSchema.safeParse(rawData);

    if (!validatedFields.success) {
      return {
        ...prevState!,
        error: validatedFields.error.errors.map((e) => e.message).join(', '),
      };
    }

    const { 
        fleetMode, 
        inputType, 
        city,
        vehicles: vehicleData, 
        demands: demandData,
        rain,
        traffic
    } = validatedFields.data;

    const config: OptimizationConfig = {
        fleetMode,
        rain: rain === 'on',
        traffic: traffic === 'on',
        demandHotspots: rawData.demandHotspots === 'on',
    }

    // 1. Determine map center
    const mapCenter = CITIES[city || 'San Francisco'];
    geocodeCache.clear();

    // 2. Parse vehicles and demands based on input type
    let vehicles: Vehicle[];
    let demands: Demand[];

    if (inputType === 'manual') {
        const vehiclePositions = JSON.parse(vehicleData) as {lat: number, lng: number}[];
        if (vehiclePositions.length === 0) {
            return {
                ...prevState!,
                error: "Please add at least one vehicle to the map.",
            }
        }
        vehicles = vehiclePositions.map((pos, i) => ({
            id: `V${i + 1}`,
            address: `Vehicle Location ${i+1}`,
            parcels: 10, // Default capacity
            position: pos,
        }));
        
        const demandPositions = JSON.parse(demandData) as {lat: number, lng: number}[];
        if (demandPositions.length === 0) {
            return {
                ...prevState!,
                error: "Please add at least one demand location to the map.",
            }
        }
        demands = demandPositions.map((pos, i) => ({
            id: `D${i + 1}`,
            address: `Demand Location ${i+1}`,
            parcels: 1, // Default parcel count
            position: pos,
        }));

    } else { // CSV
        vehicles = vehicleData
            .split('\n')
            .filter((v) => v.trim() !== '')
            .map((line, i) => ({
                id: `V${i + 1}`,
                address: line.trim(),
                parcels: 10, 
                position: getMockCoords(line.trim(), mapCenter),
            }));

        demands = demandData
            .split('\n')
            .filter((d) => d.trim() !== '')
            .map((line, i) => {
                const match = line.match(/(\d+)\s*parcels?\s*to\s*(.*)/i);
                const address = match ? match[2].trim() : line.trim();
                return {
                    id: `D${i + 1}`,
                    parcels: match ? parseInt(match[1], 10) : 1,
                    address,
                    position: getMockCoords(address, mapCenter),
                };
            });
    }


    // 3. Run Greedy Optimization Algorithm
    const routes: RouteInfo[] = [];
    const assignedDemands = new Set<string>();
    const vehicleAssignments: Record<string, Demand[]> = {};

    vehicles.forEach(v => vehicleAssignments[v.id] = []);
    let availableDemands = [...demands];

    while (availableDemands.length > 0) {
        let bestAssignment: { vehicle: Vehicle; demand: Demand; distance: number } | null = null;

        for (const demand of availableDemands) {
            if (assignedDemands.has(demand.id)) continue;

            for (const vehicle of vehicles) {
                // Simple capacity check
                const currentLoad = vehicleAssignments[vehicle.id].reduce((acc, d) => acc + d.parcels, 0);
                if (currentLoad + demand.parcels > vehicle.parcels) continue;

                const lastPosition = vehicleAssignments[vehicle.id].length > 0
                    ? vehicleAssignments[vehicle.id][vehicleAssignments[vehicle.id].length - 1].position
                    : vehicle.position;

                const distance = getDistance(lastPosition, demand.position);

                if (!bestAssignment || distance < bestAssignment.distance) {
                    bestAssignment = { vehicle, demand, distance };
                }
            }
        }

        if (bestAssignment) {
            const { vehicle, demand } = bestAssignment;
            vehicleAssignments[vehicle.id].push(demand);
            assignedDemands.add(demand.id);
            availableDemands = availableDemands.filter(d => d.id !== demand.id);
        } else {
            // No more assignments possible (e.g., due to capacity)
            break;
        }
    }
    
    // 4. Calculate routes and ETAs with environmental factors
     for (const vehicle of vehicles) {
        const assigned = vehicleAssignments[vehicle.id];
        if (assigned.length > 0) {
            const origin = vehicle.position;
            const destination = assigned[assigned.length-1].position;
            const waypoints = assigned.slice(0, assigned.length-1).map(d => d.position);

            const directions = await getDirections(origin, destination, waypoints);
            
            let etaSeconds = directions.duration;
            // Apply multipliers for rain and traffic
            if (config.rain) etaSeconds *= 1.15;
            if (config.traffic) etaSeconds *= 1.25;

            routes.push({
                vehicleId: vehicle.id,
                demands: assigned,
                route: directions.path,
                distance: directions.distance,
                eta: Math.round(etaSeconds / 60),
            });
        }
    }


    const idleVehicles = vehicles.filter(v => !vehicleAssignments[v.id] || vehicleAssignments[v.id].length === 0);

    // 5. Generate AI Explanation
    const assignmentSummary = routes
      .map(
        (r) =>
          `Vehicle ${r.vehicleId} is assigned to ${r.demands.length} demand(s) at locations ${r.demands.map((d) => d.address).join(', ')}. Estimated route time: ${r.eta} minutes.`
      )
      .join('\n');
    const idleSummary = idleVehicles.length > 0 ? `\nIdle vehicles: ${idleVehicles.map((v) => v.id).join(', ')}.` : '';
    
    const explanationInput = `${assignmentSummary}${idleSummary}`;
    const aiResult = await explainRouteAssignments({ vehicleAssignments: explanationInput });

    // Load geometry library for polyline decoding. This is a bit of a hack for the server action.
    const google = { maps: { geometry: { encoding: {
      decodePath: (encodedPath: string) => {
        let index = 0, len = encodedPath.length;
        let lat = 0, lng = 0;
        const path = [];
    
        while (index < len) {
          let b, shift = 0, result = 0;
          do {
            b = encodedPath.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
          } while (b >= 0x20);
          const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
          lat += dlat;
    
          shift = 0;
          result = 0;
          do {
            b = encodedPath.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
          } while (b >= 0x20);
          const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
          lng += dlng;
    
          path.push({lat: lat / 1e5, lng: lng / 1e5});
        }
        return path.map(p => ({lat: () => p.lat, lng: () => p.lng}));
      }
    }}}}

    return {
      vehicles,
      demands,
      routes,
      idleVehicles,
      explanation: aiResult.explanation,
      mapCenter,
      config,
    };
  } catch (error) {
    console.error(error);
    return {
      ...prevState!,
      error: 'An unexpected error occurred. Please check your data format and try again.',
    };
  }
}
