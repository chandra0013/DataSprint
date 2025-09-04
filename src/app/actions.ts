
// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, RouteInfo, Allocation } from '@/lib/data';
import { CITIES } from '@/lib/data';
import { explainRouteAssignments } from '@/ai/flows/explain-route-assignments';
import { getWeather } from '@/services/weather';
import fs from 'fs/promises';
import path from 'path';
import Papa from 'papaparse';

const FormSchema = z.object({
  city: z.string(),
  useTraffic: z.string().transform(v => v === 'true'),
  useWeather: z.string().transform(v => v === 'true'),
  currentTime: z.string(), // ISO string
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

  return R * c / 1000; // in km
}

async function getDirections(origin: any, destination: any, useTraffic: boolean) {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      throw new Error('Google Maps API key is missing.');
    }
    let url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&key=${apiKey}`;

    if (useTraffic) {
        url += `&departure_time=now`;
    }

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
        console.error('Directions API error:', data.error_message, data.status);
        const distance = getDistance(origin, destination) * 1000; // in meters
        return {
            distance: distance,
            duration: distance / 15, // Assume avg speed of 15m/s (~54km/h)
            summary: "Directions API Failed"
        };
    }
    
    const route = data.routes[0].legs[0];
    return {
        distance: route.distance.value, // in meters
        duration: useTraffic ? route.duration_in_traffic.value : route.duration.value, // in seconds
        summary: route.summary,
    };
}


async function loadFleetData(): Promise<Vehicle[]> {
    const filePath = path.join(process.cwd(), 'data', 'fleet_vehicles.json');
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const data = JSON.parse(fileContent);
    return data.vehicles.map((v: any) => ({
        ...v,
        position: { lat: v.lat, lng: v.lon },
        fuelLevel: v.fuel,
    }));
}

async function loadDemandData(): Promise<Demand[]> {
    const filePath = path.join(process.cwd(), 'data', 'demand_requests.csv');
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const parsed = Papa.parse(fileContent, { header: true, skipEmptyLines: true });

    return parsed.data.map((d: any) => ({
        id: d.request_id,
        pickup: { lat: parseFloat(d.pickup_lat), lng: parseFloat(d.pickup_lon) },
        drop: { lat: parseFloat(d.drop_lat), lng: parseFloat(d.drop_lon) },
        requestTime: new Date(d.request_time),
        type: d.type,
        priority: parseInt(d.priority, 10),
        status: 'pending',
        zone: d.zone,
        passengers: parseInt(d.passengers, 10) || 1
    }));
}

export async function runOptimization(
  prevState: OptimizationResult,
  formData: FormData
): Promise<OptimizationResult> {
  try {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = FormSchema.safeParse(rawData);

    if (!validatedFields.success) {
      console.log(validatedFields.error.errors)
      return {
        ...prevState,
        error: validatedFields.error.errors.map((e) => e.message).join(', '),
      };
    }

    const { 
        city,
        useTraffic,
        useWeather,
        currentTime: currentTimeISO
    } = validatedFields.data;

    const currentTime = new Date(currentTimeISO);
    const newTime = new Date(currentTime.getTime() + 5 * 60000); // Advance time by 5 minutes

    const vehicles = prevState.vehicles.length > 0 ? prevState.vehicles : await loadFleetData();
    const demands = prevState.demands.length > 0 ? prevState.demands : await loadDemandData();
    const allocations = prevState.allocations || [];
    const logs = prevState.logs || [];
    
    // Process demands that are due
    const activeDemands = demands.filter(d => d.requestTime <= newTime && d.status === 'pending');
    
    if (activeDemands.length > 0) {
        logs.push(`[${newTime.toLocaleTimeString()}] Processing ${activeDemands.length} new demand(s).`);
    } else {
        logs.push(`[${newTime.toLocaleTimeString()}] No new demands. Checking simulation state.`);
    }

    for (const demand of activeDemands) {
        const availableVehicles = vehicles.filter(v => v.status === 'idle' && v.fuelLevel > 30);
        
        if (availableVehicles.length === 0) {
            logs.push(`[${newTime.toLocaleTimeString()}] ⚠️ No available vehicles for demand ${demand.id}.`);
            demand.status = 'unassigned';
            continue;
        }

        let bestVehicle = null;
        let bestScore = -Infinity;
        let bestVehicleInfo = {};

        for (const vehicle of availableVehicles) {
            if (vehicle.capacity < demand.passengers) continue;

            const distance = getDistance(vehicle.position, demand.pickup); // in km

            // Get real-time data multipliers
            const trafficData = useTraffic ? await getDirections(vehicle.position, demand.pickup, true) : { duration: (distance * 1000) / 15 };
            const weatherData = useWeather ? await getWeather(demand.pickup) : { delayFactor: 1.0, summary: "Not considered" };
            
            const travelTime = (trafficData.duration * weatherData.delayFactor) / 60; // in minutes

            // Scoring (lower is better, so we use negative scores for maximization)
            const distanceScore = -distance * 0.4;
            const zoneScore = (vehicle.assignedZone === demand.zone ? 1 : 0) * 0.25;
            const fuelScore = (vehicle.fuelLevel / 100) * 0.20;
            const capacityScore = (1 - (Math.abs(vehicle.capacity - demand.passengers) / 10)) * 0.15; // penalize large differences
            
            const finalScore = distanceScore + zoneScore + fuelScore + capacityScore;

            if (finalScore > bestScore) {
                bestScore = finalScore;
                bestVehicle = vehicle;
                bestVehicleInfo = { distance, travelTime, weatherSummary: weatherData.summary, finalScore };
            }
        }

        if (bestVehicle) {
            // Assign vehicle
            bestVehicle.status = 'busy';
            demand.status = 'assigned';
            
            const newAllocation: Allocation = {
                id: `A${allocations.length + 1}`,
                vehicleId: bestVehicle.id,
                demandId: demand.id,
                status: 'active',
                created_at: newTime,
                reasoning: `Assigned due to best score (${bestScore.toFixed(2)}). Factors: Distance ${bestVehicleInfo.distance.toFixed(2)}km, Zone match: ${bestVehicle.assignedZone === demand.zone}, Fuel: ${bestVehicle.fuelLevel}%.`,
                route: {
                  vehicleToPickup: {
                    distance: bestVehicleInfo.distance,
                    eta: bestVehicleInfo.travelTime
                  }
                }
            };
            allocations.push(newAllocation);
            logs.push(`[${newTime.toLocaleTimeString()}] ✅ Assigned ${bestVehicle.id} to demand ${demand.id} (Priority: ${demand.priority}).`);

        } else {
            demand.status = 'unassigned';
            logs.push(`[${newTime.toLocaleTimeString()}] ⚠️ No suitable vehicle for demand ${demand.id}.`);
        }
    }
    
    // Update map center
    const mapCenter = CITIES[city] || { lat: 17.385044, lng: 78.486671 };

    // Final result
    const result: OptimizationResult = {
      vehicles,
      demands,
      allocations,
      logs,
      currentTime: newTime.toISOString(),
      mapCenter,
    };

    return result;

  } catch (error) {
    console.error(error);
    return {
      ...prevState,
      error: `An unexpected error occurred: ${error.message}. Please check data files and try again.`,
    };
  }
}
