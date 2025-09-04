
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
// ####### MAP COMPONENTS #######
// ############################

const PolylineComponent = ({ route }: { route: RouteInfo }) => {
    const map = useMap();
    const [polyline, setPolyline] = useState(null);

    useEffect(() => {
        if (!map || !route.route) return;
        
        if (polyline) {
            polyline.setMap(null);
        }

        const newPolyline = new google.maps.Polyline({
            path: route.route,
            geodesic: true,
            strokeColor: "#8E44AD",
            strokeOpacity: 0.8,
            strokeWeight: 4,
        });

        newPolyline.setMap(map);
        setPolyline(newPolyline);
        
        return () => {
            newPolyline.setMap(null);
        };
    }, [map, route]);

    return null;
};


const MapView = ({ result }: { result: OptimizationResult }) => {
  const map = useMap();

  useEffect(() => {
    if (map && result.mapCenter) {
      map.setCenter(result.mapCenter);
    }
  }, [map, result.mapCenter]);

  return (
    <>
      {result.vehicles?.map((vehicle) => (
        <AdvancedMarker key={vehicle.id} position={vehicle.position}>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <div className={`p-2 rounded-full shadow-lg ${!result.routes.some(r => r.vehicleId === vehicle.id) ? 'bg-blue-500' : 'bg-orange-500'}`}>
                    <Truck className="w-6 h-6 text-white" />
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-bold">Vehicle {vehicle.id}</p>
                <p>Status: {result.idleVehicles.some(v => v.id === vehicle.id) ? 'Idle' : 'Reallocating'}</p>
                <p>Fuel: {vehicle.fuelLevel}%</p>
                <p>Zone: {vehicle.assignedZone}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </AdvancedMarker>
      ))}
      
      {result.demands?.map((demand) => (
         <AdvancedMarker key={demand.id} position={demand.position}>
           <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <div className="p-2 rounded-full bg-yellow-400 shadow-md">
                      <Package className="w-5 h-5 text-black" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Demand Point {demand.id}</p>
                  <p>Zone: {demand.zone}</p>
                </TooltipContent>
              </Tooltip>
           </TooltipProvider>
         </AdvancedMarker>
      ))}

      {result.routes?.map((route, index) => (
        <PolylineComponent key={index} route={route} />
      ))}
    </>
  );
};


// ############################
// #### CONTROLLER & RESULTS ####
// ############################

const SubmitButton = () => {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg py-6"
    >
      {pending ? (
        <Loader2 className="animate-spin" />
      ) : (
        <div className="flex items-center gap-2">
          <Zap />
          Optimize Fleet
        </div>
      )}
    </Button>
  );
};

const defaultVehicleData = JSON.stringify(
  [
    {"id":"V1","position":{"lat":13.0827,"lng":80.2707},"capacity":4,"status":"idle", "fuelLevel": 90, "assignedZone": "A"},
    {"id":"V2","position":{"lat":13.0850,"lng":80.2670},"capacity":4,"status":"idle", "fuelLevel": 75, "assignedZone": "A"},
    {"id":"V3","position":{"lat":13.0800,"lng":80.2750},"capacity":2,"status":"idle", "fuelLevel": 80, "assignedZone": "B"},
    {"id":"V4","position":{"lat":13.0900,"lng":80.2600},"capacity":6,"status":"idle", "fuelLevel": 45, "assignedZone": "C"},
    {"id":"V5","position":{"lat":13.0750,"lng":80.2800},"capacity":4,"status":"idle", "fuelLevel": 95, "assignedZone": "B"},
    {"id":"V6","position":{"lat":13.0950,"lng":80.2780},"capacity":4,"status":"maintenance", "fuelLevel": 100, "assignedZone": "D"},
    {"id":"V7","position":{"lat":13.1000,"lng":80.2550},"capacity":4,"status":"idle", "fuelLevel": 25, "assignedZone": "C"},
    {"id":"V8","position":{"lat":13.0650,"lng":80.2650},"capacity":4,"status":"idle", "fuelLevel": 88, "assignedZone": "A"}
  ],
  null,
  2
);

const defaultDemandData = JSON.stringify(
  [
    {"id":"D1","position":{"lat":13.0830,"lng":80.2705},"zone":"A", "priority": "high"},
    {"id":"D2","position":{"lat":13.0820,"lng":80.2680},"zone":"A", "priority": "high"},
    {"id":"D3","position":{"lat":13.0845,"lng":80.2720},"zone":"A", "priority": "normal"},
    {"id":"D4","position":{"lat":13.0780,"lng":80.2690},"zone":"B", "priority": "high"},
    {"id":"D5","position":{"lat":13.0900,"lng":80.2550},"zone":"C", "priority": "normal"},
    {"id":"D6","position":{"lat":13.0920,"lng":80.2850},"zone":"D", "priority": "high"},
    {"id":"D7","position":{"lat":13.0980,"lng":80.2810},"zone":"D", "priority": "high"},
    {"id":"D8","position":{"lat":13.0990,"lng":80.2820},"zone":"D", "priority": "normal"}
  ],
  null,
  2
);


const DispatchController = ({ onRun, formKey }) => {
  const [vehicles, setVehicles] = useState(defaultVehicleData);
  const [demands, setDemands] = useState(defaultDemandData);
  const [city, setCity] = useState("Chennai");
  const [useTraffic, setUseTraffic] = useState(true);
  const [useWeather, setUseWeather] = useState(false);

  const handleFileUpload = (e, setter) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = JSON.parse(event.target.result);
          setter(JSON.stringify(content, null, 2));
        } catch (error) {
          console.error("Invalid JSON file:", error);
          alert("Error: The uploaded file is not valid JSON.");
        }
      };
      reader.readAsText(file);
    }
  };

  return (
        <Card className="flex flex-col h-full bg-background/80 backdrop-blur-sm border-gray-700">
            <CardHeader className="border-b border-gray-700">
                <div className="flex items-center gap-3">
                    <Bot className="h-8 w-8 text-primary" />
                    <CardTitle className="text-2xl font-bold">Dispatch Control</CardTitle>
                </div>
                <CardDescription>Configure simulation settings and run optimization.</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow p-6 pt-4 space-y-6 overflow-y-auto">
                <input type="hidden" name="city" value={city} />
                <input type="hidden" name="vehicles" value={vehicles} />
                <input type="hidden" name="demands" value={demands} />
                <input type="hidden" name="useTraffic" value={useTraffic} />
                <input type="hidden" name="useWeather" value={useWeather} />

                <div className="space-y-2">
                    <Label htmlFor="city-select" className="font-semibold text-lg">Region</Label>
                    <Select value={city} onValueChange={setCity}>
                        <SelectTrigger id="city-select" className="w-full">
                            <SelectValue placeholder="Select a city" />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(CITIES).map(cityName => (
                                <SelectItem key={cityName} value={cityName}>{cityName}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold text-lg">Fleet & Demand Data</h3>
                   <div className="grid grid-cols-2 gap-2">
                      <Button asChild variant="outline" className="w-full">
                          <label className="cursor-pointer">
                              <FileUp className="mr-2 h-4 w-4" /> Upload Vehicles
                              <input type="file" accept=".json" className="hidden" onChange={(e) => handleFileUpload(e, setVehicles)} />
                          </label>
                      </Button>
                       <Button asChild variant="outline" className="w-full">
                          <label className="cursor-pointer">
                              <FileUp className="mr-2 h-4 w-4" /> Upload Demands
                              <input type="file" accept=".json" className="hidden" onChange={(e) => handleFileUpload(e, setDemands)} />
                          </label>
                      </Button>
                  </div>
                </div>

                <Accordion type="single" collapsible defaultValue="item-1">
                    <AccordionItem value="item-1">
                        <AccordionTrigger className="font-semibold text-lg">Simulation Factors</AccordionTrigger>
                        <AccordionContent className="space-y-4 pt-4">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="traffic-switch" className="flex items-center gap-2">
                                    <TrafficCone className="text-orange-400"/> Real-time Traffic
                                </Label>
                                <Switch id="traffic-switch" checked={useTraffic} onCheckedChange={setUseTraffic} />
                            </div>
                            <div className="flex items-center justify-between">
                                <Label htmlFor="weather-switch" className="flex items-center gap-2">
                                    <Wind className="text-sky-400"/> Weather Forecast
                                </Label>
                                <Switch id="weather-switch" checked={useWeather} onCheckedChange={setUseWeather} />
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
                
                 <div className="pt-4">
                     <SubmitButton />
                 </div>
            </CardContent>
        </Card>
  );
};


const ResultsDisplay = ({ result }) => {
    const [isExpanded, setIsExpanded] = useState(true);

    if (!result.explanation && !result.routes) {
        return (
            <div className="absolute bottom-4 right-4 max-w-md">
                <Card className="bg-background/80 backdrop-blur-sm border-gray-700">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Info /> Awaiting Simulation
                        </CardTitle>
                        <CardDescription>
                            Configure your settings and click "Optimize Fleet" to see the results.
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    const { simulation: sim } = result;

    return (
        <div className="absolute bottom-4 left-4 right-4">
            <AnimatePresence>
                {isExpanded ? (
                    <motion.div
                        initial={{ y: "100%", opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: "100%", opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    >
                        <Card className="w-full bg-background/90 backdrop-blur-md border-gray-700 shadow-2xl max-h-[45vh] overflow-hidden flex flex-col">
                            <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-gray-700">
                                <div className="flex items-center gap-3">
                                    <Sparkles className="text-primary w-7 h-7" />
                                    <div>
                                      <CardTitle className="text-xl">Optimization Results</CardTitle>
                                      <CardDescription>Comparison of key performance indicators.</CardDescription>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setIsExpanded(false)}>
                                    <ChevronDown />
                                </Button>
                            </CardHeader>
                            <CardContent className="p-4 flex-grow overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-4">
                               {/* KPIs & Explanation Column */}
                                <div className="md:col-span-2 space-y-4">
                                  {/* Impact Cards */}
                                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                      {sim && (
                                          <>
                                          <ImpactCard title="Vehicle Utilization" value={sim.utilization.value} change={sim.utilization.change} isPositive={sim.utilization.isPositive} icon={<Gauge />} />
                                          <ImpactCard title="Avg. Wait Time" value={sim.waitTime.value} change={sim.waitTime.change} isPositive={sim.waitTime.isPositive} icon={<Clock />} />
                                          <ImpactCard title="Projected Profit" value={sim.profit.value} change={sim.profit.change} isPositive={sim.profit.isPositive} icon={<TrendingUp />} />
                                          </>
                                      )}
                                  </div>
                                  {/* AI Explanation */}
                                  <Card className="bg-background/50">
                                    <CardHeader className="pb-2">
                                      <CardTitle className="text-lg flex items-center gap-2"><Bot/> AI Explanation</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                      <p className="text-sm text-muted-foreground">{result.explanation}</p>
                                    </CardContent>
                                  </Card>
                                </div>

                                {/* Assignments Column */}
                                <div className="space-y-4">
                                  <Card className="bg-background/50 h-full flex flex-col">
                                    <CardHeader className="pb-2">
                                      <CardTitle className="text-lg">Reallocation Plan</CardTitle>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-y-auto">
                                      {result.routes.length > 0 ? (
                                        <Table>
                                          <TableHeader>
                                            <TableRow>
                                              <TableHead>Vehicle</TableHead>
                                              <TableHead>Destination</TableHead>
                                              <TableHead>ETA</TableHead>
                                            </TableRow>
                                          </TableHeader>
                                          <TableBody>
                                            {result.routes.map(r => (
                                              <TableRow key={r.vehicleId}>
                                                <TableCell className="font-medium">{r.vehicleId}</TableCell>
                                                <TableCell>{r.summary.split(' to ')[1]}</TableCell>
                                                <TableCell>{r.eta} min</TableCell>
                                              </TableRow>
                                            ))}
                                          </TableBody>
                                        </Table>
                                      ) : (
                                        <p className="text-sm text-muted-foreground text-center py-4">No reallocations needed.</p>
                                      )}
                                    </CardContent>
                                  </Card>

                                  <Accordion type="single" collapsible>
                                    <AccordionItem value="idle-vehicles">
                                      <AccordionTrigger className="text-base font-medium bg-background/50 px-4 rounded-md">
                                        {`Idle Vehicles (${result.idleVehicles.length})`}
                                      </AccordionTrigger>
                                      <AccordionContent className="p-2">
                                        {result.idleVehicles.length > 0 ? (
                                          <p className="text-sm text-muted-foreground px-2">
                                            {result.idleVehicles.map(v => `${v.id} (Fuel: ${v.fuelLevel}%, Zone: ${v.assignedZone})`).join(', ')}
                                          </p>
                                        ) : (
                                          <p className="text-sm text-muted-foreground px-2">No vehicles are idle.</p>
                                        )}
                                      </AccordionContent>
                                    </AccordionItem>
                                  </Accordion>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                ) : (
                     <motion.div
                        initial={{ y: 100, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 100, opacity: 0 }}
                        className="absolute bottom-4 right-4"
                     >
                        <Button onClick={() => setIsExpanded(true)}>
                            <ChevronUp className="mr-2"/>
                            Show Results
                        </Button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

const ImpactCard = ({ title, value, change, isPositive, icon }) => (
    <Card className="bg-background/50">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            {icon}
        </CardHeader>
        <CardContent>
            <div className="text-2xl font-bold">{value}</div>
            <p className={`text-xs ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                {change}
            </p>
        </CardContent>
    </Card>
);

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
  const { toast } = useToast();
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'running_app'
  const [formKey, setFormKey] = useState(Date.now());

  const initialState: OptimizationResult = {
    vehicles: JSON.parse(defaultVehicleData),
    demands: JSON.parse(defaultDemandData),
    routes: [],
    idleVehicles: [],
    explanation: '',
    mapCenter: CITIES["Chennai"],
    error: undefined,
  };

  const [state, formAction] = useActionState(runOptimization, initialState);
  
  const handleReset = () => {
    // Reset form and state by changing the key of the form element
    setFormKey(Date.now());
    // Potentially reset any other visual state if needed
  };

  useEffect(() => {
    if (state?.error) {
      toast({
        variant: "destructive",
        title: "Optimization Error",
        description: state.error,
      });
    }
  }, [state?.error, toast]);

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
      <main className="h-screen w-screen bg-background text-foreground flex flex-col">
        <Header onBack={() => setAppState('selecting_mode')} />
        <div className="h-full w-full pt-16 flex-grow">
          <form
            key={formKey}
            action={formAction}
            className="h-full w-full grid grid-cols-1 lg:grid-cols-4 gap-4 p-4"
          >
            <div className="lg:col-span-1 h-full">
              <DispatchController onRun={() => {}} formKey={formKey} />
            </div>

            <div className="lg:col-span-3 h-full rounded-lg overflow-hidden relative">
              <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!}>
                  <Map
                      mapId="b16b5a3154f85603"
                      defaultCenter={initialState.mapCenter}
                      defaultZoom={12}
                      gestureHandling={'greedy'}
                      disableDefaultUI={true}
                  >
                     <MapView result={state} />
                  </Map>
                  <ResultsDisplay result={state} />
              </APIProvider>
            </div>
          </form>
        </div>
      </main>
    );
  }

  return null;
}
