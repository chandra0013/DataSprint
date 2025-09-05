
// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, Allocation } from '@/lib/data';
import { CITIES } from '@/lib/data';
import { calculateDistance, getSimulatedTraffic, getSimulatedWeather } from '@/lib/simulation';
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { fleetAssistant } from '@/ai/flows/fleet-assistant';

const FormSchema = z.object({
  city: z.string(),
  useTraffic: z.string().transform(v => v === 'on').or(z.boolean()),
  useWeather: z.string().transform(v => v === 'on').or(z.boolean()),
  currentTime: z.string(), // ISO string
});

// Helper function to reliably read data files
function loadInitialData(): { vehicles: Vehicle[], demands: Demand[] } | null {
    try {
        const dataDir = path.resolve(process.cwd(), 'data');

        const vehicleFilePath = path.join(dataDir, 'fleet_vehicles.json');
        const vehicleFileContent = fs.readFileSync(vehicleFilePath, 'utf-8');
        const vehicleData = JSON.parse(vehicleFileContent);
        const vehicles: Vehicle[] = vehicleData.vehicles.map((v: any) => ({
            id: v.id,
            position: { lat: parseFloat(v.lat), lng: parseFloat(v.lon) },
            capacity: parseInt(v.capacity, 10),
            status: v.status || 'idle',
            assigned_demand: null,
            earnings: 0,
        }));

        const demandFilePath = path.join(dataDir, 'demand_requests.csv');
        const demandFileContent = fs.readFileSync(demandFilePath, 'utf-8');
        const parsed = Papa.parse(demandFileContent, { header: true, skipEmptyLines: true });
        const demands: Demand[] = parsed.data.map((d: any, index: number) => ({
            id: d.request_id || `D${index + 1}`,
            pickup: { lat: parseFloat(d.pickup_lat), lng: parseFloat(d.pickup_lon) },
            drop: { lat: parseFloat(d.drop_lat), lng: parseFloat(d.drop_lon) },
            requestTime: new Date(d.request_time),
            type: d.type,
            priority: parseInt(d.priority, 10),
            status: 'pending',
            assigned_vehicle: null,
            passengers: parseInt(d.passengers, 10) || 1,
        }));

        return { vehicles, demands };
    } catch (error) {
        console.error("Error loading data files:", error);
        return null;
    }
}

function calculateStats(prevState: OptimizationResult, newVehicles: Vehicle[], newDemands: Demand[], newAllocations: Allocation[], currentTime: string) {
    const busyVehicles = newVehicles.filter(v => v.status !== 'idle' && v.status !== 'maintenance').length;
    const utilization = newVehicles.length > 0 ? (busyVehicles / newVehicles.length) * 100 : 0;

    const assignedDemandsCount = newDemands.filter(d => d.status === 'assigned').length;
    const totalPastDemands = newDemands.filter(d => new Date(d.requestTime) <= new Date(currentTime)).length;
    const assignmentRate = totalPastDemands > 0 ? (assignedDemandsCount / totalPastDemands) * 100 : 0;

    const totalEarnings = newVehicles.reduce((sum, v) => sum + (v.earnings || 0), 0);

    return {
        utilization,
        assignmentRate,
        totalEarnings,
        avgWaitTime: 0, // Placeholder
    };
}


export async function runOptimization(
  prevState: OptimizationResult,
  formData: FormData
): Promise<OptimizationResult> {
  try {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = FormSchema.safeParse(rawData);

    if (!validatedFields.success) {
      console.error("Form validation failed:", validatedFields.error);
      return {
        ...prevState,
        error: "Invalid form data. " + validatedFields.error.errors.map((e) => e.message).join(', '),
      };
    }
    
    const { city, useTraffic, useWeather, currentTime } = validatedFields.data;

    let { vehicles, demands, allocations, logs } = prevState;

    // Load data only on the first run
    if (prevState.vehicles.length === 0 || prevState.demands.length === 0) {
        const initialData = loadInitialData();
        if (!initialData) {
            return { ...prevState, error: "Could not load vehicle or demand data. Please check the data files." };
        }
        vehicles = initialData.vehicles;
        demands = initialData.demands;
        allocations = [];
        logs = ["Simulation initialized. Loaded vehicle and demand data."];
    }
     
    const current_time_obj = new Date(currentTime);
    const newLogs = [...logs];

    // 1. Advance Time
    current_time_obj.setMinutes(current_time_obj.getMinutes() + 5);
    newLogs.push(`Advancing time to ${current_time_obj.toLocaleTimeString()}`);

    // 2. Process due demands
    const activeDemands = demands.filter(d => d.requestTime <= current_time_obj && d.status === 'pending');
    
    if (activeDemands.length > 0) {
      newLogs.push(`Processing ${activeDemands.length} new demands.`);
    } else {
      newLogs.push("No new demands at this time.");
    }
    
    for (const demand of activeDemands) {
      let bestVehicle = null;
      let bestScore = -Infinity;

      for (const vehicle of vehicles) {
        if (vehicle.status !== 'idle' || vehicle.capacity < demand.passengers) {
          continue;
        }

        const distance = calculateDistance(vehicle.position, demand.pickup);
        
        let trafficMultiplier = 1.0;
        if (useTraffic) {
          trafficMultiplier = getSimulatedTraffic(demand.pickup).travelTimeMultiplier;
        }

        let weatherMultiplier = 1.0;
        if (useWeather) {
          weatherMultiplier = getSimulatedWeather(demand.pickup).delayFactor;
        }
        
        const score = (1 / (distance * trafficMultiplier * weatherMultiplier)) + (demand.priority * 0.1);

        if (score > bestScore) {
          bestScore = score;
          bestVehicle = vehicle;
        }
      }

      if (bestVehicle) {
        const vehicleIndex = vehicles.findIndex(v => v.id === bestVehicle.id);
        const demandIndex = demands.findIndex(d => d.id === demand.id);

        vehicles[vehicleIndex].status = 'assigned';
        vehicles[vehicleIndex].assigned_demand = demand.id;
        vehicles[vehicleIndex].earnings += 50.0;
        
        demands[demandIndex].status = 'assigned';
        demands[demandIndex].assigned_vehicle = bestVehicle.id;

        const newAllocation: Allocation = {
            id: `A${allocations.length + 1}`,
            vehicle_id: bestVehicle.id,
            demand_id: demand.id,
            status: 'active',
            created_at: current_time_obj,
        };
        allocations = [...allocations, newAllocation];

        newLogs.push(`✅ Assigned ${bestVehicle.id} to demand ${demand.id} (Priority: ${demand.priority})`);
      } else {
        newLogs.push(`⚠️ No available vehicle for demand ${demand.id}`);
        const demandIndex = demands.findIndex(d => d.id === demand.id);
        if (demands[demandIndex]) {
            demands[demandIndex].status = 'unassigned';
        }
      }
    }
    
    const newStats = calculateStats(prevState, vehicles, demands, allocations, current_time_obj.toISOString());

    return {
      ...prevState,
      vehicles: [...vehicles],
      demands: [...demands],
      allocations: [...allocations],
      logs: newLogs.slice(-10),
      currentTime: current_time_obj.toISOString(),
      mapCenter: CITIES[city] || { lat: 17.385044, lng: 78.486671 },
      stats: newStats,
      error: undefined,
    };

  } catch (error) {
    console.error("Optimization Error:", error);
    return {
      ...prevState,
      error: `An unexpected error occurred: ${error.message}. Please check the backend service and try again.`,
    };
  }
}

export async function getAIAssistantResponse(
  fleetState: string,
  userQuery?: string
): Promise<{ response: string }> {
  try {
    const result = await fleetAssistant({
      fleetState,
      userQuery,
    });
    return result;
  } catch (error) {
    console.error('Error getting AI assistant response:', error);
    return { response: 'Sorry, I encountered an error. Please try again.' };
  }
}
