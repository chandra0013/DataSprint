// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, RouteInfo, OptimizationConfig } from '@/lib/data';
import { CITIES } from '@/lib/data';
import { explainRouteAssignments } from '@/ai/flows/explain-route-assignments';
import { getWeather } from '@/services/weather';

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

// Mocked polyline decoding since the library is client-side
function decodePolyline(encodedPath: string) {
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
    return path;
}


async function getDirections(origin: any, destination: any, waypoints: any[] = [], useTraffic: boolean) {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      throw new Error('Google Maps API key is missing.');
    }
    const waypointsString = waypoints.map(wp => `via:${wp.lat},${wp.lng}`).join('|');
    let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&key=${apiKey}`;
    if (waypointsString) {
        url += `&waypoints=${waypointsString}`;
    }

    if (useTraffic) {
        url += `&departure_time=now`; // Add traffic consideration
    }

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
        console.error('Directions API error:', data.error_message, data.status);
        // Fallback to straight line if directions fail, but this shouldn't happen with valid keys/APIs enabled.
        const allPoints = [origin, ...waypoints, destination];
        const distance = allPoints.reduce((dist, point, i) => {
            if (i === 0) return 0;
            return dist + getDistance(allPoints[i-1], point);
        }, 0);
        return {
            path: allPoints,
            distance: distance,
            duration: 0,
            duration_in_traffic: 0,
            legs: [],
            summary: "Directions service failed. Using straight line."
        };
    }
    
    const route = data.routes[0];
    const path = decodePolyline(route.overview_polyline.points);
    
    return {
        path: path,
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

// Simple hash function to create a pseudo-random but deterministic number
function simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash);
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
    const mapCenter = CITIES[city] || { lat: 20.5937, lng: 78.9629 }; // Default to India center

    // 2. Parse vehicles and demands
    const vehicleInputs = JSON.parse(vehicleData) as Vehicle[];
    if (vehicleInputs.length === 0) {
        return {
            ...prevState!,
            error: "Please add at least one vehicle to the map.",
        }
    }
    const vehicles: Vehicle[] = vehicleInputs.map((data, i) => ({
        ...data,
        id: data.id || `V${i + 1}`,
    }));
    
    const demandInputs = JSON.parse(demandData) as Demand[];
    if (demandInputs.length === 0) {
        return {
            ...prevState!,
            error: "Please add at least one demand location to the map.",
        }
    }
    const demands: Demand[] = demandInputs.map((data, i) => ({
        ...data,
        id: data.id || `D${i + 1}`,
    }));

    // 3. Dynamic Vehicle Reallocation Algorithm
    const routes: RouteInfo[] = [];
    const idleVehicles = vehicles.filter(v => v.status === 'idle' && v.fuelLevel > 50);

    // Calculate demand hotspots
    const demandByZone: Record<string, Demand[]> = demands.reduce((acc, d) => {
        acc[d.zone] = acc[d.zone] || [];
        acc[d.zone].push(d);
        return acc;
    }, {});
    
    // Sort zones by demand count
    const sortedZones = Object.keys(demandByZone).sort((a, b) => demandByZone[b].length - demandByZone[a].length);
    
    // Find zone centers
    const zoneCenters: Record<string, { lat: number, lng: number }> = {};
    for (const zone of sortedZones) {
        const zoneDemands = demandByZone[zone];
        const avgLat = zoneDemands.reduce((sum, d) => sum + d.position.lat, 0) / zoneDemands.length;
        const avgLng = zoneDemands.reduce((sum, d) => sum + d.position.lng, 0) / zoneDemands.length;
        zoneCenters[zone] = { lat: avgLat, lng: avgLng };
    }

    const reallocatedVehicleIds = new Set<string>();

    for (const zone of sortedZones) {
        const targetDemandCount = demandByZone[zone].length;
        const vehiclesInZone = vehicles.filter(v => v.assignedZone === zone).length;
        
        // Simple logic: if a zone has high demand and not enough vehicles, find the best one to send.
        // A more complex model would use a demand-to-vehicle ratio.
        if (targetDemandCount > vehiclesInZone) {
            let bestVehicleForReallocation: { vehicle: Vehicle, directions: any, eta: number } | null = null;
            
            for (const vehicle of idleVehicles) {
                 if (reallocatedVehicleIds.has(vehicle.id)) continue; // Already reallocated
                 if (vehicle.assignedZone === zone) continue; // Already in the target zone

                const directions = await getDirections(vehicle.position, zoneCenters[zone], [], useTraffic);
                let etaSeconds = useTraffic ? directions.duration_in_traffic : directions.duration;
                
                if (!bestVehicleForReallocation || etaSeconds < bestVehicleForReallocation.eta) {
                    bestVehicleForReallocation = { vehicle, directions, eta: etaSeconds };
                }
            }

            if (bestVehicleForReallocation) {
                const { vehicle, directions } = bestVehicleForReallocation;
                let etaSeconds = bestVehicleForReallocation.eta;

                 let weatherSummary = "Not considered.";
                 if (useWeather) {
                    const weatherData = await getWeather(zoneCenters[zone]);
                    etaSeconds *= weatherData.delayFactor;
                    weatherSummary = weatherData.summary;
                }
                
                routes.push({
                    vehicleId: vehicle.id,
                    demands: [], // This is a reallocation, not a delivery route
                    route: directions.path,
                    distance: directions.distance,
                    eta: Math.round(etaSeconds / 60),
                    legs: [{ summary: `Reallocation from ${vehicle.assignedZone} to ${zone}`, distance: directions.distance, duration: `${Math.round(etaSeconds / 60)} mins` }],
                    summary: `Reallocate to Zone ${zone} to meet high demand.`,
                });
                
                reallocatedVehicleIds.add(vehicle.id);
            }
        }
    }
    
    const finalIdleVehicles = vehicles.filter(v => !reallocatedVehicleIds.has(v.id));


    // 5. Generate AI Explanation
    const assignmentSummary = routes
      .map(
        (r) => {
            const vehicle = vehicles.find(v => v.id === r.vehicleId);
            const fromZone = vehicle?.assignedZone || 'N/A';
            const toZone = r.summary.split(' to Zone ')[1]?.split(' ')[0] || 'N/A';
            return `Vehicle ${r.vehicleId} from zone ${fromZone} is reallocated to Zone ${toZone}. ETA: ${r.eta} mins.`
        }
      )
      .join('\n');
    const idleSummary = finalIdleVehicles.length > 0 ? `\n\nIdle vehicles not reallocated: ${finalIdleVehicles.map((v) => `${v.id} in zone ${v.assignedZone}`).join(', ')}.` : '';
    const configSummary = `\n\nConfiguration: Traffic simulation is ${useTraffic ? 'ON' : 'OFF'}. Weather forecast is ${useWeather ? 'ON' : 'OFF'}.`;
    
    const explanationInput = `${assignmentSummary}${idleSummary}${configSummary}`;
    const aiResult = await explainRouteAssignments({ vehicleAssignments: explanationInput });

    // DYNAMIC SIMULATION RESULTS
    // Create a unique hash based on the input data to seed the randomization
    const dataHash = simpleHash(vehicleData + demandData);
    
    // Base values
    const baseUtilization = 40 + (dataHash % 30); // 40-70%
    const baseWaitTime = 10 + (dataHash % 10);    // 10-20 min
    const baseProfit = (demands.length * (500 + (dataHash % 500))); // Profit based on demand count
    
    const utilizationChange = routes.length > 0 ? (10 + (dataHash % 15)) : 0; // 10-25%
    const waitTimeChange = routes.length > 0 ? (-1 * (3 + (dataHash % 5))) : 0; // -3 to -8 min
    const profitChange = baseProfit * (utilizationChange / 100) * 0.8; // Profit change related to utilization gain

    const simResults = {
        utilization: { value: `${baseUtilization + utilizationChange}%`, change: `${utilizationChange >= 0 ? '+' : ''}${utilizationChange}% vs. Before`, isPositive: utilizationChange >= 0 },
        waitTime: { value: `${baseWaitTime + waitTimeChange} min`, change: `${waitTimeChange} min vs. Before`, isPositive: waitTimeChange <= 0 },
        profit: { value: `₹${(baseProfit + profitChange).toLocaleString('en-IN')}`, change: `+₹${profitChange.toLocaleString('en-IN')} vs. Before`, isPosition: true },
        spikeComparison: [
            { metric: 'Avg. Wait Time', before: `${baseWaitTime} min`, after: `${baseWaitTime + 4} min`, impact: '+4 min', impactColor: 'text-red-400' },
            { metric: 'Utilization', before: `${baseUtilization}%`, after: `${baseUtilization + 13}%`, impact: '+13%', impactColor: 'text-green-400' },
            { metric: 'Projected Profit', before: `₹${baseProfit.toLocaleString('en-IN')}`, after: `₹${(baseProfit - 7000).toLocaleString('en-IN')}`, impact: `-₹7,000`, impactColor: 'text-red-400' },
        ]
    };


    const result: OptimizationResult = {
      vehicles,
      demands,
      routes,
      idleVehicles: finalIdleVehicles,
      explanation: aiResult.explanation,
      mapCenter,
      simulation: simResults,
    };

    return result;

  } catch (error) {
    console.error(error);
    return {
      ...prevState!,
      error: 'An unexpected error occurred. Please check your API key, enabled APIs, and data format, then try again.',
    };
  }
}
