
export type Vehicle = {
  id: string;
  position: { lat: number; lng: number };
  status: 'idle' | 'busy' | 'maintenance';
  capacity: number;
  fuelLevel: number; // as a percentage, e.g., 85
  assignedZone: string;
};

export type Demand = {
  id: string;
  pickup: { lat: number; lng: number };
  drop: { lat: number; lng: number };
  requestTime: Date;
  passengers: number;
  priority: number;
  zone: string;
  status: 'pending' | 'assigned' | 'unassigned' | 'completed';
};

export type Allocation = {
  id: string;
  vehicleId: string;
  demandId: string;
  status: 'active' | 'completed';
  created_at: Date;
  reasoning: string;
  route: {
    vehicleToPickup: {
      distance: number; // km
      eta: number; // minutes
    }
  }
};

export type OptimizationResult = {
  vehicles: Vehicle[];
  demands: Demand[];
  allocations: Allocation[];
  logs: string[];
  mapCenter: { lat: number; lng: number };
  error?: string;
  currentTime: string; // ISO string
};

export const CITIES: Record<string, { lat: number, lng: number }> = {
  'Hyderabad': { lat: 17.385044, lng: 78.486671 },
  'New York': { lat: 40.7128, lng: -74.0060 },
  'San Francisco': { lat: 37.7749, lng: -122.4194 },
  'London': { lat: 51.5072, lng: -0.1276 },
  'Tokyo': { lat: 35.6895, lng: 139.6917 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
};
