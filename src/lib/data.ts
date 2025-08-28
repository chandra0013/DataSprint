export type Vehicle = {
  id: string;
  address: string;
  parcels: number; // Represents capacity or current load
  position: { lat: number; lng: number };
};

export type Demand = {
  id: string;
  address: string;
  parcels: number;
  position: { lat: number; lng: number };
};

export type RouteLeg = {
    summary: string;
    distance: string;
    duration: string;
}

export type RouteInfo = {
  vehicleId: string;
  route: { lat: number; lng: number }[];
  demands: Demand[];
  distance: number; // in meters
  eta: number; // in minutes
  legs: RouteLeg[];
  summary: string;
};

export type OptimizationResult = {
  vehicles: Vehicle[];
  demands: Demand[];
  routes: RouteInfo[];
  idleVehicles: Vehicle[];
  explanation: string;
  mapCenter: { lat: number; lng: number };
  error?: string;
};

export const CITIES = {
  'New York': { lat: 40.7128, lng: -74.0060 },
  'San Francisco': { lat: 37.7749, lng: -122.4194 },
  'London': { lat: 51.5072, lng: -0.1276 },
  'Tokyo': { lat: 35.6895, lng: 139.6917 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
};
