

// @ts-nocheck
"use client";

import React, { useState, useActionState, useEffect, useMemo, useRef } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
  Pin,
  MapControl,
  ControlPosition,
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
  simulation: {
    utilization: { value: "0%", change: "N/A", isPositive: true },
    waitTime: { value: "0 min", change: "N_A", isPositive: true },
    profit: { value: "₹0", change: "N/A", isPositive: true },
    spikeComparison: [],
  },
};

// ############################
// ##### MAP COMPONENTS #######
// ############################

const MapView = ({ vehicles, demands, routes, center }) => {
  const map = useMap();

  // Fit bounds to markers whenever data changes
  useEffect(() => {
    if (!map) return;

    if (!vehicles?.length && !demands?.length) {
      map.setCenter(center);
      map.setZoom(11);
      return;
    }

    const bounds = new window.google.maps.LatLngBounds();
    vehicles.forEach((v) => bounds.extend(v.position));
    demands.forEach((d) => bounds.extend(d.position));

    if (bounds.isEmpty()) {
       map.setCenter(center);
       map.setZoom(11);
    } else {
       map.fitBounds(bounds, 100); // 100px padding
    }

  }, [map, vehicles, demands, center]);

  const mapOptions = {
    mapId: "e91a67a9426f8698",
    disableDefaultUI: false,
    gestureHandling: "greedy",
    zoomControl: true,
    fullscreenControl: true,
    mapTypeControl: true,
  };
  
  const getVehicleColor = (vehicle) => {
    if (routes.some(r => r.vehicleId === vehicle.id)) return "#4A90E2"; // Blue if on a route
    if (vehicle.status === 'idle') return "#4CAF50"; // Green for idle
    if (vehicle.status === 'busy') return "#F44336"; // Red for busy
    return "#9E9E9E"; // Gray for maintenance/other
  }

  return (
    <Map {...mapOptions} center={center} zoom={11} className="h-full w-full rounded-lg">
      {vehicles.map((vehicle) => (
        <AdvancedMarker key={vehicle.id} position={vehicle.position} title={`Vehicle ${vehicle.id}`}>
          <Pin
            background={getVehicleColor(vehicle)}
            borderColor={"#fff"}
            glyphColor={"#fff"}
          >
            <Car />
          </Pin>
        </AdvancedMarker>
      ))}
      {demands.map((demand) => (
        <AdvancedMarker key={demand.id} position={demand.position} title={`Demand ${demand.id}`}>
          <Pin background={"#FBBC04"} borderColor={"#000"}>
            <Package />
          </Pin>
        </AdvancedMarker>
      ))}
    </Map>
  );
};


// ############################
// #### RESULTS DISPLAY #######
// ############################

const StatCard = ({ title, value, change, isPositive }) => (
  <Card className="bg-muted/30">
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
    if (!result || !result.vehicles?.length) {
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

    const hasReallocations = result.routes?.length > 0;

    return (
        <div className="h-full flex flex-col gap-4">
          <Card className="flex-grow bg-background/30">
            <CardHeader>
              <CardTitle>Reallocation Recommendations</CardTitle>
              <CardDescription>AI-powered suggestions to balance fleet distribution.</CardDescription>
            </CardHeader>
            <CardContent>
              {hasReallocations ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle ID</TableHead>
                      <TableHead>Current Zone</TableHead>
                      <TableHead>Recommended Zone</TableHead>
                      <TableHead>Est. ETA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.routes.map((r) => (
                      <TableRow key={r.vehicleId}>
                        <TableCell className="font-medium">{r.vehicleId}</TableCell>
                        <TableCell>{result.vehicles.find(v => v.id === r.vehicleId)?.assignedZone || 'N/A'}</TableCell>
                        <TableCell>{r.summary.split(' to Zone ')[1]?.split(' ')[0] || 'N/A'}</TableCell>
                        <TableCell>{r.eta} mins</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                 <div className="text-center py-8 text-muted-foreground">
                    <p>No reallocations were needed based on the current data.</p>
                 </div>
              )}
            </CardContent>
          </Card>
          
          {result.explanation && hasReallocations && (
              <Card className="bg-background/30">
                  <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-lg">
                          <Sparkles size={16} className="text-primary"/>
                          AI Explanation
                      </CardTitle>
                  </CardHeader>
                  <CardContent>
                      <p className="text-sm text-muted-foreground">{result.explanation}</p>
                  </CardContent>
              </Card>
          )}

          {result.simulation && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard title="Avg. Utilization" {...result.simulation.utilization} />
                <StatCard title="Avg. Wait Time" {...result.simulation.waitTime} />
                <StatCard title="Projected Profit" {...result.simulation.profit} />
            </div>
          )}
        </div>
    )
}

// ############################
// ### SIMULATION PANEL #######
// ############################

const SimulationPanel = ({ simulation }) => {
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
            
             {simulation?.spikeComparison?.length > 0 && (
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
                           {simulation.spikeComparison.map((row) => (
                             <TableRow key={row.metric}>
                                <TableCell>{row.metric}</TableCell>
                                <TableCell>{row.before}</TableCell>
                                <TableCell>{row.after}</TableCell>
                                <TableCell className={row.impactColor}>{row.impact}</TableCell>
                            </TableRow>
                           ))}
                        </TableBody>
                    </Table>
                </div>
            )}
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
                    toast({ variant: 'destructive', title: "CSV Error", description: `File ${file.name} is empty or has no data.` });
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
                toast({ variant: 'destructive', title: "File Read Error", description: `Could not read file ${file.name}.` });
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
                status: row.Status?.toLowerCase() || 'idle',
                capacity: parseInt(row.Capacity),
                fuelLevel: parseInt(row['Fuel_Level (%)'] || row['Fuel_Level']),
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
    <div className="feature-card p-8 rounded-2xl text-center flex flex-col items-center">
        <div className="bg-primary/20 text-primary p-4 rounded-full mb-6">
            {icon}
        </div>
        <h3 className="text-2xl lg:text-3xl font-bold mb-4">{title}</h3>
        <p className="text-base lg:text-lg text-white/80">{description}</p>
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

  // Derive map center from the result if available, otherwise use selected city
  const mapCenter = useMemo(() => {
    // If there are vehicles or demands, let the MapView calculate the center
    if (vehicles.length > 0 || demands.length > 0) {
      const allPoints = [
        ...vehicles.map(v => v.position),
        ...demands.map(d => d.position)
      ];
      // This is a simplified centering logic. The MapView's fitBounds is more accurate.
      // We are just providing a rough center to start with.
      const lats = allPoints.map(p => p.lat);
      const lngs = allPoints.map(p => p.lng);
      return {
        lat: (Math.min(...lats) + Math.max(...lats)) / 2,
        lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      };
    }
    // Fallback to the city center if no data is loaded
    return result?.mapCenter || city.center;
  }, [result?.mapCenter, city.center, vehicles, demands]);
  
  const handleScrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (appState === 'landing') {
      return (
        <div className="bg-background text-white">
            {/* Header */}
            <header className="fixed top-0 z-50 w-full bg-transparent">
                <div className="container flex h-16 items-center px-8 mx-auto">
                    <div className="flex items-center gap-2">
                        <Bot className="h-8 w-8 text-primary" />
                        <h1 className="text-2xl font-bold">Fle-w</h1>
                    </div>
                    <div className="flex flex-1 items-center justify-end space-x-6 text-sm">
                        <a href="#about" onClick={(e) => { e.preventDefault(); handleScrollTo('about'); }} className="transition-colors hover:text-primary">About</a>
                        <a href="#features" onClick={(e) => { e.preventDefault(); handleScrollTo('features'); }} className="transition-colors hover:text-primary">Features</a>
                        <a href="#f1-theme" onClick={(e) => { e.preventDefault(); handleScrollTo('f1-theme'); }} className="transition-colors hover:text-primary">Why F1?</a>
                        <Button
                            onClick={() => setAppState('selecting_mode')}
                            className="bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20"
                        >
                            Login / Sign Up
                        </Button>
                    </div>
                </div>
            </header>
            
            {/* Hero Section */}
            <div className="relative flex min-h-screen w-full flex-col overflow-hidden">
                <video
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="absolute top-0 left-0 w-full h-full object-cover z-0"
                >
                  <source src="https://ik.imagekit.io/ollvf7fhfm/Generate_a_hyperrealistic_202509042114.mp4?updatedAt=1757001261714" type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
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

            {/* About Section - Full Screen */}
            <section
              id="about"
              className="relative h-screen w-full flex items-center justify-start overflow-hidden"
            >
              <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute top-0 left-0 w-full h-full object-cover z-0"
                poster="https://ik.imagekit.io/ollvf7fhfm/Gemini_Generated_Image_75o8jb75o8jb75o8.png?updatedAt=1756985851709"
              >
                <source src="https://videos.pexels.com/video-files/8571404/8571404-hd_1920_1080_30fps.mp4" type="video/mp4" />
                Your browser does not support the video tag.
              </video>
              <div className="absolute inset-0 bg-black/70 z-10"></div>
              <div className="relative z-20 container max-w-5xl mx-auto px-4 lg:px-8">
                  <h2 className="text-5xl lg:text-7xl font-bold mb-8 font-dm-sans">What is Fle-w?</h2>
                  <p className="text-2xl lg:text-3xl text-white/80 leading-relaxed max-w-4xl font-telegraf">
                      Fle-w is an intelligent fleet management platform designed to bring cutting-edge AI and real-time data to logistics and transportation. Whether you're running a last-mile delivery service, a ride-hailing company, or managing public sector vehicles, Fle-w provides the tools to optimize routes, assign resources intelligently, and simulate complex scenarios with ease. Our goal is to minimize costs, reduce travel time, and provide clear, actionable insights for any fleet operation.
                  </p>
              </div>
            </section>

            {/* Features Section - Full Screen */}
            <section id="features" className="relative w-full h-screen overflow-hidden text-white flex flex-col items-center justify-center">
                <Image
                    src="https://ik.imagekit.io/ollvf7fhfm/ChatGPT%20Image%20Sep%204,%202025,%2010_48_50%20AM_Nero_AI_Image_Upscaler_Photo.png?updatedAt=1756963582758"
                    alt="Racetrack background"
                    fill
                    objectFit="cover"
                    quality={100}
                />
                <div className="absolute inset-0 bg-black/60"></div>
                <div className="relative z-10 container mx-auto px-4 text-center flex flex-col items-center justify-center h-full">
                    <h2 className="text-5xl lg:text-7xl font-bold mb-16">Why Choose Fle-w?</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-10 max-w-7xl w-full">
                        <FeatureCard
                            icon={<Zap size={40} />}
                            title="AI-Powered Optimization"
                            description="Leverage a sophisticated greedy algorithm and GenAI to find the most efficient vehicle-to-demand assignments."
                        />
                        <FeatureCard
                            icon={<MapIcon size={40} />}
                            title="Real-Time Simulation"
                            description="Visualize your entire dispatch plan on an interactive map and toggle simulations for traffic and weather."
                        />
                        <FeatureCard
                            icon={<Sparkles size={40} />}
                            title="Multi-Mode Flexibility"
                            description="Tailor the simulation to your specific industry, from e-commerce delivery to ride-sharing."
                        />
                    </div>
                </div>
            </section>
            
            {/* F1 Theme Section */}
            <section id="f1-theme" className="h-screen w-full flex items-center justify-center f1-section">
              <div className="container max-w-5xl mx-auto text-center px-4 text-white">
                  <h2 className="text-6xl lg:text-8xl font-bold mb-12">🏎️ Why the F1 Theme?</h2>
                  <div className="space-y-8 text-2xl lg:text-3xl text-white/80 max-w-4xl mx-auto">
                      <p>"We chose Formula 1 because F1 cars are all about <span className="text-primary font-semibold">SPEED</span> and <span className="text-primary font-semibold">OPTIMIZATION</span> - just like what we do for fleet vehicles."</p>
                      <p>"In F1, every millisecond matters. In fleet management, every minute of idle time costs money."</p>
                      <p>"We treat your delivery trucks, taxis, and service vehicles like F1 race cars - optimizing their routes, speed, and efficiency to win the race against competitors."</p>
                      <p>"F1 = <span className="font-bold text-white">Fast</span> + <span className="font-bold text-white">Smart</span>. That's exactly what we make your fleet: Fast deliveries, Smart routing."</p>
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
            <div className="lg:col-span-1 h-full overflow-y-auto">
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
            <div className="lg:col-span-2 h-full flex flex-col gap-4 overflow-y-auto">
                 <div className="flex-grow bg-muted/30 rounded-lg overflow-hidden">
                     <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!}>
                         <MapView
                          vehicles={vehicles}
                          demands={demands}
                          routes={result?.routes || []}
                          center={mapCenter}
                        />
                     </APIProvider>
                 </div>
                <div className="flex-shrink-0 overflow-y-auto">
                    <ResultsDisplay result={result} />
                    <div className="mt-4">
                        <SimulationPanel simulation={result?.simulation} />
                    </div>
                </div>
            </div>
        </form>
      </main>
    </div>
  );
}

    

    
