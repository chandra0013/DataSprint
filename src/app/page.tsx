
// @ts-nocheck
"use client";

import React, { useState, useEffect, useMemo, useActionState } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
    Bot,
    Car,
    MapIcon as MapIconLucide,
    Package,
    ShieldCheck,
    Sparkles,
    Zap,
    Wind,
    Thermometer,
    BarChart,
    ChevronRight,
    Play
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Map, AdvancedMarker, Pin, useMap } from "@vis.gl/react-google-maps";

import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { runOptimization } from './actions';
import { CITIES, type OptimizationResult } from '@/lib/data';
import { useToast } from "@/hooks/use-toast";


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
// #### MAIN APP COMPONENTS ####
// ############################

function RoutePolyline({ path, color }) {
    const map = useMap();

    useEffect(() => {
        if (!map || !path || path.length < 2) return;

        const polyline = new google.maps.Polyline({
            path: path,
            geodesic: true,
            strokeColor: color,
            strokeOpacity: 0.8,
            strokeWeight: 4,
        });

        polyline.setMap(map);

        return () => {
            polyline.setMap(null);
        };
    }, [map, path, color]);

    return null;
}

function MapView({ vehicles, demands, allocations, mapCenter }) {
    const defaultCenter = { lat: 17.385044, lng: 78.486671 };
    const center = mapCenter?.lat && mapCenter?.lng ? mapCenter : defaultCenter;

    const getPriorityColor = (priority) => {
        if (priority >= 4) return 'red';
        if (priority >= 3) return 'orange';
        return 'green';
    };

    return (
        <div className="h-full w-full rounded-lg overflow-hidden relative">
             <div className="absolute top-2 left-2 z-10 bg-background/80 p-2 rounded-lg">
                <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-green-500"></div>
                    <span className="text-xs">Idle Vehicle</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                    <div className="w-4 h-4 rounded-full bg-red-500"></div>
                    <span className="text-xs">Assigned Vehicle</span>
                </div>
            </div>
            <Map
                defaultCenter={center}
                defaultZoom={12}
                gestureHandling={'greedy'}
                disableDefaultUI={true}
                mapId={process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID}
                className="h-full w-full"
            >
                {vehicles.map((v) => (
                    <AdvancedMarker key={v.id} position={v.position}>
                        <Pin
                            background={v.status === 'idle' ? 'green' : 'red'}
                            borderColor={'white'}
                            glyphColor={'white'}
                        />
                    </AdvancedMarker>
                ))}
                {demands.filter(d => d.status === 'pending').map((d) => (
                    <AdvancedMarker key={d.id} position={d.pickup}>
                        <Pin
                            background={'blue'}
                            borderColor={'white'}
                            glyphColor={'white'}
                        />
                    </AdvancedMarker>
                ))}
                {allocations.map(alloc => {
                     const vehicle = vehicles.find(v => v.id === alloc.vehicle_id);
                     const demand = demands.find(d => d.id === alloc.demand_id);
                     if (!vehicle || !demand) return null;
                     
                     const path = [vehicle.position, demand.pickup];
                     const color = getPriorityColor(demand.priority);

                     return <RoutePolyline key={alloc.id} path={path} color={color} />;
                })}
            </Map>
        </div>
    );
}

function DispatchController({ formAction, result }) {
    const { pending } = useFormStatus();

    return (
        <form action={formAction} className="space-y-4">
            <h3 className="font-bold text-lg">Simulation Controls</h3>

            <Select name="city" defaultValue="Hyderabad">
                <SelectTrigger>
                    <SelectValue placeholder="Select City" />
                </SelectTrigger>
                <SelectContent>
                    {Object.keys(CITIES).map(city => (
                        <SelectItem key={city} value={city}>{city}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <div className="flex items-center justify-between">
                <Label htmlFor="useTraffic" className="flex flex-col gap-1">
                    <span className="font-semibold">Simulate Traffic</span>
                    <span className="font-normal text-muted-foreground text-sm">Factor in real-time traffic delays.</span>
                </Label>
                <Switch id="useTraffic" name="useTraffic" defaultChecked />
            </div>

            <div className="flex items-center justify-between">
                <Label htmlFor="useWeather" className="flex flex-col gap-1">
                    <span className="font-semibold">Simulate Weather</span>
                     <span className="font-normal text-muted-foreground text-sm">Apply weather-based travel delays.</span>
                </Label>
                <Switch id="useWeather" name="useWeather" defaultChecked />
            </div>
             <input type="hidden" name="currentTime" value={result.currentTime || initialState.currentTime} />

            <Button type="submit" disabled={pending} className="w-full">
                 {pending ? "Processing..." : (
                    <>
                        <Play className="mr-2 h-4 w-4" />
                        Process Demands
                    </>
                 )}
            </Button>

             <AnimatePresence>
              {result?.error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                >
                    <Alert variant="destructive">
                        <AlertTitle>Error</AlertTitle>
                        <AlertDescription>{result.error}</AlertDescription>
                    </Alert>
                </motion.div>
              )}
            </AnimatePresence>
        </form>
    );
}

function ResultsDisplay({ result }) {
    const { vehicles, demands, logs, stats } = result;

    const utilization = useMemo(() => {
        if (!vehicles || vehicles.length === 0) return 0;
        const busyVehicles = vehicles.filter(v => v.status !== 'idle').length;
        return (busyVehicles / vehicles.length) * 100;
    }, [vehicles]);
    
    const assignmentRate = useMemo(() => {
        if (!demands || demands.length === 0) return 0;
        const assignedDemands = demands.filter(d => d.status === 'assigned').length;
        return (assignedDemands / demands.length) * 100;
    }, [demands]);

    return (
        <div className="space-y-4">
             <h3 className="font-bold text-lg">Live Statistics</h3>
             <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium text-muted-foreground">Vehicle Utilization</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{utilization.toFixed(1)}%</div>
                    <Progress value={utilization} className="mt-2" />
                </CardContent>
            </Card>

             <Card>
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-medium text-muted-foreground">Assignment Rate</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{assignmentRate.toFixed(1)}%</div>
                    <Progress value={assignmentRate} className="mt-2" />
                </CardContent>
            </Card>

            <Separator />

            <h3 className="font-bold text-lg mt-4">Simulation Log</h3>
             <Card className="h-64">
                <CardContent className="p-2 h-full">
                     <div className="h-full overflow-y-auto p-2 text-sm font-mono">
                        {logs.length === 0 ? (
                           <p className="text-muted-foreground">Simulation has not started yet.</p>
                        ) : (
                           logs.map((log, i) => <p key={i} className="whitespace-pre-wrap">&gt; {log}</p>)
                        )}
                    </div>
                </CardContent>
             </Card>
        </div>
    );
}


const initialState: OptimizationResult = {
  vehicles: [],
  demands: [],
  allocations: [],
  logs: [],
  mapCenter: CITIES['Hyderabad'],
  error: undefined,
  currentTime: new Date('2025-01-09T09:00:00.000Z').toISOString(),
};


function AppContent({ onBack }) {
    const [result, formAction] = useActionState(runOptimization, initialState);
    const { toast } = useToast();

     useEffect(() => {
        if (result.error) {
            toast({
                variant: "destructive",
                title: "An error occurred",
                description: result.error,
            });
        }
    }, [result.error, toast]);


    return (
        <div className="flex flex-col h-screen bg-background text-foreground">
            <Header onBack={onBack} />
            <main className="flex-1 flex flex-col md:flex-row gap-4 p-4 pt-20">
                <aside className="w-full md:w-1/3 lg:w-1/4 space-y-4">
                     <Card className="p-4">
                        <DispatchController formAction={formAction} result={result}/>
                    </Card>
                </aside>
                <section className="flex-1 flex flex-col gap-4">
                    <div className="flex-1">
                       <MapView 
                          vehicles={result.vehicles}
                          demands={result.demands}
                          allocations={result.allocations}
                          mapCenter={result.mapCenter}
                       />
                    </div>
                     <Card className="p-4">
                        <ResultsDisplay result={result} />
                    </Card>
                </section>
            </main>
        </div>
    );
}


export default function Home() {
  const { toast } = useToast();
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'app_running'
  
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
                            icon={<MapIconLucide size={40} />}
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
                Your browser does a not support the video tag.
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
                        onClick={() => setAppState('app_running')}
                    />
                    <ModeCard
                        icon={<Car size={32} />}
                        title="Ride Hailing"
                        description="Assign the nearest available drivers to pick up passengers and transport them to their destinations (e.g., Uber, Lyft)."
                        onClick={() => setAppState('app_running')}
                    />
                    <ModeCard
                        icon={<ShieldCheck size={32} />}
                        title="Governance"
                        description="Manage and dispatch public sector vehicles for services like waste management, emergency response, or infrastructure maintenance."
                        onClick={() => setAppState('app_running')}
                    />
                </div>
                <div className="text-center mt-12">
                   <Button variant="link" onClick={() => setAppState('landing')}>&larr; Back to Home</Button>
                </div>
             </div>
        </div>
      )
  }

  if (appState === 'app_running') {
      return <AppContent onBack={() => setAppState('selecting_mode')} />;
  }


  return null;
}
