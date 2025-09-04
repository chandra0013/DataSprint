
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
// #### DISPATCH CONTROLLER ###
// ############################
function DispatchController({
  isPending,
  initialVehicles,
  initialDemands,
  initialCity,
}) {
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [demands, setDemands] = useState(initialDemands);
  const [useTraffic, setUseTraffic] = useState(true);
  const [useWeather, setUseWeather] = useState(false);
  const [city, setCity] = useState(initialCity);

  const vehicleInputRef = useRef(null);
  const demandInputRef = useRef(null);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<any[]>>
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          const json = JSON.parse(content);
          if (json.vehicles) {
             setter(json.vehicles.map(v => ({...v, position: { lat: v.lat, lng: v.lon }})));
          } else if (json.demands) {
             setter(json.demands.map(d => ({...d, position: { lat: d.pickup_lat, lng: d.pickup_lon }})));
          }
        } catch (error) {
          console.error("Failed to parse file:", error);
          alert("Error: Invalid JSON file.");
        }
      };
      reader.readAsText(file);
    }
  };


  return (
    <Card className="h-full flex flex-col bg-background/80 backdrop-blur-sm border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Dispatch Controller
        </CardTitle>
        <CardDescription>
          Configure and run the fleet optimization.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow overflow-y-auto">
        <div className="space-y-6">
          <input
            type="hidden"
            name="vehicles"
            value={JSON.stringify(vehicles)}
          />
          <input type="hidden" name="demands" value={JSON.stringify(demands)} />
          <input type="hidden" name="useTraffic" value={String(useTraffic)} />
          <input type="hidden" name="useWeather" value={String(useWeather)} />
          <input type="hidden" name="city" value={city} />

          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Select name="city" value={city} onValueChange={setCity}>
              <SelectTrigger id="city">
                <SelectValue placeholder="Select a city" />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(CITIES).map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4">
            <Label>Data Upload</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => vehicleInputRef.current?.click()}
              >
                <FileUp className="mr-2" /> Upload Vehicles
              </Button>
              <input
                type="file"
                ref={vehicleInputRef}
                className="hidden"
                accept=".json"
                onChange={(e) => handleFileChange(e, setVehicles)}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => demandInputRef.current?.click()}
              >
                <FileUp className="mr-2" /> Upload Demands
              </Button>
              <input
                type="file"
                ref={demandInputRef}
                className="hidden"
                accept=".json"
                onChange={(e) => handleFileChange(e, setDemands)}
              />
            </div>
          </div>


          <div className="space-y-4 pt-4">
              <Label>Simulation Settings</Label>
              <div className="flex items-center justify-between">
                <Label htmlFor="traffic-switch" className="flex items-center gap-2 font-normal">
                  <TrafficCone /> Real-time Traffic
                </Label>
                <Switch id="traffic-switch" name="useTraffic" checked={useTraffic} onCheckedChange={setUseTraffic} />
              </div>
              <div className="flex items-center justify-between">
                 <Label htmlFor="weather-switch" className="flex items-center gap-2 font-normal">
                    <Cloudy /> Weather Forecast
                </Label>
                <Switch id="weather-switch" name="useWeather" checked={useWeather} onCheckedChange={setUseWeather} />
              </div>
          </div>

          <div className="pt-4">
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Zap />
              )}
              {isPending ? "Optimizing..." : "Run Optimization"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}


// ############################
// ######## MAP VIEW ##########
// ############################

const PolylineComponent = ({ route }: { route: RouteInfo }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !route.route) return;
    const polyline = new google.maps.Polyline({
      path: route.route,
      geodesic: true,
      strokeColor: '#6366f1', // Primary color
      strokeOpacity: 0.8,
      strokeWeight: 4,
    });
    polyline.setMap(map);

    return () => {
      polyline.setMap(null);
    };
  }, [map, route]);

  return null;
};


function MapView({
  center,
  vehicles,
  demands,
  routes,
  idleVehicles,
}) {
  const map = useMap();
  
  const allPoints = useMemo(() => {
    const points = [];
    vehicles.forEach(v => points.push(v.position));
    demands.forEach(d => points.push(d.position));
    return points;
  }, [vehicles, demands]);

  useEffect(() => {
    if (map && allPoints.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      allPoints.forEach(pos => bounds.extend(pos));
      map.fitBounds(bounds, 100);
    }
  }, [map, allPoints, center]);
  
  const vehicleIsReallocated = (vehicleId: string) => 
      routes.some(r => r.vehicleId === vehicleId && r.summary.includes('Reallocate'));

  return (
    <div className="h-full w-full rounded-lg overflow-hidden">
      <Map
        defaultCenter={center}
        defaultZoom={11}
        mapId="d2f162a061362572"
        disableDefaultUI={true}
      >
        {vehicles.map((vehicle) => (
          <AdvancedMarker key={vehicle.id} position={vehicle.position}>
             <Pin
                background={vehicleIsReallocated(vehicle.id) ? '#FACC15' : (vehicle.status === 'idle' ? '#4ADE80' : '#A78BFA')}
                borderColor={'#fff'}
                glyphColor={'#fff'}
              >
              <Truck />
            </Pin>
          </AdvancedMarker>
        ))}
        {demands.map((demand) => (
          <AdvancedMarker key={demand.id} position={demand.position}>
            <Pin
                background={'#F87171'} // red-400
                borderColor={'#fff'}
                glyphColor={'#fff'}
            >
              <Package />
            </Pin>
          </AdvancedMarker>
        ))}
         {routes.map((route, i) => (
           <PolylineComponent key={`${route.vehicleId}-${i}`} route={route} />
        ))}
      </Map>
    </div>
  );
}


// ############################
// ###### RESULTS VIEW ########
// ############################

function ResultsDisplay({ result, isPending }) {
    if (isPending) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm rounded-lg border border-border/50 p-6">
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-lg font-semibold">Running Optimization...</p>
                <p className="text-sm text-muted-foreground">The AI is analyzing routes and assignments.</p>
            </div>
        )
    }
    
    const shouldShowResults = result && result.routes && result.routes.length > 0 && result.explanation && !result.explanation.startsWith("No active reallocations");

    if (!shouldShowResults) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center text-center bg-background/80 backdrop-blur-sm rounded-lg border border-border/50 p-6">
                <Bot className="h-12 w-12 text-primary mb-4" />
                <h3 className="text-xl font-bold">Awaiting Optimization</h3>
                <p className="text-muted-foreground mt-2 max-w-sm">
                    {result.explanation 
                      ? result.explanation 
                      : "Upload your fleet and demand data, then click 'Run Optimization' to see the AI-powered recommendations."
                    }
                </p>
            </div>
        );
    }
  
  const { routes, explanation, simulation, idleVehicles } = result;

  return (
    <Card className="h-full flex flex-col bg-background/80 backdrop-blur-sm border-border/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
            <Sparkles className="text-primary"/> AI Recommendations
        </CardTitle>
        <CardDescription>
          Optimization results and AI-generated explanation.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow overflow-y-auto">
        <Accordion type="single" collapsible defaultValue="item-1">
            <AccordionItem value="item-1">
                <AccordionTrigger className="text-lg font-semibold">
                    <Zap className="mr-2" /> Performance Impact
                </AccordionTrigger>
                <AccordionContent className="pt-2">
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <ImpactCard title="Vehicle Utilization" data={simulation.utilization} />
                        <ImpactCard title="Avg. Wait Time" data={simulation.waitTime} />
                        <ImpactCard title="Projected Profit" data={simulation.profit} />
                    </div>
                </AccordionContent>
            </AccordionItem>
          
            <AccordionItem value="item-2">
                <AccordionTrigger className="text-lg font-semibold">
                    <Bot className="mr-2" /> AI Explanation
                </AccordionTrigger>
                <AccordionContent className="prose prose-invert text-muted-foreground pt-2">
                 <p>{explanation}</p>
                </AccordionContent>
            </AccordionItem>
          
            <AccordionItem value="item-3">
                <AccordionTrigger className="text-lg font-semibold">
                    <RouteIcon className="mr-2"/> Reallocation Plan
                </AccordionTrigger>
                <AccordionContent>
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Vehicle</TableHead>
                                <TableHead>Action</TableHead>
                                <TableHead>ETA</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {routes.map(r => (
                                <TableRow key={r.vehicleId}>
                                    <TableCell className="font-medium">{r.vehicleId}</TableCell>
                                    <TableCell>{r.summary}</TableCell>
                                    <TableCell>{r.eta} mins</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-4">
                <AccordionTrigger className="text-lg font-semibold">
                   <Car className="mr-2"/> Idle Vehicles
                </AccordionTrigger>
                <AccordionContent>
                    <p className="text-muted-foreground pt-2">
                        {idleVehicles.length > 0
                            ? `Vehicles not reallocated: ${idleVehicles.map(v => `${v.id} (Zone ${v.assignedZone})`).join(', ')}.`
                            : "All available idle vehicles were reallocated."
                        }
                    </p>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}

const ImpactCard = ({ title, data }) => (
    <div className="bg-muted/50 rounded-lg p-4">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-2xl font-bold text-foreground">{data.value}</p>
        <p className={cn("text-sm font-semibold", data.isPositive ? "text-green-400" : "text-red-400")}>
            {data.change}
        </p>
    </div>
);


// ############################
// ######## MAIN PAGE #########
// ############################

export default function Home() {
  const [result, formAction, isPending] = useActionState(runOptimization, initialState);
  const { toast } = useToast();
  
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'running_app'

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
  
  if (appState === 'running_app') {
    return (
       <main className="h-screen w-screen bg-background relative overflow-hidden">
        <Header onBack={() => setAppState('landing')} />
        <div className="h-full w-full pt-16">
          <form action={formAction} className="h-full w-full grid grid-cols-1 lg:grid-cols-4 gap-4 p-4">
            <div className="col-span-1 lg:col-span-1 h-full">
              <DispatchController
                isPending={isPending}
                initialVehicles={result?.vehicles || []}
                initialDemands={result?.demands || []}
                initialCity={result?.city || 'New York'}
              />
            </div>
            <div className="col-span-1 lg:col-span-3 h-full grid grid-rows-3 gap-4">
              <div className="row-span-2 h-full">
                <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}>
                  <MapView
                    center={result?.mapCenter || CITIES["New York"]}
                    vehicles={result?.vehicles || []}
                    demands={result?.demands || []}
                    routes={result?.routes || []}
                    idleVehicles={result?.idleVehicles || []}
                  />
                </APIProvider>
              </div>
              <div className="row-span-1 h-full">
                <ResultsDisplay result={result} isPending={isPending} />
              </div>
            </div>
          </form>
        </div>
      </main>
    )
  }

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
            <section id="f1-theme" className="py-16 px-12 w-full flex items-center justify-center f1-section">
              <div className="container max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
                <div className="text-white">
                    <h2 className="text-5xl lg:text-6xl font-bold mb-6 flex items-center gap-4">
                        <svg className="w-16 h-16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13.46.591a3.116 3.116 0 00-2.92 0L3.18 4.203a3.115 3.115 0 00-1.63 2.76v7.027a3.116 3.116 0 001.557 2.716l7.472 4.417a3.116 3.116 0 003.042 0l7.472-4.417a3.116 3.116 0 001.557-2.716V6.963a3.115 3.115 0 00-1.63-2.76L13.46.59z" fill="currentColor" fillOpacity=".2"></path><path d="M12.353 7.842a.59.59 0 01.378.113l4.31 2.872a.59.59 0 010 .93l-4.31 2.872a.59.59 0 01-.73-.027l-2.07-2.015a.59.59 0 00-.731.027l-2.07 2.015a.59.59 0 01-.73-.027L4.31 11.73a.59.59 0 010-.93l4.31-2.872a.59.59 0 01.73.027l2.07 2.015a.59.59 0 00.731-.027l2.07-2.015a.59.59 0 01.352-.113zm-3.078 4.63l-.78-2.316h-1.423l.78 2.316h1.423zm-.124-3.1h-1.92l.96-2.943.96 2.943zm3.262 3.1l.78-2.316h1.423l-.78 2.316h-1.423zm.124-3.1h1.92l-.96-2.943-.96 2.943z" fill="currentColor"></path></svg>
                        Why the F1 Theme?
                    </h2>
                    <div className="space-y-6 text-xl text-white/80 max-w-xl">
                      <p>We chose Formula 1 because it's all about <span className="text-primary font-semibold">SPEED</span> and <span className="text-primary font-semibold">OPTIMIZATION</span>—just like what we do for fleet vehicles.</p>
                      <p>In F1, every millisecond matters. In fleet management, every minute of idle time costs money.</p>
                      <p>We treat your delivery trucks, taxis, and service vehicles like F1 race cars—optimizing their routes, speed, and efficiency to win the race against competitors.</p>
                      <p>F1 = <span className="font-bold text-white">Fast</span> + <span className="font-bold text-white">Smart</span>. That's exactly what we make your fleet: Fast deliveries, Smart routing.</p>
                    </div>
                </div>
                <div className="hidden md:flex justify-center items-center">
                   <Image src="https://ik.imagekit.io/ollvf7fhfm/f1_car_render.png?updatedAt=1757022839958" alt="F1 Car" width={600} height={300} data-ai-hint="F1 car side view" />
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

  // Fallback in case state is broken
  return null;
}

    