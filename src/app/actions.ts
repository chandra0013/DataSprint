
// @ts-nocheck
'use server';

import { z } from 'zod';
import type { OptimizationResult, Vehicle, Demand, Allocation } from '@/lib/data';
import { CITIES } from '@/lib/data';
import fs from 'fs/promises';
import path from 'path';
import Papa from 'papaparse';

const FormSchema = z.object({
  city: z.string(),
  useTraffic: z.string().transform(v => v === 'true'),
  useWeather: z.string().transform(v => v === 'true'),
  currentTime: z.string(), // ISO string
});

async function loadInitialData() {
    const vehicleFilePath = path.join(process.cwd(), 'data', 'fleet_vehicles.json');
    const vehicleFileContent = await fs.readFile(vehicleFilePath, 'utf-8');
    const vehicleData = JSON.parse(vehicleFileContent);
    const vehicles: Vehicle[] = vehicleData.vehicles.map((v: any) => ({
        ...v,
        position: { lat: v.lat, lng: v.lon },
        fuelLevel: v.fuel,
    }));

    const demandFilePath = path.join(process.cwd(), 'data', 'demand_requests.csv');
    const demandFileContent = await fs.readFile(demandFilePath, 'utf-8');
    const parsed = Papa.parse(demandFileContent, { header: true, skipEmptyLines: true });
    const demands: Demand[] = parsed.data.map((d: any, index: number) => ({
        id: d.request_id || `D${index + 1}`,
        pickup: { lat: parseFloat(d.pickup_lat), lng: parseFloat(d.pickup_lon) },
        drop: { lat: parseFloat(d.drop_lat), lng: parseFloat(d.drop_lon) },
        requestTime: new Date(d.request_time),
        type: d.type,
        priority: parseInt(d.priority, 10),
        status: 'pending',
        passengers: parseInt(d.passengers, 10) || 1
    }));
    
    return { vehicles, demands };
}


export async function runOptimization(
  prevState: OptimizationResult,
  formData: FormData
): Promise<OptimizationResult> {
  try {
    const rawData = Object.fromEntries(formData.entries());
    const validatedFields = FormSchema.safeParse(rawData);

    if (!validatedFields.success) {
      return {
        ...prevState,
        error: validatedFields.error.errors.map((e) => e.message).join(', '),
      };
    }
    
    const { city, useTraffic, useWeather, currentTime } = validatedFields.data;

    let vehicles = prevState.vehicles;
    let demands = prevState.demands;

    // Load data only on the first run
    if (prevState.vehicles.length === 0 || prevState.demands.length === 0) {
        const initialData = await loadInitialData();
        vehicles = initialData.vehicles;
        demands = initialData.demands;
    }

    const payload = {
        vehicles: vehicles,
        demands: demands,
        allocations: prevState.allocations,
        current_time: currentTime,
        use_traffic: useTraffic,
        use_weather: useWeather
    };
    
    const backendUrl = process.env.PYTHON_BACKEND_URL;
    if (!backendUrl || backendUrl.includes("your-python-backend-url")) {
        throw new Error("Python backend URL is not configured. Please set PYTHON_BACKEND_URL in your .env file.");
    }

    const response = await fetch(`${backendUrl}/run_simulation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error('Backend error:', errorText);
        throw new Error(`Backend simulation failed: ${response.status} ${errorText}`);
    }

    const result = await response.json();

    const newLogs = [...prevState.logs, ...result.logs].slice(-10); // Keep last 10 logs

    return {
      ...prevState,
      vehicles: result.vehicles,
      demands: result.demands,
      allocations: result.allocations,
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
