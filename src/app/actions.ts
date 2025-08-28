// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, RouteInfo, OptimizationConfig } from '@/lib/data';
import { CITIES } from '@/lib/data';
import { explainRouteAssignments } from '@/ai/flows/explain-route-assignments';

const FormSchema = z.object({
  city: z.string(),
  vehicles: z.string(), // JSON string of vehicle objects
  demands: z.string(),  // JSON string of demand objects
  useTraffic: z.string().transform(v => v === 'true'),
  useWeather: z.string().transform(v => v === 'true'),
});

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

async function getDirections(origin: any, destination: any, waypoints: any[] = [], useTraffic: boolean) {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      throw new Error('Google Maps API key is missing.');
    }
    const waypointsString = waypoints.map(wp => `${wp.lat},${wp.lng}`).join('|');
    let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&waypoints=${waypointsString}&key=${apiKey}`;

    if (useTraffic) {
        url += `&departure_time=now`; // Add traffic consideration
    }

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
        console.error('Directions API error:', data.error_message, data.status);
         // Fallback to straight line if directions fail
        const allPoints = [origin, ...waypoints, destination];
        const route = {
            path: allPoints,
            distance: allPoints.reduce((dist, point, i) => {
                if (i === 0) return 0;
                return dist + getDistance(allPoints[i-1], point);
            }, 0),
            duration: 0,
            duration_in_traffic: 0,
            legs: [],
            summary: "Directions service failed. Using straight line."
        };
        return route;
    }
    
    const route = data.routes[0];
    const path = google.maps.geometry.encoding.decodePath(route.overview_polyline.points);
    
    return {
        path: path.map(p => ({lat: p.lat(), lng: p.lng()})),
        distance: route.legs.reduce((acc: number, leg: any) => acc + leg.distance.value, 0),
        duration: route.legs.reduce((acc: number, leg: any) => acc + leg.duration.value, 0), // in seconds
        duration_in_traffic: route.legs.reduce((acc: number, leg: any) => acc + (leg.duration_in_traffic?.value || leg.duration.value), 0),
        legs: route.legs.map((leg: any) => ({
          summary: leg.start_address + " to " + leg.end_address,
          distance: leg.distance.text,
          duration: leg.duration_in_traffic?.text || leg.duration.text
        })),
        summary: route.summary,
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
      console.log(validatedFields.error.errors)
      return {
        ...prevState!,
        error: validatedFields.error.errors.map((e) => e.message).join(', '),
      };
    }

    const { 
        city,
        vehicles: vehicleData, 
        demands: demandData,
        useTraffic,
        useWeather,
    } = validatedFields.data;

    // 1. Determine map center
    const mapCenter = CITIES[city || 'San Francisco'];

    // 2. Parse vehicles and demands
    const vehicleInputs = JSON.parse(vehicleData) as {address: string, position: {lat: number, lng: number}}[];
    if (vehicleInputs.length === 0) {
        return {
            ...prevState!,
            error: "Please add at least one vehicle to the map.",
        }
    }
    const vehicles: Vehicle[] = vehicleInputs.map((data, i) => ({
        id: `V${i + 1}`,
        address: data.address,
        parcels: 10, // Default capacity
        position: data.position,
    }));
    
    const demandInputs = JSON.parse(demandData) as {address: string, parcels: number, position: {lat: number, lng: number}}[];
    if (demandInputs.length === 0) {
        return {
            ...prevState!,
            error: "Please add at least one demand location to the map.",
        }
    }
    const demands: Demand[] = demandInputs.map((data, i) => ({
        id: `D${i + 1}`,
        ...data
    }));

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
            break; // No more assignments possible
        }
    }
    
    // 4. Calculate routes and ETAs
     for (const vehicle of vehicles) {
        const assigned = vehicleAssignments[vehicle.id];
        if (assigned.length > 0) {
            const origin = vehicle.position;
            const destination = assigned[assigned.length-1].position;
            const waypoints = assigned.slice(0, assigned.length-1).map(d => d.position);

            const directions = await getDirections(origin, destination, waypoints, useTraffic);
            
            // Apply weather delay if toggled
            let etaSeconds = useTraffic ? directions.duration_in_traffic : directions.duration;
            if (useWeather) {
                etaSeconds *= 1.25; // Add 25% delay for weather
            }


            routes.push({
                vehicleId: vehicle.id,
                demands: assigned,
                route: directions.path,
                distance: directions.distance,
                eta: Math.round(etaSeconds / 60),
                legs: directions.legs,
                summary: directions.summary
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
    const configSummary = `\nConfiguration: Traffic (${useTraffic ? 'ON' : 'OFF'}), Weather (${useWeather ? 'ON' : 'OFF'})`;
    
    const explanationInput = `${assignmentSummary}${idleSummary}${configSummary}`;
    const aiResult = await explainRouteAssignments({ vehicleAssignments: explanationInput });

    // Load geometry library for polyline decoding.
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
      },
      // Added spherical for animation calculation
      spherical: {
          computeDistanceBetween: (from, to) => getDistance(from.toJSON(), to.toJSON()),
          interpolate: (from, to, fraction) => {
              const fromLatLng = from.toJSON();
              const toLatLng = to.toJSON();
              const lat = fromLatLng.lat + (toLatLng.lat - fromLatLng.lat) * fraction;
              const lng = fromLatLng.lng + (toLatLng.lng - fromLatLng.lng) * fraction;
              return { toJSON: () => ({lat, lng}) };
          }
      }
    }}}}

    return {
      vehicles,
      demands,
      routes,
      idleVehicles,
      explanation: aiResult.explanation,
      mapCenter,
    };
  } catch (error) {
    console.error(error);
    return {
      ...prevState!,
      error: 'An unexpected error occurred. Please check your data format and try again.',
    };
  }
}
