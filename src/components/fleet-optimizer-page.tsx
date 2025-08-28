"use client";

import { useEffect, useState, useRef } from "react";
import {
  AdvancedMarker,
  Map,
  Pin,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  Clock,
  CloudRain,
  Package,
  Route as RouteIcon,
  Sparkles,
  Table as TableIcon,
  TrafficCone,
  Truck,
  Wind,
} from "lucide-react";

import type { OptimizationResult, Vehicle } from "@/lib/data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";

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
      const newPolyline = new google.maps.Polyline(props);
      setPolyline(newPolyline);
    }
  }, [map, polyline, props]);

  useEffect(() => {
    if (polyline) {
      polyline.setOptions(props);
    }
  }, [polyline, props]);

  useEffect(() => {
    if (polyline) {
      polyline.setMap(map);
    }
    return () => {
      polyline?.setMap(null);
    };
  }, [map, polyline]);

  return null;
};

// Component to animate vehicle markers along a route
const AnimatedVehicle = ({
  route,
  vehicle,
  color,
}: {
  route: google.maps.LatLngLiteral[];
  vehicle: Vehicle;
  color: string;
}) => {
  const [position, setPosition] = useState(route[0]);
  const animationProgressRef = useRef(0);
  const animationFrameRef = useRef<number>();

  const coreLib = useMapsLibrary("core");

  useEffect(() => {
    if (!coreLib) return;
    const { spherical } = coreLib;
    let step = 0;
    const totalSteps = 200; // More steps for smoother animation

    const animate = () => {
      step++;
      if (step > totalSteps) {
        step = 0; // Loop animation
      }

      const fraction = step / totalSteps;
      const point = spherical.interpolate(
        new google.maps.LatLng(route[0]),
        new google.maps.LatLng(route[route.length - 1]),
        fraction
      );
      setPosition(point.toJSON());

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [route, coreLib]);

  if (!position) return null;

  return (
    <AdvancedMarker position={position} title={`Vehicle ${vehicle.id}`}>
      <Truck
        className="h-7 w-7 p-1 bg-background rounded-full shadow-lg"
        style={{ color }}
      />
    </AdvancedMarker>
  );
};

export function FleetOptimizerPage({
  result,
}: {
  result: OptimizationResult;
}) {
  const { toast } = useToast();

  useEffect(() => {
    if (result.error) {
      toast({
        variant: "destructive",
        title: "Optimization Error",
        description: result.error,
      });
    }
  }, [result.error, toast]);

  return (
    <div className="grid lg:grid-cols-12 h-[calc(100vh-4rem)]">
      <aside className="lg:col-span-4 xl:col-span-3 p-4 bg-background border-r overflow-y-auto">
        <div className="flex flex-col gap-6">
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
                {result.explanation}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TableIcon /> Performance
              </CardTitle>
              <CardDescription>
                Live updated simulation metrics.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Avg. Waiting Time</span>
                <span className="font-bold">
                  {(result.routes.length > 0
                    ? result.routes.reduce((acc, r) => acc + r.eta, 0) /
                      result.routes.length
                    : 0
                  ).toFixed(1)}{" "}
                  min
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Fleet Utilization</span>
                <span className="font-bold">
                  {(result.vehicles.length > 0
                    ? (result.routes.length / result.vehicles.length) * 100
                    : 0
                  ).toFixed(0)}
                  %
                </span>
              </div>
              {result.config.rain && (
                <div className="flex items-center gap-2 text-blue-400">
                  <CloudRain />
                  <span>Rain increasing ETAs by 15%</span>
                </div>
              )}
               {result.config.traffic && (
                <div className="flex items-center gap-2 text-orange-400">
                  <TrafficCone />
                  <span>Traffic increasing ETAs by 25%</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RouteIcon /> Assignment Table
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
                  {result.routes.map((route, idx) => (
                    <TableRow key={route.vehicleId}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Truck
                            style={{
                              color: vehicleColors[idx % vehicleColors.length],
                            }}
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
                  {result.idleVehicles.map((vehicle) => (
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
        </div>
      </aside>

      <main className="lg:col-span-8 xl:col-span-9">
        <Map
          mapId="fleet-map"
          style={{ width: "100%", height: "100%" }}
          center={result.mapCenter}
          defaultZoom={12}
          gestureHandling={"greedy"}
          disableDefaultUI={true}
          mapTypeId="roadmap"
          styles={[
            { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
            {
              elementType: "labels.text.stroke",
              stylers: [{ color: "#242f3e" }],
            },
            {
              elementType: "labels.text.fill",
              stylers: [{ color: "#746855" }],
            },
            {
              featureType: "administrative.locality",
              elementType: "labels.text.fill",
              stylers: [{ color: "#d59563" }],
            },
            {
              featureType: "poi",
              elementType: "labels.text.fill",
              stylers: [{ color: "#d59563" }],
            },
            {
              featureType: "poi.park",
              elementType: "geometry",
              stylers: [{ color: "#263c3f" }],
            },
            {
              featureType: "poi.park",
              elementType: "labels.text.fill",
              stylers: [{ color: "#6b9a76" }],
            },
            {
              featureType: "road",
              elementType: "geometry",
              stylers: [{ color: "#38414e" }],
            },
            {
              featureType: "road",
              elementType: "geometry.stroke",
              stylers: [{ color: "#212a37" }],
            },
            {
              featureType: "road",
              elementType: "labels.text.fill",
              stylers: [{ color: "#9ca5b3" }],
            },
            {
              featureType: "road.highway",
              elementType: "geometry",
              stylers: [{ color: "#746855" }],
            },
            {
              featureType: "road.highway",
              elementType: "geometry.stroke",
              stylers: [{ color: "#1f2835" }],
            },
            {
              featureType: "road.highway",
              elementType: "labels.text.fill",
              stylers: [{ color: "#f3d19c" }],
            },
            {
              featureType: "transit",
              elementType: "geometry",
              stylers: [{ color: "#2f3948" }],
            },
            {
              featureType: "transit.station",
              elementType: "labels.text.fill",
              stylers: [{ color: "#d59563" }],
            },
            {
              featureType: "water",
              elementType: "geometry",
              stylers: [{ color: "#17263c" }],
            },
            {
              featureType: "water",
              elementType: "labels.text.fill",
              stylers: [{ color: "#515c6d" }],
            },
            {
              featureType: "water",
              elementType: "labels.text.stroke",
              stylers: [{ color: "#17263c" }],
            },
          ]}
        >
          {/* Static markers for initial vehicle positions */}
          {result.vehicles.map((v, i) => (
            <AdvancedMarker
              key={`v-start-${v.id}`}
              position={v.position}
              title={`Vehicle ${v.id} Start`}
            >
              <div className="w-3 h-3 bg-primary rounded-full" />
            </AdvancedMarker>
          ))}

          {/* Animated vehicle markers */}
          {result.routes.map((route, idx) => {
            const vehicle = result.vehicles.find(
              (v) => v.id === route.vehicleId
            );
            if (!vehicle) return null;
            return (
              <AnimatedVehicle
                key={`av-${vehicle.id}`}
                vehicle={vehicle}
                route={route.route}
                color={vehicleColors[idx % vehicleColors.length]}
              />
            );
          })}

          {result.demands.map((d) => (
            <AdvancedMarker
              key={`d-${d.id}`}
              position={d.position}
              title={`Demand: ${d.parcels} parcel(s) to ${d.address}`}
            >
              <Pin
                background={"#922E8B"}
                glyphColor={"#fff"}
                borderColor={"#922E8B"}
              >
                <Package className="h-5 w-5" />
              </Pin>
            </AdvancedMarker>
          ))}

          {result.routes.map((route, idx) => (
            <Polyline
              key={`r-${route.vehicleId}`}
              path={route.route}
              strokeColor={vehicleColors[idx % vehicleColors.length]}
              strokeOpacity={0.6}
              strokeWeight={5}
              geodesic={true}
              icons={[
                {
                  icon: {
                    path: "M 0,-1 0,1",
                    strokeOpacity: 1,
                    scale: 4,
                  },
                  offset: "0",
                  repeat: "20px",
                },
              ]}
            />
          ))}
        </Map>
      </main>
    </div>
  );
}
