
// @ts-nocheck
"use client";

import React, { useState, useEffect, useRef, useActionState } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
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
  Settings,
  Download,
  Terminal,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Map, AdvancedMarker, Pin, useMap } from "@vis.gl/react-google-maps";

import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { useToast } from "@/hooks/use-toast";
import type { OptimizationResult, Vehicle, Demand, Allocation } from "@/lib/data";
import { CITIES } from "@/lib/data";
import { runOptimization } from "./actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';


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
// #### MAIN APPLICATION ####
// ############################

const SubmitButton = () => {
    const { pending } = useFormStatus();
    return (
        <Button type="submit" disabled={pending} className="w-full">
            {pending ? <Loader2 className="animate-spin" /> : "Process Demands"}
            <span className="ml-2">⏭️</span>
        </Button>
    );
};

const DispatchController = ({ formAction, state }) => {
    const [city, setCity] = useState("Hyderabad");
    const [useTraffic, setUseTraffic] = useState(true);
    const [useWeather, setUseWeather] = useState(true);

    const { toast } = useToast();

    useEffect(() => {
        if (state?.error) {
            toast({
                variant: 'destructive',
                title: 'An error occurred',
                description: state.error,
            });
        }
    }, [state?.error, toast]);

    return (
        <form action={formAction} className="bg-background/80 backdrop-blur-sm border-r border-border flex flex-col h-full">
            <div className="p-4 border-b border-border">
                <h2 className="text-xl font-bold flex items-center gap-2"><Settings/> Simulation Controls</h2>
            </div>

            <div className="p-4 space-y-6 flex-grow">
                 <div>
                    <Label htmlFor="city-select">City</Label>
                    <Select name="city" value={city} onValueChange={setCity}>
                        <SelectTrigger id="city-select">
                            <SelectValue placeholder="Select City" />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(CITIES).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                
                <div className="flex items-center justify-between">
                    <Label htmlFor="traffic-switch" className="flex items-center gap-2"><TrafficCone/> Use Real-Time Traffic</Label>
                    <Switch id="traffic-switch" name="useTraffic" checked={useTraffic} onCheckedChange={setUseTraffic} value={String(useTraffic)} />
                </div>
                
                <div className="flex items-center justify-between">
                    <Label htmlFor="weather-switch" className="flex items-center gap-2"><Wind/> Use Weather Data</Label>
                    <Switch id="weather-switch" name="useWeather" checked={useWeather} onCheckedChange={setUseWeather} value={String(useWeather)} />
                </div>
                
                <input type="hidden" name="currentTime" value={state.currentTime || new Date('2025-01-09T08:55:00Z').toISOString()} />
            </div>

            <div className="p-4 border-t border-border mt-auto">
                 <SubmitButton />
                 <Button variant="outline" className="w-full mt-2" onClick={() => window.location.reload()}>
                    Reset Simulation
                 </Button>
            </div>
             <div className="p-4 border-t border-border">
                <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Terminal /> Logs</h3>
                <ScrollArea className="h-48 w-full rounded-md border p-2 bg-black/50 font-mono text-xs">
                    {state.logs?.map((log, i) => <p key={i} className="whitespace-pre-wrap">{log}</p>).reverse()}
                </ScrollArea>
            </div>
        </form>
    );
}

const DirectionsRenderer = ({ allocation, vehicle, demand }) => {
    const map = useMap();
    const [directions, setDirections] = useState(null);
    const [directionsRenderer, setDirectionsRenderer] = useState(null);

    useEffect(() => {
        if (!map || !vehicle || !demand) return;

        if (!directionsRenderer) {
          setDirectionsRenderer(new google.maps.DirectionsRenderer({
              suppressMarkers: true, // We use our own markers
              preserveViewport: true,
          }));
        }
        
        return () => {
            // Cleanup on unmount
            if (directionsRenderer) {
                directionsRenderer.setMap(null);
            }
        };

    }, [map, directionsRenderer]);

    useEffect(() => {
        if (!map || !directionsRenderer || !vehicle || !demand) return;

        directionsRenderer.setMap(map);
        
        const priority = demand.priority;
        let strokeColor = 'green';
        if (priority >= 4) strokeColor = 'red';
        else if (priority >= 3) strokeColor = 'orange';

        directionsRenderer.setOptions({
            polylineOptions: {
                strokeColor,
                strokeWeight: 4,
                strokeOpacity: 0.8,
            }
        });

        const directionsService = new google.maps.DirectionsService();

        directionsService.route({
            origin: vehicle.position,
            destination: demand.drop,
            waypoints: [{location: demand.pickup, stopover: true}],
            travelMode: google.maps.TravelMode.DRIVING,
        }, (result, status) => {
            if (status === google.maps.DirectionsStatus.OK) {
                directionsRenderer.setDirections(result);
            } else {
                console.error(`error fetching directions ${result}`);
            }
        });

    }, [map, directionsRenderer, vehicle, demand]);
    
    return null;
};


const MapView = ({ result }) => {
    const { vehicles, demands, allocations, mapCenter } = result;

    const COLORS = ["#FF5733", "#33FF57", "#3357FF", "#FF33A1", "#A133FF", "#33FFA1"];

    return (
        <div className="h-full w-full relative">
            <Map
                defaultZoom={11}
                center={mapCenter}
                mapId={process.env.NEXT_PUBLIC_MAP_ID}
                gestureHandling={'greedy'}
            >
                {vehicles.map(v => (
                     <AdvancedMarker key={v.id} position={v.position} title={`Vehicle ${v.id}`}>
                        <div className="relative">
                            <span className="text-2xl transform -translate-y-2">🚗</span>
                             <span className={`absolute -top-1 -right-2 text-xs font-bold px-1 rounded-full ${
                                v.status === 'idle' ? 'bg-green-500' : 
                                v.status === 'busy' ? 'bg-red-500' : 'bg-orange-500'
                            }`}>
                                {v.id}
                            </span>
                        </div>
                     </AdvancedMarker>
                ))}

                 {demands.filter(d => d.status === 'pending' || d.status === 'assigned').map(d => (
                    <React.Fragment key={d.id}>
                        <AdvancedMarker position={d.pickup} title={`Pickup ${d.id}`}>
                           <div className="relative">
                                <span className="text-2xl">📦</span>
                                <span className={`absolute -top-1 -right-2 text-xs font-bold px-1 rounded-full ${
                                    d.status === 'pending' ? 'bg-blue-500' : 'bg-yellow-500'
                                }`}>
                                    {d.id}
                                </span>
                           </div>
                        </AdvancedMarker>
                         <AdvancedMarker position={d.drop} title={`Drop ${d.id}`}>
                           <div className="relative">
                             <span className="text-2xl">📍</span>
                              <span className="absolute -top-1 -right-2 text-xs font-bold px-1 rounded-full bg-gray-500">
                                {d.id}
                              </span>
                           </div>
                        </AdvancedMarker>
                    </React.Fragment>
                ))}
                
                {allocations.map((alloc) => {
                    const vehicle = vehicles.find(v => v.id === alloc.vehicleId);
                    const demand = demands.find(d => d.id === alloc.demandId);
                    if (!vehicle || !demand) return null;
                    
                    return <DirectionsRenderer key={alloc.id} allocation={alloc} vehicle={vehicle} demand={demand} />
                })}

            </Map>
        </div>
    );
};

const ResultsDisplay = ({ result }) => {
    const { vehicles, demands, allocations } = result;

    if (!vehicles || vehicles.length === 0) {
        return (
             <div className="bg-background/80 backdrop-blur-sm border-l border-border h-full flex items-center justify-center p-4">
                <div className="text-center">
                    <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary mb-4" />
                    <h3 className="text-lg font-semibold">Simulation Not Started</h3>
                    <p className="text-sm text-muted-foreground">
                        Press "Process Demands" to begin the fleet optimization.
                    </p>
                </div>
            </div>
        )
    }

    const assignedVehicles = vehicles.filter(v => v.status === 'busy').length;
    const idleVehicles = vehicles.filter(v => v.status === 'idle').length;
    const maintenanceVehicles = vehicles.filter(v => v.status === 'maintenance').length;
    const totalVehicles = vehicles.length;
    const utilization = totalVehicles > 0 ? (assignedVehicles / (totalVehicles-maintenanceVehicles)) * 100 : 0;
    
    const assignedDemands = demands.filter(d => d.status === 'assigned').length;
    const unassignedDemands = demands.filter(d => d.status === 'unassigned').length;
    const pendingDemands = demands.filter(d => d.status === 'pending').length;
    const totalDemands = demands.length;
    const assignmentRate = totalDemands > 0 ? (assignedDemands / (pendingDemands + assignedDemands + unassignedDemands)) * 100 : 0;

    const avgDistance = allocations.length > 0 ? allocations.reduce((sum, alloc) => sum + (alloc.route?.vehicleToPickup?.distance || 0), 0) / allocations.length : 0;

    const vehicleStatusData = [
        { name: 'Idle', value: idleVehicles, color: '#22c55e' },
        { name: 'Busy', value: assignedVehicles, color: '#ef4444' },
        { name: 'Maintenance', value: maintenanceVehicles, color: '#f97316' },
    ];

    const demandPriorityData = demands.reduce((acc, d) => {
      const priority = d.priority >= 4 ? 'High' : 'Normal';
      const existing = acc.find(item => item.name === priority);
      if(existing) {
        existing.value += 1;
      } else {
        acc.push({ name: priority, value: 1 });
      }
      return acc;
    }, []);

    const demandZoneData = demands.reduce((acc, d) => {
       const existing = acc.find(item => item.name === d.zone);
       if(existing) {
         existing.value += 1;
       } else {
         acc.push({ name: d.zone, value: 1});
       }
       return acc;
    }, []).sort((a,b) => b.value - a.value);

    return (
        <div className="bg-background/80 backdrop-blur-sm border-l border-border h-full">
            <ScrollArea className="h-full w-full p-4">
                 <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><TrendingUp /> Analytics Dashboard</h2>
                 
                 <div className="grid grid-cols-2 gap-4 mb-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Fleet Utilization</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-3xl font-bold">{utilization.toFixed(1)}%</p>
                            <p className="text-sm text-muted-foreground">{assignedVehicles}/{totalVehicles-maintenanceVehicles} vehicles busy</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Assignment Rate</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-3xl font-bold">{assignmentRate.toFixed(1)}%</p>
                            <p className="text-sm text-muted-foreground">{assignedDemands}/{pendingDemands + assignedDemands + unassignedDemands} demands served</p>
                        </CardContent>
                    </Card>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                    <Card className="h-[250px]">
                        <CardHeader>
                            <CardTitle className="text-sm">Vehicle Status</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <ResponsiveContainer width="100%" height={200}>
                                <PieChart>
                                    <Pie data={vehicleStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                                        {vehicleStatusData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                                    </Pie>
                                    <Tooltip/>
                                    <Legend/>
                                </PieChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                     <Card className="h-[250px]">
                        <CardHeader>
                            <CardTitle className="text-sm">Demand by Zone</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={demandZoneData} layout="vertical">
                                    <XAxis type="number" hide />
                                    <YAxis type="category" dataKey="name" width={60} stroke="#888888" fontSize={12} />
                                    <Bar dataKey="value" fill="#8884d8" background={{ fill: '#eee' }} />
                                    <Tooltip/>
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                     <Card className="h-[250px]">
                        <CardHeader>
                            <CardTitle className="text-sm">Demand by Priority</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={demandPriorityData}>
                                     <XAxis dataKey="name" stroke="#888888" fontSize={12} />
                                     <Bar dataKey="value" fill="#82ca9d" />
                                     <Tooltip/>
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                 </div>
                 
                 <Separator className="my-4"/>

                <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Sparkles /> AI Explanations</h2>

                <Accordion type="single" collapsible className="w-full">
                    {allocations.map(alloc => (
                        <AccordionItem value={alloc.id} key={alloc.id}>
                            <AccordionTrigger>
                                <div className="flex items-center gap-4">
                                     <CheckCircle2 className="text-green-500"/>
                                     <span className="font-semibold">Vehicle {alloc.vehicleId} ➡️ Demand {alloc.demandId}</span>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                               <p className="text-sm text-muted-foreground">{alloc.reasoning}</p>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                    {demands.filter(d=>d.status === 'unassigned').map(d => (
                         <AccordionItem value={d.id} key={d.id}>
                            <AccordionTrigger>
                                <div className="flex items-center gap-4">
                                     <XCircle className="text-red-500"/>
                                     <span className="font-semibold">Demand {d.id} Unassigned</span>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                               <p className="text-sm text-muted-foreground">No suitable and available vehicle could be found for this request at the time of processing.</p>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </ScrollArea>
        </div>
    )
}

const AppContent = () => {
  const initialState: OptimizationResult = {
    vehicles: [],
    demands: [],
    allocations: [],
    logs: ['Simulation not started.'],
    mapCenter: CITIES["Hyderabad"],
    currentTime: new Date('2025-01-09T08:55:00Z').toISOString(),
  };

  const [state, formAction] = useActionState(runOptimization, initialState);
  
  const handleReset = () => {
    // This is a client-side only reset. A full reset requires re-triggering the form action.
    window.location.reload();
  };

  return (
    <main className="h-screen w-screen grid grid-cols-1 md:grid-cols-[350px_1fr] lg:grid-cols-[350px_1fr_450px]">
      <DispatchController formAction={formAction} state={state} onReset={handleReset} />
      <MapView result={state} />
      <ResultsDisplay result={state} />
    </main>
  );
};


export default function Home() {
  const { toast } = useToast();
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'running_app'
  
  const handleScrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };
  
  if (appState === 'landing') {
      return (
        <div className="bg-background text-white">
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
    return <AppContent />;
  }

  return null;
}
