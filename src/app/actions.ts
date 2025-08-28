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

    for (const vehicle of vehicles) {
      vehicleAssignments[vehicle.id] = [];
    }
    
    // Simple greedy: one demand per vehicle for unassigned vehicles first.
    let unassignedVehicles = vehicles.filter(v => vehicleAssignments[v.id].length === 0);
    const availableDemands = [...demands];

    while(unassignedVehicles.length > 0 && availableDemands.length > 0) {
        let bestPair: { vehicle: Vehicle; demand: Demand; distance: number; } | null = null;

        for(const vehicle of unassignedVehicles) {
            for(const demand of availableDemands) {
                if (assignedDemands.has(demand.id)) continue;

                const distance = getDistance(vehicle.position, demand.position);
                if (!bestPair || distance < bestPair.distance) {
                    bestPair = { vehicle, demand, distance };
                }
            }
        }

        if (bestPair) {
            const { vehicle, demand } = bestPair;
            vehicleAssignments[vehicle.id].push(demand);
            assignedDemands.add(demand.id);
            unassignedVehicles = unassignedVehicles.filter(v => v.id !== vehicle.id);
            const demandIndex = availableDemands.findIndex(d => d.id === demand.id);
            if(demandIndex > -1) {
                availableDemands.splice(demandIndex, 1);
            }
        } else {
            // No more pairings possible
            break;
        }
    }

    // Assign remaining demands to the closest vehicle (that can take more)
    for (const demand of availableDemands) {
        if(assignedDemands.has(demand.id)) continue;
        
        let bestVehicle: Vehicle | null = null;
        let bestDistance = Infinity;
        
        for (const vehicle of vehicles) {
            // Simple capacity check
            if (vehicleAssignments[vehicle.id].length < vehicle.parcels) {
                const lastDemand = vehicleAssignments[vehicle.id][vehicleAssignments[vehicle.id].length-1];
                const lastPosition = lastDemand ? lastDemand.position : vehicle.position;
                const distance = getDistance(lastPosition, demand.position);

                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestVehicle = vehicle;
                }
            }
        }

        if (bestVehicle) {
            vehicleAssignments[bestVehicle.id].push(demand);
            assignedDemands.add(demand.id);
        }
    }
    
    // 4. Calculate routes and ETAs with environmental factors
    const MOCK_SPEED_MPS = 10; // meters per second
    for (const vehicle of vehicles) {
        if (vehicleAssignments[vehicle.id].length > 0) {
            const assigned = vehicleAssignments[vehicle.id];
            const routePoints = [vehicle.position, ...assigned.map(d => d.position)];
            let totalDistance = 0;
            for(let i = 0; i < routePoints.length - 1; i++){
                totalDistance += getDistance(routePoints[i], routePoints[i+1]);
            }

            let etaMinutes = totalDistance / MOCK_SPEED_MPS / 60;
            // Apply multipliers for rain and traffic
            if (config.rain) etaMinutes *= 1.15;
            if (config.traffic) etaMinutes *= 1.25;

            routes.push({
                vehicleId: vehicle.id,
                demands: assigned,
                route: routePoints,
                distance: totalDistance,
                eta: Math.round(etaMinutes),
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
