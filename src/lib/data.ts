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

export type RouteInfo = {
  vehicleId: string;
  route: { lat: number; lng: number }[];
  demands: Demand[];
  distance: number; // in meters
  eta: number; // in minutes
};

export type OptimizationConfig = {
  fleetMode: string;
  rain: boolean;
  traffic: boolean;
  demandHotspots: boolean;
}

export type OptimizationResult = {
  vehicles: Vehicle[];
  demands: Demand[];
  routes: RouteInfo[];
  idleVehicles: Vehicle[];
  explanation: string;
  mapCenter: { lat: number; lng: number };
  config: OptimizationConfig;
  error?: string;
};


export const initialVehicles = `123 Main St, San Francisco, CA 94105
555 Market St, San Francisco, CA 94103
200 Folsom St, San Francisco, CA 94105`;

export const initialDemands = `1 parcel to 888 Brannan St, San Francisco, CA 94103
2 parcels to 1 Warriors Way, San Francisco, CA 94158
1 parcel to 450 11th St, San Francisco, CA 94103`;

export const initialRegion = 'San Francisco, CA';

export const CITIES = {
  'San Francisco': { lat: 37.7749, lng: -122.4194 },
  'New York': { lat: 40.7128, lng: -74.0060 },
  'London': { lat: 51.5072, lng: -0.1276 },
  'Tokyo': { lat: 35.6895, lng: 139.6917 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
};

export const FLEET_MODES = [
  { id: 'ride-hailing', name: 'Ride-Hailing', description: 'DQN Algorithm' },
  { id: 'ecommerce', name: 'E-Commerce Delivery', description: 'GA+PSO Algorithm' },
  { id: 'airlines', name: 'Airlines', description: 'GNN/RL Algorithm' },
  { id: 'government', name: 'Government Fleets', description: 'Federated Learning' },
];
