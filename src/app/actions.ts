
// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, Allocation } from '@/lib/data';
import { CITIES } from '@/lib/data';
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';

const FormSchema = z.object({
  city: z.string(),
  useTraffic: z.string().transform(v => v === 'on'),
  useWeather: z.string().transform(v => v === 'on'),
  currentTime: z.string(), // ISO string
});

// Helper function to reliably read data files
function loadInitialData() {
    try {
        const dataDir = path.join(process.cwd(), 'data');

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

    const payload = {
        vehicles: vehicles,
        demands: demands.map(d => ({...d, requestTime: d.requestTime.toISOString()})), // Serialize dates
        allocations: allocations,
        current_time: currentTime,
        use_traffic: useTraffic,
        use_weather: useWeather
    };
    
    const backendUrl = process.env.PYTHON_BACKEND_URL;
    if (!backendUrl || backendUrl.includes("your-python-backend-url")) {
        return {
           ...prevState,
           vehicles,
           demands,
           logs: [...logs, "Backend not configured. Running in offline simulation mode."],
           error: "Python backend URL is not configured. Please set PYTHON_BACKEND_URL in your .env file."
        };
    }
    
    const response = await fetch(`${backendUrl}/run_simulation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store'
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Backend error:', errorText);
        return { 
          ...prevState, 
          error: `Backend simulation failed: ${response.status}. ${errorText}`
        };
    }

    const result = await response.json();

    // Deserialize dates from backend response
    const updatedDemands = result.demands.map(d => ({ ...d, requestTime: new Date(d.requestTime) }));
    const updatedAllocations = result.allocations.map(a => ({...a, created_at: new Date(a.created_at)}));

    const newLogs = [...logs, ...result.logs].slice(-10); // Keep last 10 logs

    return {
      ...prevState,
      vehicles: result.vehicles,
      demands: updatedDemands,
      allocations: updatedAllocations,
      logs: newLogs,
      currentTime: result.current_time,
      mapCenter: CITIES[city] || { lat: 17.385044, lng: 78.486671 },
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
