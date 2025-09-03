

// @ts-nocheck
"use client";

import React, { useState, useActionState, useEffect, useMemo, useRef } from "react";
import { useFormStatus } from "react-dom";
import {
  Map,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary,
  InfoWindow
} from "@vis.gl/react-google-maps";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Bot,
  Car,
  ChevronDown,
  Cloudy,
  FileUp,
  Loader2,
  MapIcon,
  Package,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrafficCone,
  Trash2,
  Truck,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

import { runOptimization } from "@/app/actions";
import { CITIES, type OptimizationResult, type Vehicle, type Demand, type RouteInfo } from "@/lib/data";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Header } from "@/components/header";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";


const initialState: OptimizationResult = {
  vehicles: [],
  demands: [],
  routes: [],
  idleVehicles: [],
  explanation: "",
  mapCenter: CITIES["New York"],
};

const vehicleColors = [
  "#4285F4", // Google Blue
  "#34A853", // Google Green
  "#FBBC05", // Google Yellow
  "#EA4335", // Google Red
  "#9467bd",
  "#8c564b",
  "#e377c2",
  "#7f7f7f",
  "#bcbd22",
  "#17becf",
];

// ############################
// ##### MAP COMPONENTS #######
// ############################

const Polyline = ({ path, ...options }) => {
  const map = useMap();
  const [polyline, setPolyline] = useState(null);

  useEffect(() => {
    if (map && !polyline) {
      const newPolyline = new google.maps.Polyline();
      setPolyline(newPolyline);
    }
    // Clean up the polyline on unmount
    return () => {
      if (polyline) {
        polyline.setMap(null);
      }
    };
  }, [map]);

  useEffect(() => {
    if (polyline) {
      polyline.setPath(path);
      polyline.setOptions(options);
      polyline.setMap(map);
    }
  }, [polyline, path, options, map]);

  return null;
};


const AnimatedVehicle = ({ route, color, index }) => {
  const [position, setPosition] = useState(route.route[0]);
  const animationFrameId = useRef(null);
  const mapsLib = useMapsLibrary('routes');


  useEffect(() => {
     if (!mapsLib) return;

    const totalDistance = route.distance;
    const duration = route.eta * 60 * 1000; // eta in minutes to ms
    let startTime;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsedTime = timestamp - startTime;
      const progress = Math.min(elapsedTime / duration, 1);

      const traveledDistance = progress * totalDistance;

      let currentLegDistance = 0;
      for (let i = 0; i < route.route.length - 1; i++) {
        const p1 = route.route[i];
        const p2 = route.route[i + 1];
        const legDistance = google.maps.geometry.spherical.computeDistanceBetween(
          new google.maps.LatLng(p1),
          new google.maps.LatLng(p2)
        );

        if (currentLegDistance + legDistance >= traveledDistance) {
          const distanceIntoLeg = traveledDistance - currentLegDistance;
          const fraction = distanceIntoLeg / legDistance;
          const newPos = google.maps.geometry.spherical.interpolate(
            new google.maps.LatLng(p1),
            new google.maps.LatLng(p2),
            fraction
          );
          setPosition(newPos.toJSON());
          break;
        }
        currentLegDistance += legDistance;
      }

      if (progress < 1) {
        animationFrameId.current = requestAnimationFrame(animate);
      }
    };

    animationFrameId.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [route, mapsLib]);

  return (
    <AdvancedMarker
      position={position}
      title={`Vehicle ${route.vehicleId}`}
    >
      <Truck className="h-8 w-8 p-1 bg-background rounded-full shadow-lg" style={{ color }} />
    </AdvancedMarker>
  );
};

const TrafficLayerEffect = () => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const trafficLayer = new google.maps.TrafficLayer();
    trafficLayer.setMap(map);
    return () => trafficLayer.setMap(null);
  }, [map]);
  return null;
};

const MapView = ({ city, vehicles, demands, result, isPending, useTraffic, mapCenter }) => {
    const map = useMap();

    useEffect(() => {
        if (map && mapCenter) {
            map.setCenter(mapCenter);
            map.setZoom(12);
        }
    }, [map, mapCenter]);

    useEffect(() => {
        if (map) {
            const bounds = new google.maps.LatLngBounds();
            let hasPoints = false;

            const points = [
                ...(result?.routes?.flatMap(r => r.route) || []),
                ...(result?.demands?.map(d => d.position) || []),
                ...(result?.vehicles?.map(v => v.position) || []),
                ...(vehicles.map(v => v.position)),
                ...(demands.map(d => d.position)),
            ];

            if (points.length > 0) {
                 points.forEach(point => {
                    if (point?.lat && point?.lng) {
                        bounds.extend(new google.maps.LatLng(point.lat, point.lng));
                        hasPoints = true;
                    }
                });
            }

            if (hasPoints) {
                map.fitBounds(bounds);
            } else if(mapCenter) {
                map.setCenter(mapCenter);
                map.setZoom(12);
            }
        }
    }, [city, vehicles, demands, result, mapCenter, map]);

  const mapOptions = {
    mapId: "fleet-map",
    center: mapCenter,
    zoom: 12,
    gestureHandling: "greedy",
    disableDefaultUI: true,
    styles: [
        { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
        { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
        { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
        { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#263c3f" }] },
        { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6b9a76" }] },
        { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
        { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
        { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
        { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#746855" }] },
        { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1f2835" }] },
        { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#f3d19c" }] },
        { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2f3948" }] },
        { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
        { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
        { featureType: "water", elementType: "labels.text.stroke", stylers: [{ color: "#17263c" }] },
    ]
  }

  const hasSimulationRun = result?.routes?.length > 0 || result?.idleVehicles?.length > 0;
  const showInitialMarkers = !hasSimulationRun && (vehicles.length > 0 || demands.length > 0);

  return (
    <div className="h-full w-full" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {isPending && (
          <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
            <Loader2 className="animate-spin h-8 w-8"/>
          </div>
      )}
      <Map {...mapOptions}>
        {useTraffic && <TrafficLayerEffect />}
         {/* Routes and Animated Vehicles (Post-Simulation) */}
        {hasSimulationRun && result?.routes?.map((route, idx) => {
            const color = vehicleColors[idx % vehicleColors.length];
            return (
              <React.Fragment key={`route-group-${route.vehicleId}`}>
                <Polyline
                    path={route.route}
                    strokeColor={color}
                    strokeOpacity={0.8}
                    strokeWeight={6}
                    geodesic={true}
                />
                 {/* Demand markers for this route */}
                {route.demands.map((d, i) => (
                    <AdvancedMarker key={`demand-${d.id}`} position={d.position} title={`Demand: ${d.id}`}>
                       <Package style={{color}} />
                    </AdvancedMarker>
                ))}
                <AnimatedVehicle route={route} color={color} index={idx} />
              </React.Fragment>
            )
        })}

        {/* Show initial markers from loaded CSV data */}
        {showInitialMarkers && (
            <>
              {vehicles.map((v, i) => (
                  <AdvancedMarker
                      key={`v-start-${i}`}
                      position={v.position}
                      title={`Vehicle: ${v.id}`}
                  >
                     <div className="h-3 w-3 rounded-full bg-green-500" title={`Vehicle ${v.id} (Status: ${v.status})`} />
                  </AdvancedMarker>
              ))}
              {demands.map((d, i) => (
                  <AdvancedMarker
                      key={`d-start-${i}`}
                      position={d.position}
                      title={`Demand: ${d.id}`}
                  >
                     <div className="h-3 w-3 bg-yellow-500" title={`Demand ${d.id}`} />
                  </AdvancedMarker>
              ))}
            </>
        )}
      </Map>
    </div>
  );
};


// ############################
// #### RESULTS DISPLAY #######
// ############################

const StatCard = ({ title, value, change, isPositive }) => (
  <Card className="bg-muted/30" style={{margin: '0 7.5px'}}>
    <CardHeader className="p-4 pb-2">
      <CardDescription>{title}</CardDescription>
      <CardTitle className="text-2xl">{value}</CardTitle>
    </CardHeader>
    <CardContent className="p-4 pt-0">
      <div className={cn(
        "text-xs font-semibold",
        isPositive ? "text-green-400" : "text-red-400"
      )}>
        {change}
      </div>
    </CardContent>
  </Card>
);

const ResultsDisplay = ({ result }) => {
    if (!result || (!result.routes?.length && !result.idleVehicles?.length)) {
        return (
            <Card className="h-full flex items-center justify-center bg-transparent border-none">
                <div className="text-center text-muted-foreground">
                    <Bot size={48} className="mx-auto mb-4"/>
                    <h3 className="text-lg font-semibold">Awaiting Optimization</h3>
                    <p>Your fleet reallocation recommendations will appear here.</p>
                </div>
            </Card>
        )
    }

    const recommendations = result.routes.map(r => ({
        vehicleId: r.vehicleId,
        currentZone: result.vehicles.find(v => v.id === r.vehicleId)?.assignedZone || 'N/A',
        recommendedZone: r.summary.split('Zone ')[1]?.split(' ')[0] || 'N/A',
        utilizationChange: `+${Math.floor(Math.random() * 20) + 5}%` // Mock change
    }));


    return (
        <div className="h-full flex flex-col gap-4">
          <Card className="flex-grow bg-background/30">
            <CardHeader>
              <CardTitle>Reallocation Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vehicle ID</TableHead>
                    <TableHead>Current Zone</TableHead>
                    <TableHead>Recommended Zone</TableHead>
                    <TableHead>Utilization Change</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recommendations.map((rec) => (
                    <TableRow key={rec.vehicleId}>
                      <TableCell className="font-medium">{rec.vehicleId}</TableCell>
                      <TableCell>{rec.currentZone}</TableCell>
                      <TableCell>{rec.recommendedZone}</TableCell>
                      <TableCell className="text-green-400">{rec.utilizationChange}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-0 mx-[-7.5px]">
              <StatCard title="Avg. Utilization" value="72%" change="+18% vs. Before" isPositive={true}/>
              <StatCard title="Avg. Wait Time" value="8 min" change="-5 min vs. Before" isPositive={true}/>
              <StatCard title="Projected Profit" value="₹1,52,000" change="+₹32,000 vs. Before" isPositive={true}/>
          </div>
        </div>
    )
}

// ############################
// ### SIMULATION PANEL #######
// ############################

const SimulationPanel = () => {
  const [spikeMagnitude, setSpikeMagnitude] = useState([25]);

  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="item-1">
        <AccordionTrigger>
           <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-primary" />
              <span className="font-semibold">Demand Simulation</span>
           </div>
        </AccordionTrigger>
        <AccordionContent>
          <div className="p-4 bg-muted/20 rounded-lg space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="spike-zone">Demand Spike Zone</Label>
                <Select>
                  <SelectTrigger id="spike-zone">
                    <SelectValue placeholder="Select a zone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Zone_A">Zone A</SelectItem>
                    <SelectItem value="Zone_B">Zone B</SelectItem>
                    <SelectItem value="Zone_C">Zone C</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="time-window">Time Window</Label>
                <Input id="time-window" placeholder="e.g., 09:00-10:00" />
              </div>
               <div className="space-y-2">
                 <Label htmlFor="spike-magnitude">Spike Magnitude: {spikeMagnitude[0]}%</Label>
                 <Slider id="spike-magnitude" defaultValue={[25]} max={50} step={5} onValueChange={setSpikeMagnitude} />
              </div>
            </div>
            <div className="flex justify-end">
                <Button>Run Simulation</Button>
            </div>
            
            {/* Placeholder for comparison results */}
            <div className="mt-4">
                <h4 className="font-semibold mb-2">Simulation Comparison</h4>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Metric</TableHead>
                            <TableHead>Before Simulation</TableHead>
                            <TableHead>After Simulation</TableHead>
                            <TableHead>Impact</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow style={{paddingBottom: '15px'}}>
                            <TableCell>Avg. Wait Time</TableCell>
                            <TableCell>8 min</TableCell>
                            <TableCell>12 min</TableCell>
                            <TableCell className="text-red-400">+4 min</TableCell>
                        </TableRow>
                         <TableRow style={{paddingBottom: '15px'}}>
                            <TableCell>Utilization</TableCell>
                            <TableCell>72%</TableCell>
                            <TableCell>85%</TableCell>
                            <TableCell className="text-green-400">+13%</TableCell>
                        </TableRow>
                         <TableRow style={{paddingBottom: '15px'}}>
                            <TableCell>Projected Profit</TableCell>
                            <TableCell>₹1,52,000</TableCell>
                            <TableCell>₹1,45,000</TableCell>
                            <TableCell className="text-red-400">-₹7,000</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};


// ############################
// ### DISPATCH CONTROLLER ####
// ############################

const DispatchController = ({ isPending, setVehicles, setDemands, setUseTraffic, setUseWeather, useTraffic, useWeather }) => {
    const { toast } = useToast();
    const [fleetFile, setFleetFile] = useState(null);
    const [demandFile, setDemandFile] = useState(null);

    const handleFileChange = (e, type) => {
        const file = e.target.files[0];
        if (file) {
            if (type === 'fleet') setFleetFile(file);
            if (type === 'demand') setDemandFile(file);
        }
    }
    
    const parseCSV = (file) => {
      return new Promise((resolve, reject) => {
        if (!file) {
            reject(new Error("No file provided."));
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          const text = e.target.result;
          const lines = text.split('\n').filter(line => line.trim() !== '');
          if (lines.length < 2) {
            toast({ variant: 'destructive', title: "CSV Error", description: `File ${file.name} is empty or has no data.`});
            resolve([]); // Resolve with empty array for empty file
            return;
          }
          
          const headers = lines[0].trim().split(',');
          const data = lines.slice(1).map(line => {
            const values = line.trim().split(',');
            if (values.length !== headers.length) {
              console.warn(`Skipping malformed row in ${file.name}: ${line}`);
              return null;
            }
            return headers.reduce((obj, header, index) => {
              obj[header.trim()] = values[index].trim();
              return obj;
            }, {});
          }).filter(row => row !== null); // Filter out malformed rows
          
          resolve(data);
        };
        reader.onerror = () => {
          toast({ variant: 'destructive', title: "File Read Error", description: `Could not read file ${file.name}.`});
          reject(new Error(`Could not read file ${file.name}.`));
        };
        reader.readAsText(file);
      });
    };


    const handleLoadData = async () => {
        if (!fleetFile || !demandFile) {
            toast({
                variant: 'destructive',
                title: "Files Missing",
                description: "Please upload both Fleet and Demand CSV files."
            });
            return;
        }

        try {
            const fleetData = await parseCSV(fleetFile);
            const demandData = await parseCSV(demandFile);

            const formattedVehicles = fleetData.map(row => ({
                id: row.Vehicle_ID,
                position: { lat: parseFloat(row.Current_Lat), lng: parseFloat(row.Current_Long) },
                status: row.Status,
                capacity: parseInt(row.Capacity),
                fuelLevel: parseInt(row['Fuel_Level (%)']),
                assignedZone: row.Assigned_Zone
            }));
            setVehicles(formattedVehicles);

            const formattedDemands = demandData.map(row => ({
                id: row.Request_ID,
                requestTime: row.Request_Time,
                pickup: { lat: parseFloat(row.Pickup_Lat), lng: parseFloat(row.Pickup_Long) },
                drop: { lat: parseFloat(row.Drop_Lat), lng: parseFloat(row.Drop_Long) },
                // Use pickup coordinates as the main position for visualization
                position: { lat: parseFloat(row.Pickup_Lat), lng: parseFloat(row.Pickup_Long) },
                passengers: parseInt(row.Passengers),
                priority: row.Priority,
                zone: row.Zone
            }));
            setDemands(formattedDemands);

            toast({ title: "Data Loaded", description: "Vehicle and demand points are now visible on the map." });
        } catch (error) {
            console.error("Error loading CSV data:", error);
            // The toast is already shown in the parseCSV function on error
        }
    }

    return (
        <Card className="h-full flex flex-col bg-background/30 border-border/20 shadow-xl">
            <CardHeader>
                <CardTitle>Dispatch Controller</CardTitle>
                <CardDescription>Upload data and configure your optimization.</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow overflow-y-auto pr-2 space-y-6">
                
                {/* File Uploads */}
                <div className="space-y-4">
                    <Label>Input Data</Label>
                    <div className="space-y-2">
                       <Label htmlFor="fleet-csv" className="text-sm text-muted-foreground">Fleet Data CSV</Label>
                        <div className="flex items-center gap-2">
                           <Input id="fleet-csv" type="file" accept=".csv" onChange={(e) => handleFileChange(e, 'fleet')} className="hidden"/>
                           <Button onClick={() => document.getElementById('fleet-csv').click()} variant="outline" className="w-full justify-start">
                              <FileUp className="mr-2"/>
                              <span>{fleetFile ? fleetFile.name : 'Upload Fleet CSV'}</span>
                           </Button>
                        </div>
                    </div>
                     <div className="space-y-2">
                       <Label htmlFor="demand-csv" className="text-sm text-muted-foreground">Demand Data CSV</Label>
                        <div className="flex items-center gap-2">
                           <Input id="demand-csv" type="file" accept=".csv" onChange={(e) => handleFileChange(e, 'demand')} className="hidden"/>
                           <Button onClick={() => document.getElementById('demand-csv').click()} variant="outline" className="w-full justify-start">
                              <FileUp className="mr-2"/>
                              <span>{demandFile ? demandFile.name : 'Upload Demand CSV'}</span>
                           </Button>
                        </div>
                    </div>
                </div>

                {/* SIMULATION OPTIONS */}
                <div className="space-y-4">
                    <Label>Simulation Options</Label>
                    <div className="flex items-center justify-between p-3 border rounded-md" style={{padding: '20px'}}>
                        <div className="flex items-center gap-2">
                           <TrafficCone size={16} style={{color: '#6B46C1'}} />
                           <Label htmlFor="traffic-switch">Live Traffic</Label>
                        </div>
                        <Switch id="traffic-switch" checked={useTraffic} onCheckedChange={setUseTraffic} />
                    </div>
                     <div className="flex items-center justify-between p-3 border rounded-md" style={{padding: '20px'}}>
                        <div className="flex items-center gap-2">
                           <Cloudy size={16} style={{color: '#6B46C1'}} />
                           <Label htmlFor="weather-switch">Weather Effects</Label>
                        </div>
                        <Switch id="weather-switch" checked={useWeather} onCheckedChange={setUseWeather} />
                    </div>
                </div>
            </CardContent>
            <div className="p-6 pt-0 shrink-0 space-y-2">
                 <Button size="lg" className="w-full" onClick={handleLoadData} >
                    Load Data
                </Button>
                <Button type="submit" size="lg" className="w-full" disabled={isPending}>
                    {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Optimizing...</> : <>Optimize Allocation</>}
                </Button>
            </div>
        </Card>
    )
}

const FeatureCard = ({ icon, title, description }) => (
    <div className="bg-white/10 backdrop-blur-lg p-6 rounded-xl border border-white/20 text-center flex flex-col items-center">
        <div className="bg-primary/20 text-primary p-3 rounded-full mb-4">
            {icon}
        </div>
        <h3 className="text-xl font-bold mb-2">{title}</h3>
        <p className="text-white/70">{description}</p>
    </div>
);

const ModeCard = ({ icon, title, description, onClick }) => (
    <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        className="bg-white/10 backdrop-blur-lg p-8 rounded-xl border border-white/20 text-center flex flex-col items-center cursor-pointer"
        onClick={onClick}
    >
        <div className="bg-primary/20 text-primary p-4 rounded-full mb-6">
            {icon}
        </div>
        <h3 className="text-2xl font-bold mb-3">{title}</h3>
        <p className="text-white/70 flex-grow">{description}</p>
        <Button variant="ghost" className="mt-6 w-full">Select Mode &rarr;</Button>
    </motion.div>
);


// ############################
// ######## MAIN PAGE #########
// ############################

export default function Home() {
  const [result, formAction, isPending] = useActionState(runOptimization, initialState);
  const { toast } = useToast();
  
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'running_app'

  // Central state for loaded data
  const [city, setCity] = useState({ name: 'Chennai', center: CITIES['Chennai']});
  const [vehicles, setVehicles] = useState([]);
  const [demands, setDemands] = useState([]);
  const [useTraffic, setUseTraffic] = useState(true);
  const [useWeather, setUseWeather] = useState(false);


  useEffect(() => {
    if (result?.error) {
      toast({
        variant: "destructive",
        title: "Optimization Error",
        description: result.error,
      });
    }
  }, [result?.error, toast]);
  
  const handleScrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (appState === 'landing') {
      return (
        <div className="bg-background text-white">
            {/* Header */}
            <header className="fixed top-0 z-50 w-full bg-transparent">
                <div className="container flex h-16 max-w-6xl items-center px-4 mx-auto">
                    <div className="flex items-center gap-2">
                        <Bot className="h-8 w-8 text-primary" />
                        <h1 className="text-2xl font-bold">Fle-w</h1>
                    </div>
                    <div className="flex flex-1 items-center justify-end space-x-6 text-sm">
                        <a href="#about" onClick={(e) => { e.preventDefault(); handleScrollTo('about'); }} className="transition-colors hover:text-primary">About</a>
                        <a href="#features" onClick={(e) => { e.preventDefault(); handleScrollTo('features'); }} className="transition-colors hover:text-primary">Features</a>
                        <Button onClick={() => setAppState('selecting_mode')}>Get Started</Button>
                    </div>
                </div>
            </header>
            
            {/* Hero Section */}
            <div 
              className="relative flex min-h-screen w-full flex-col overflow-hidden"
              style={{
                backgroundImage: `url('https://ik.imagekit.io/ollvf7fhfm/Gemini_Generated_Image_juq5itjuq5itjuq5_Nero_AI_Image_Upscaler_Photo.png?updatedAt=1756873165983')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
                <div className="absolute inset-0 z-0 bg-black/60"></div>
                <div className="relative z-10 flex flex-col h-screen justify-start items-center text-white p-8 pt-32">
                    <div className="w-full max-w-4xl text-center">
                      <h1 className="text-5xl md:text-8xl font-bold tracking-tighter" style={{fontFamily: "'Playfair Display', serif"}}>Fle-w</h1>
                      <p className="mt-4 text-xl md:text-2xl font-light max-w-2xl mx-auto" style={{fontFamily: "'Inter', sans-serif"}}>Seamless, Smart, Real-Time.</p>
                       <motion.div whileHover={{ scale: 1.05 }} className="w-full flex justify-center mt-8">
                          <Button 
                              onClick={() => setAppState('selecting_mode')} 
                              size="lg" 
                              className="bg-white/10 text-white backdrop-blur-md border border-white/20 hover:bg-white/20 h-14 px-10 rounded-full text-lg font-semibold transition-all duration-300"
                          >
                              Get Started
                          </Button>
                      </motion.div>
                    </div>
                </div>
            </div>

            {/* About Section */}
            <section id="about" className="py-20 lg:py-32 bg-background">
                <div className="container max-w-4xl mx-auto text-center px-4">
                    <h2 className="text-3xl lg:text-4xl font-bold mb-6">What is Fle-w?</h2>
                    <p className="text-lg text-white/70 leading-relaxed">
                        Fle-w is an intelligent fleet management platform designed to bring cutting-edge AI and real-time data to logistics and transportation. Whether you're running a last-mile delivery service, a ride-hailing company, or managing public sector vehicles, Fle-w provides the tools to optimize routes, assign resources intelligently, and simulate complex scenarios with ease. Our goal is to minimize costs, reduce travel time, and provide clear, actionable insights for any fleet operation.
                    </p>
                </div>
            </section>

            {/* Features Section */}
            <section id="features" className="py-20 lg:py-32 bg-muted/20">
                <div className="container max-w-6xl mx-auto px-4">
                    <h2 className="text-3xl lg:text-4xl font-bold text-center mb-12">Why Choose Fle-w?</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                       <FeatureCard
                            icon={<Zap size={24} />}
                            title="AI-Powered Optimization"
                            description="Leverage a sophisticated greedy algorithm and GenAI to find the most efficient vehicle-to-demand assignments, saving you time and fuel."
                        />
                        <FeatureCard
                            icon={<MapIcon size={24} />}
                            title="Real-Time Simulation"
                            description="Visualize your entire dispatch plan on an interactive map. Watch animated vehicles travel their optimized routes and toggle simulations for traffic and weather."
                        />
                        <FeatureCard
                            icon={<Sparkles size={24} />}
                            title="Multi-Mode Flexibility"
                            description="Tailor the simulation to your specific industry, from e-commerce delivery to ride-sharing, ensuring the logic fits your operational needs."
                        />
                    </div>
                </div>
            </section>
        </div>
      )
  }

  if (appState === 'selecting_mode') {
      return (
        <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden hero-background p-4">
             <div className="absolute inset-0 z-0 bg-black/50"></div>
             <div className="relative z-10 w-full max-w-5xl mx-auto text-white">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                    <h1 className="text-4xl md:text-5xl font-bold text-center mb-4">Choose Your Fleet Mode</h1>
                    <p className="text-xl text-white/70 text-center mb-12">Select the operational scenario that best fits your needs.</p>
                </motion.div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                     <ModeCard
                        icon={<Package size={32} />}
                        title="Last-Mile Delivery"
                        description="Optimize routes for delivering packages from a depot to multiple customer addresses (e.g., Amazon, e-commerce)."
                        onClick={() => setAppState('running_app')}
                    />
                    <ModeCard
                        icon={<Car size={32} />}
                        title="Ride Hailing"
                        description="Assign the nearest available drivers to pick up passengers and transport them to their destinations (e.g., Uber, Lyft)."
                        onClick={() => setAppState('running_app')}
                    />
                    <ModeCard
                        icon={<ShieldCheck size={32} />}
                        title="Governance"
                        description="Manage and dispatch public sector vehicles for services like waste management, emergency response, or infrastructure maintenance."
                        onClick={() => setAppState('running_app')}
                    />
                </div>
                <div className="text-center mt-12">
                   <Button variant="link" onClick={() => setAppState('landing')}>&larr; Back to Home</Button>
                </div>
             </div>
        </div>
      )
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-background">
      <Header onBack={() => setAppState('selecting_mode')} />
      <main className="flex-grow pt-16 h-full w-full overflow-hidden">
        <form action={formAction} className="grid grid-cols-1 lg:grid-cols-3 h-full w-full gap-4 p-4">
            <input type="hidden" name="city" value={city.name} />
            <input type="hidden" name="vehicles" value={JSON.stringify(vehicles)} />
            <input type="hidden" name="demands" value={JSON.stringify(demands)} />
            <input type="hidden" name="useTraffic" value={useTraffic.toString()} />
            <input type="hidden" name="useWeather" value={useWeather.toString()} />

            {/* Column 1: Dispatch Controller */}
            <div className="lg:col-span-1 h-full">
                 <DispatchController 
                    isPending={isPending}
                    setVehicles={setVehicles}
                    setDemands={setDemands}
                    useTraffic={useTraffic}
                    setUseTraffic={setUseTraffic}
                    useWeather={useWeather}
                    setUseWeather={setUseWeather}
                 />
            </div>

            {/* Column 2: Map and Results */}
            <div className="lg:col-span-2 h-full flex flex-col gap-4">
                 <div className="flex-grow relative bg-muted/30 rounded-lg overflow-hidden">
                    <MapView 
                        city={city.name}
                        mapCenter={city.center}
                        vehicles={vehicles}
                        demands={demands}
                        result={result} 
                        isPending={isPending} 
                        useTraffic={useTraffic}
                    />
                </div>
                <div className="flex-shrink-0 overflow-y-auto">
                    <ResultsDisplay result={result} />
                    <div className="mt-4">
                        <SimulationPanel />
                    </div>
                </div>
            </div>
        </form>
      </main>
    </div>
  );
}
