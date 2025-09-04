
// @ts-nocheck
"use client";

import React, { useState, useEffect, useRef, useActionState } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
  Pin,
  MapControl,
  ControlPosition
} from "@vis.gl/react-google-maps";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertCircle,
  Bot,
  Car,
  ChevronDown,
  ChevronUp,
  FileUp,
  Fuel,
  Gauge,
  Info,
  Loader2,
  MapIcon,
  Package,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  TrafficCone,
  Trash2,
  Truck,
  Wind,
  X,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { runOptimization } from "./actions";
import type { OptimizationResult, RouteInfo, Vehicle, Demand } from "@/lib/data";
import { CITIES } from "@/lib/data";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";


// ############################
// #### LANDING & SELECTION ####
// ############################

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

// ### Main Application Component ###
function App() {
  return (
      <main className="flex h-screen w-full bg-background">
          <div className="flex flex-1">
              <AppContent />
          </div>
      </main>
  );
}

function AppContent() {
  const { toast } = useToast();
  
  const initialState: OptimizationResult = {
    vehicles: [],
    demands: [],
    routes: [],
    idleVehicles: [],
    explanation: 'Click "Run Optimization" to see the AI-powered fleet analysis.',
    mapCenter: CITIES['New York'],
  };

  const [state, formAction] = useActionState(runOptimization, initialState);
  
  const handleReset = () => {
    // Reset form and state by changing the key of the form element
    window.location.reload();
  };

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
    <div className="flex w-full h-full">
        <form action={formAction} className="contents">
             <DispatchController onReset={handleReset} />
             <div className="flex-1 flex flex-col h-full">
                <MapView results={state} />
                <AnimatePresence>
                  {state.vehicles?.length > 0 && <ResultsDisplay results={state} />}
                </AnimatePresence>
             </div>
        </form>
    </div>
  );
}


// ############################
// ###### CONTROLLERS #######
// ############################

const DispatchController = ({ onReset }) => {
  const { pending } = useFormStatus();
  const [city, setCity] = useState('Chennai');
  const [useTraffic, setUseTraffic] = useState(true);
  const [useWeather, setUseWeather] = useState(true);

  const [vehicles, setVehicles] = useState(() => [
      { id: 'V1', position: { lat: 13.0827, lng: 80.2707 }, capacity: 4, fuelLevel: 90, status: 'idle', assignedZone: 'A' },
      { id: 'V2', position: { lat: 13.07, lng: 80.25 }, capacity: 4, fuelLevel: 75, status: 'idle', assignedZone: 'B' },
      { id: 'V3', position: { lat: 13.09, lng: 80.28 }, capacity: 2, fuelLevel: 45, status: 'idle', assignedZone: 'C' },
      { id: 'V4', position: { lat: 13.06, lng: 80.26 }, capacity: 6, fuelLevel: 95, status: 'idle', assignedZone: 'D' },
      { id: 'V5', position: { lat: 13.08, lng: 80.29 }, capacity: 4, fuelLevel: 60, status: 'maintenance', assignedZone: 'A' },
  ]);
  
  const [demands, setDemands] = useState(() => [
      { id: 'D1', position: { lat: 13.083, lng: 80.271 }, parcels: 1, priority: 'high', zone: 'A' },
      { id: 'D2', position: { lat: 13.085, lng: 80.275 }, parcels: 1, priority: 'medium', zone: 'A' },
      { id: 'D3', position: { lat: 13.088, lng: 80.269 }, parcels: 2, priority: 'low', zone: 'A' },
      { id: 'D4', position: { lat: 13.072, lng: 80.255 }, parcels: 1, priority: 'high', zone: 'B' },
      { id: 'D5', position: { lat: 13.068, lng: 80.248 }, parcels: 1, priority: 'low', zone: 'B' },
      { id: 'D6', position: { lat: 13.092, lng: 80.281 }, parcels: 3, priority: 'high', zone: 'C' },
      { id: 'D7', position: { lat: 13.065, lng: 80.265 }, parcels: 1, priority: 'medium', zone: 'D' },
      { id: 'D8', position: { lat: 13.058, lng: 80.262 }, parcels: 1, priority: 'medium', zone: 'D' },
      { id: 'D9', position: { lat: 13.061, lng: 80.258 }, parcels: 1, priority: 'medium', zone: 'D' },
  ]);

  const [isFleetOpen, setIsFleetOpen] = useState(false);
  const [isDemandOpen, setIsDemandOpen] = useState(false);

  const vehicleInputRef = useRef<HTMLInputElement>(null);
  const demandInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>, type: 'vehicle' | 'demand') => {
      const file = event.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (e) => {
              try {
                  const data = JSON.parse(e.target?.result as string);
                  if (type === 'vehicle') {
                      setVehicles(data);
                  } else {
                      setDemands(data);
                  }
              } catch (error) {
                  console.error("Error parsing file:", error);
                  // You might want to show a toast message here
              }
          };
          reader.readAsText(file);
      }
  };


  return (
      <aside className="w-96 flex flex-col border-r h-full bg-background z-10 p-4 space-y-4">
          <Card>
              <CardHeader>
                  <CardTitle>FleetFlow Optimizer</CardTitle>
                  <CardDescription>Configure and run the simulation.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Select name="city" value={city} onValueChange={setCity}>
                          <SelectTrigger id="city">
                              <SelectValue placeholder="Select city" />
                          </SelectTrigger>
                          <SelectContent>
                              {Object.keys(CITIES).map(cityName => (
                                  <SelectItem key={cityName} value={cityName}>{cityName}</SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                  </div>
                  
                  <div className="flex items-center justify-between">
                      <Label htmlFor="useTraffic" className="flex items-center gap-2"><TrafficCone /> Use Real-Time Traffic</Label>
                      <Switch id="useTraffic" name="useTraffic" checked={useTraffic} onCheckedChange={setUseTraffic} />
                  </div>
                  
                  <div className="flex items-center justify-between">
                      <Label htmlFor="useWeather" className="flex items-center gap-2"><Wind /> Factor in Weather</Label>
                      <Switch id="useWeather" name="useWeather" checked={useWeather} onCheckedChange={setUseWeather} />
                  </div>
              </CardContent>
          </Card>
          
          <Card>
              <CardHeader>
                  <CardTitle className="text-lg">Data Input</CardTitle>
              </CardHeader>
              <CardContent>
                  <Accordion type="single" collapsible>
                      <AccordionItem value="vehicles">
                          <AccordionTrigger onClick={() => setIsFleetOpen(!isFleetOpen)}>
                              <div className="flex items-center gap-2"><Car /> Fleet ({vehicles.length})</div>
                          </AccordionTrigger>
                          <AccordionContent>
                              <Button variant="outline" size="sm" className="w-full mb-2" onClick={() => vehicleInputRef.current?.click()}>
                                  <FileUp className="mr-2"/> Upload Vehicles.json
                              </Button>
                              <div className="max-h-48 overflow-y-auto text-xs p-2 bg-muted rounded-md">
                                 <pre>{JSON.stringify(vehicles, null, 2)}</pre>
                              </div>
                          </AccordionContent>
                      </AccordionItem>
                      <AccordionItem value="demands">
                          <AccordionTrigger onClick={() => setIsDemandOpen(!isDemandOpen)}>
                              <div className="flex items-center gap-2"><Package /> Demand ({demands.length})</div>
                          </AccordionTrigger>
                          <AccordionContent>
                              <Button variant="outline" size="sm" className="w-full mb-2" onClick={() => demandInputRef.current?.click()}>
                                  <FileUp className="mr-2"/> Upload Demands.json
                              </Button>
                              <div className="max-h-48 overflow-y-auto text-xs p-2 bg-muted rounded-md">
                                 <pre>{JSON.stringify(demands, null, 2)}</pre>
                              </div>
                          </AccordionContent>
                      </AccordionItem>
                  </Accordion>
              </CardContent>
          </Card>
          
          <input type="hidden" name="vehicles" value={JSON.stringify(vehicles)} />
          <input type="hidden" name="demands" value={JSON.stringify(demands)} />
          <input type="file" ref={vehicleInputRef} className="hidden" accept=".json" onChange={(e) => handleFileChange(e, 'vehicle')} />
          <input type="file" ref={demandInputRef} className="hidden" accept=".json" onChange={(e) => handleFileChange(e, 'demand')} />

          <div className="mt-auto space-y-2">
              <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? <Loader2 className="animate-spin" /> : <Zap />}
                  Run Optimization
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={onReset} disabled={pending}>
                  Reset
              </Button>
          </div>
      </aside>
  );
};



// ############################
// ######## MAP VIEW ##########
// ############################

function MapView({ results }: { results: OptimizationResult }) {
    const map = useMap();
    const { routes, vehicles, demands, mapCenter, idleVehicles } = results;

    useEffect(() => {
        if (map && mapCenter) {
            map.moveCamera({ center: mapCenter, zoom: 12 });
        }
    }, [map, mapCenter]);

    // Combine reallocated and idle vehicles for marker rendering
    const reallocatedVehicleIds = new Set(routes.map(r => r.vehicleId));
    const allVehicles = vehicles.map(v => ({
        ...v,
        status: reallocatedVehicleIds.has(v.id) ? 'reallocating' : v.status
    }));

    return (
        <div className="w-full h-2/3 relative">
            <Map
                defaultCenter={mapCenter}
                defaultZoom={12}
                mapId={process.env.NEXT_PUBLIC_MAP_ID}
                disableDefaultUI={true}
                gestureHandling={'greedy'}
            >
                {demands.map((demand) => (
                    <AdvancedMarker key={demand.id} position={demand.position}>
                        <Pin background={'#FBBC04'} glyphColor={'#000'} borderColor={'#000'}>
                           <Package size={16}/>
                        </Pin>
                    </AdvancedMarker>
                ))}

                {allVehicles.map((vehicle) => {
                     const isReallocating = vehicle.status === 'reallocating';
                     const isMaintenance = vehicle.status === 'maintenance';
                     const color = isReallocating ? '#4285F4' : (isMaintenance ? '#EA4335' : '#34A853');
                     
                     return (
                        <AdvancedMarker key={vehicle.id} position={vehicle.position}>
                           <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: color }}>
                                    <Car size={18} color="#fff" />
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>ID: {vehicle.id}</p>
                                  <p>Status: {vehicle.status}</p>
                                  <p>Fuel: {vehicle.fuelLevel}%</p>
                                </TooltipContent>
                              </Tooltip>
                           </TooltipProvider>
                        </AdvancedMarker>
                    );
                })}
                
                {routes.map((route, index) => (
                   <Polyline key={index} path={route.route} />
                ))}
            </Map>
        </div>
    );
}

const Polyline = ({ path }: { path: { lat: number, lng: number }[] }) => {
  const map = useMap();
  const [polyline, setPolyline] = useState<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;
    
    const newPolyline = new google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor: '#4285F4',
      strokeOpacity: 0.8,
      strokeWeight: 4,
    });

    newPolyline.setMap(map);
    setPolyline(newPolyline);

    return () => {
      newPolyline.setMap(null);
    };
  }, [map, path]);

  return null;
};

// ############################
// ###### RESULTS VIEW ########
// ############################

function ResultsDisplay({ results }: { results: OptimizationResult }) {
    const { explanation, routes, idleVehicles, simulation } = results;

    if (!simulation) {
       return (
         <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ ease: "easeInOut" }}
             className="w-full h-1/3 bg-muted border-t p-4 flex items-center justify-center"
         >
            <div className="text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary mb-2" />
              <p className="text-lg">Waiting for optimization results...</p>
            </div>
         </motion.div>
       );
    }
    
    return (
       <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ ease: "easeInOut" }}
          className="w-full h-1/3 bg-muted border-t p-4 overflow-y-auto"
       >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Column 1: Impact Cards */}
              <div className="col-span-1 space-y-4">
                 <h3 className="text-lg font-semibold flex items-center gap-2"><TrendingUp /> Performance Impact</h3>
                 <ImpactCard
                    title="Vehicle Utilization"
                    value={simulation.utilization.value}
                    change={simulation.utilization.change}
                    isPositive={simulation.utilization.isPositive}
                    icon={<Gauge />}
                 />
                 <ImpactCard
                    title="Avg. Wait Time"
                    value={simulation.waitTime.value}
                    change={simulation.waitTime.change}
                    isPositive={simulation.waitTime.isPositive}
                    icon={<Clock />}
                 />
                 <ImpactCard
                    title="Projected Profit"
                    value={simulation.profit.value}
                    change={simulation.profit.change}
                    isPositive={simulation.profit.isPositive}
                    icon={<Users />}
                 />
              </div>

              {/* Column 2: AI Explanation & Reallocation Plan */}
              <div className="col-span-1 lg:col-span-2 space-y-4">
                  <Card>
                      <CardHeader>
                          <CardTitle className="flex items-center gap-2"><Bot /> AI Explanation</CardTitle>
                      </CardHeader>
                      <CardContent>
                          <p className="text-sm">{explanation}</p>
                      </CardContent>
                  </Card>
                  
                  <Card>
                      <CardHeader>
                          <CardTitle className="flex items-center gap-2"><RouteIcon /> Reallocation Plan</CardTitle>
                      </CardHeader>
                      <CardContent>
                          <ReallocationTable routes={routes} idleVehicles={idleVehicles} />
                      </CardContent>
                  </Card>
              </div>
          </div>
       </motion.div>
    );
}

const ImpactCard = ({ title, value, change, isPositive, icon }) => (
    <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            {icon}
        </CardHeader>
        <CardContent>
            <div className="text-2xl font-bold">{value}</div>
            <p className={cn("text-xs", isPositive ? "text-green-400" : "text-red-400")}>
                {change}
            </p>
        </CardContent>
    </Card>
);

function ReallocationTable({ routes, idleVehicles }) {
  if (routes.length === 0 && idleVehicles.length === 0) {
    return <p className="text-sm text-muted-foreground">No vehicle movements recommended.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Vehicle</TableHead>
          <TableHead>Action</TableHead>
          <TableHead>ETA</TableHead>
          <TableHead>Reason</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {routes.map(route => (
          <TableRow key={route.vehicleId}>
            <TableCell className="font-medium">{route.vehicleId}</TableCell>
            <TableCell>
                <span className="text-blue-400 font-semibold">Reallocate</span>
            </TableCell>
            <TableCell>{route.eta} min</TableCell>
            <TableCell>{route.summary}</TableCell>
          </TableRow>
        ))}
        {idleVehicles.map(vehicle => (
          <TableRow key={vehicle.id}>
            <TableCell className="font-medium">{vehicle.id}</TableCell>
            <TableCell>
              <span className="text-green-400 font-semibold">Idle</span>
            </TableCell>
            <TableCell>N/A</TableCell>
            <TableCell>Remains in Zone {vehicle.assignedZone} (balanced)</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}


export default function Home() {
  const { toast } = useToast();
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'running_app'
  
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
                            Get Started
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
            <section
              id="f1-theme"
              className="relative h-screen w-full flex items-center justify-center overflow-hidden text-white"
            >
              <video
                autoPlay
                loop
                muted
                playsInline
                className="absolute top-0 left-0 w-full h-full object-cover z-0"
              >
                <source src="https://ik.imagekit.io/ollvf7fhfm/The_truck_and_202509050015.mp4?updatedAt=1757011523994" type="video/mp4" />
                Your browser does not support the video tag.
              </video>
              <div className="absolute inset-0 bg-black/70 z-10"></div>
              <div className="relative z-20 container max-w-4xl mx-auto px-4 lg:px-8 text-center">
                  <h2 className="text-5xl lg:text-7xl mb-8 font-montserrat font-bold">Why the F1 Theme?</h2>
                  <p className="text-xl lg:text-2xl text-white/90 leading-relaxed max-w-3xl mx-auto text-left">
                      We chose Formula 1 because it's all about speed and optimization—just like what we do for fleet vehicles. In F1, every millisecond matters. In fleet management, every minute of idle time costs money. We treat your delivery trucks, taxis, and service vehicles like F1 race cars—optimizing their routes, speed, and efficiency to win the race against competitors. F1 = Fast + Smart. That's exactly what we make your fleet: Fast deliveries, Smart routing.
                  </p>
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

  if (appState === 'running_app') {
    return (
       <>
         <Header onBack={() => setAppState('selecting_mode')} />
         <main className="flex h-screen w-full bg-background pt-16">
            <AppContent />
         </main>
       </>
    );
  }

  return null;
}
