"use client";

import { useEffect, useState, useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  AdvancedMarker,
  Map,
  Pin,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  Clock,
  Loader2,
  Package,
  Route as RouteIcon,
  Sparkles,
  Table as TableIcon,
  Truck,
} from "lucide-react";

import { runOptimization } from "@/app/actions";
import {
  initialDemands,
  initialRegion,
  initialVehicles,
  type OptimizationResult,
} from "@/lib/data";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

import { Logo } from "./icons";
import { Input } from "./ui/input";

const initialState: OptimizationResult = {
  vehicles: [],
  demands: [],
  routes: [],
  idleVehicles: [],
  explanation: "",
  mapCenter: { lat: 37.7749, lng: -122.4194 },
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Optimizing...
        </>
      ) : (
        <>
          <Sparkles className="mr-2 h-4 w-4" />
          Optimize Fleet
        </>
      )}
    </Button>
  );
}

const vehicleColors = [
  "#1f77b4",
  "#ff7f0e",
  "#2ca02c",
  "#d62728",
  "#9467bd",
  "#8c564b",
  "#e377c2",
  "#7f7f7f",
  "#bcbd22",
  "#17becf",
];

const Polyline = (props: google.maps.PolylineOptions) => {
  const map = useMap();
  const [polyline, setPolyline] = useState<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (map && !polyline) {
      setPolyline(new google.maps.Polyline(props));
    }
  }, [map, polyline, props]);

  useEffect(() => {
    if (polyline) {
      polyline.setMap(map);
    }
    return () => {
      if (polyline) {
        polyline.setMap(null);
      }
    };
  }, [map, polyline]);

  useEffect(() => {
    if (polyline) {
      polyline.setOptions(props);
    }
  }, [polyline, props]);

  return null;
};

export function FleetOptimizerPage() {
  const [state, formAction] = useActionState(runOptimization, initialState);
  const { toast } = useToast();

  useEffect(() => {
    if (state.error) {
      toast({
        variant: "destructive",
        title: "Optimization Error",
        description: state.error,
      });
    }
  }, [state.error, toast]);

  return (
    <div className="grid lg:grid-cols-12 min-h-screen bg-gray-50/50 dark:bg-gray-900/50">
      <aside className="lg:col-span-4 xl:col-span-3 p-4 bg-background border-r overflow-y-auto">
        <div className="flex flex-col gap-6">
          <Logo />
          <Card>
            <CardHeader>
              <CardTitle>Fleet & Demand Input</CardTitle>
              <CardDescription>
                Enter locations to begin optimization.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={formAction} className="space-y-4">
                <div>
                  <Label htmlFor="region">Map Region</Label>
                  <Input
                    id="region"
                    name="region"
                    defaultValue={initialRegion}
                    placeholder="e.g., San Francisco, CA"
                  />
                </div>
                <div>
                  <Label htmlFor="vehicles">Vehicle Locations</Label>
                  <Textarea
                    id="vehicles"
                    name="vehicles"
                    defaultValue={initialVehicles}
                    placeholder="Enter one vehicle address per line"
                    className="min-h-[100px] font-code text-sm"
                  />
                </div>
                <div>
                  <Label htmlFor="demands">Demand Locations</Label>
                  <Textarea
                    id="demands"
                    name="demands"
                    defaultValue={initialDemands}
                    placeholder="e.g., 2 parcels to 123 Main St..."
                    className="min-h-[100px] font-code text-sm"
                  />
                </div>
                <SubmitButton />
              </form>
            </CardContent>
          </Card>

          {state.routes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="text-accent" /> AI Explanation
                </CardTitle>
                <CardDescription>
                  Reasoning behind the fleet assignments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {state.explanation}
                </p>
              </CardContent>
            </Card>
          )}

          {state.routes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TableIcon /> Assignment Table
                </CardTitle>
                <CardDescription>
                  Detailed breakdown of vehicle routes.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Assignments</TableHead>
                      <TableHead>ETA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.routes.map((route, idx) => (
                      <TableRow key={route.vehicleId}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Truck
                              style={{ color: vehicleColors[idx % vehicleColors.length] }}
                            />
                            {route.vehicleId}
                          </div>
                        </TableCell>
                        <TableCell>
                          {route.demands.map((d) => d.address).join(", ")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" /> {route.eta} min
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                     {state.idleVehicles.map((vehicle) => (
                        <TableRow key={vehicle.id}>
                          <TableCell className="font-medium opacity-60">
                            <div className="flex items-center gap-2">
                              <Truck /> {vehicle.id}
                            </div>
                          </TableCell>
                          <TableCell className="italic opacity-60">Idle</TableCell>
                          <TableCell className="opacity-60">-</TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      </aside>

      <main className="lg:col-span-8 xl:col-span-9">
        <Map
          mapId="fleet-map"
          style={{ width: "100%", height: "100%" }}
          defaultCenter={initialState.mapCenter}
          center={state.mapCenter}
          defaultZoom={13}
          gestureHandling={"greedy"}
          disableDefaultUI={true}
        >
          {state.vehicles.map((v, i) => (
            <AdvancedMarker
              key={`v-${v.id}`}
              position={v.position}
              title={`Vehicle ${v.id}`}
            >
              <Truck
                className="h-7 w-7 p-1 bg-white rounded-full shadow-lg"
                style={{
                  color: state.idleVehicles.find(iv => iv.id === v.id) ? '#888' : vehicleColors[state.routes.findIndex(r => r.vehicleId === v.id) % vehicleColors.length]
                }}
              />
            </AdvancedMarker>
          ))}
          {state.demands.map((d) => (
            <AdvancedMarker
              key={`d-${d.id}`}
              position={d.position}
              title={`Demand: ${d.parcels} parcel(s) to ${d.address}`}
            >
              <Pin background={"#922E8B"} glyphColor={"#fff"} borderColor={"#922E8B"}>
                <Package className="h-5 w-5" />
              </Pin>
            </AdvancedMarker>
          ))}
          {state.routes.map((route, idx) => (
            <Polyline
              key={`r-${route.vehicleId}`}
              path={route.route}
              strokeColor={vehicleColors[idx % vehicleColors.length]}
              strokeOpacity={0.8}
              strokeWeight={5}
            />
          ))}
        </Map>
      </main>
    </div>
  );
}
