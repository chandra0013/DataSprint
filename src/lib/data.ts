export type Vehicle = {
  id: string;
  address: string;
  parcels: number;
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

export type OptimizationResult = {
  vehicles: Vehicle[];
  demands: Demand[];
  routes: RouteInfo[];
  idleVehicles: Vehicle[];
  explanation: string;
  mapCenter: { lat: number; lng: number };
  error?: string;
};


export const initialVehicles = `123 Main St, San Francisco, CA 94105
555 Market St, San Francisco, CA 94103
200 Folsom St, San Francisco, CA 94105`;

export const initialDemands = `1 parcel to 888 Brannan St, San Francisco, CA 94103
2 parcels to 1 Warriors Way, San Francisco, CA 94158
1 parcel to 450 11th St, San Francisco, CA 94103`;

export const initialRegion = 'San Francisco, CA';
