export type Vehicle = {
  id: string;
  position: { lat: number; lng: number };
  status: 'idle' | 'busy' | 'reallocating' | 'maintenance';
  capacity: number;
  fuelLevel: number; // as a percentage, e.g., 85
  assignedZone: string;
};

export type Demand = {
  id: string;
  position: { lat: number; lng: number };
  pickup: { lat: number; lng: number };
  drop: { lat: number; lng: number };
  passengers: number;
  priority: 'low' | 'medium' | 'high';
  zone: string;
  parcels: number; // for delivery mode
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

export type SpikeComparisonRow = {
  metric: string;
  before: string;
  after: string;
  impact: string;
  impactColor: string;
};

export type SimulationData = {
    utilization: { value: string; change: string; isPositive: boolean };
    waitTime: { value: string; change: string; isPositive: boolean };
    profit: { value: string; change: string; isPositive: boolean };
    spikeComparison: SpikeComparisonRow[];
}

export type OptimizationResult = {
  vehicles: Vehicle[];
  demands: Demand[];
  routes: RouteInfo[];
  idleVehicles: Vehicle[];
  explanation: string;
  mapCenter: { lat: number; lng: number };
  error?: string;
  simulation?: SimulationData;
};

export const CITIES = {
  'New York': { lat: 40.7128, lng: -74.0060 },
  'San Francisco': { lat: 37.7749, lng: -122.4194 },
  'London': { lat: 51.5072, lng: -0.1276 },
  'Tokyo': { lat: 35.6895, lng: 139.6917 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
};
