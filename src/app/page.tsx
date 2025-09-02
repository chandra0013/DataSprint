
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
  ChevronDown,
  Cloudy,
  Loader2,
  Package,
  PlusCircle,
  Route as RouteIcon,
  Sparkles,
  Sun,
  TrafficCone,
  Trash2,
  Truck,
  Wind,
  X,
  Zap,
  ShieldCheck,
  MapIcon,
  Car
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Header } from "@/components/header";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";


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


const MapView = ({ city, vehicles, demands, result, isPending, mapCenter }) => {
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
    disableDefaultUI: false,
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

  return (
    <div className="h-full w-full" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      {isPending && (
          <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
            <Loader2 className="animate-spin h-8 w-8"/>
          </div>
      )}
      <Map {...mapOptions}>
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
                <AnimatedVehicle route={route} color={color} index={idx} />
              </React.Fragment>
            )
        })}

        {/* Show initial markers only if simulation hasn't run */}
        {!hasSimulationRun && (
            <>
              {vehicles.map((v, i) => (
                  <AdvancedMarker
                      key={`v-start-${i}`}
                      position={v.position}
                      title={`Vehicle start: ${v.address}`}
                  >
                      <Truck className="h-8 w-8 p-1 bg-background rounded-full shadow-lg" style={{ color: vehicleColors[i % vehicleColors.length] }} />
                  </AdvancedMarker>
              ))}
              {demands.map((d, i) => (
                  <AdvancedMarker
                      key={`d-start-${i}`}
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
            </>
        )}
        
        {/* Demand markers post-simulation */}
        {hasSimulationRun && result?.demands?.map((d) => (
            <AdvancedMarker
                key={`d-result-${d.id}`}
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

        {/* Idle vehicle markers post-simulation */}
        {hasSimulationRun && result?.idleVehicles?.map((v, i) => (
             <AdvancedMarker
                key={`v-idle-${v.id}`}
                position={v.position}
                title={`Idle Vehicle ${v.id}`}
            >
                <Truck className="h-8 w-8 p-1 bg-background rounded-full shadow-lg text-gray-500 opacity-60" />
            </AdvancedMarker>
        ))}

      </Map>
    </div>
  );
};


// ############################
// #### RESULTS DISPLAY #######
// ############################

const ResultsDisplay = ({ result }) => {
    if (!result || (!result.routes?.length && !result.idleVehicles?.length)) {
        return (
            <Card className="h-full flex items-center justify-center bg-transparent border-none">
                <div className="text-center text-muted-foreground">
                    <Bot size={48} className="mx-auto mb-4"/>
                    <h3 className="text-lg font-semibold">Ready for Dispatch</h3>
                    <p>Your AI-powered dispatch plan will appear here.</p>
                </div>
            </Card>
        )
    }

    return (
        <Card className="h-full bg-transparent border-none">
            <Tabs defaultValue="assignments" className="h-full flex flex-col">
                <TabsList className="shrink-0">
                    <TabsTrigger value="assignments">Assignments ({result.routes.length})</TabsTrigger>
                    <TabsTrigger value="idle">Idle Vehicles ({result.idleVehicles.length})</TabsTrigger>
                    <TabsTrigger value="explanation">AI Explanation</TabsTrigger>
                </TabsList>
                 <TabsContent value="explanation" className="flex-grow overflow-y-auto">
                     <Card className="bg-muted/30">
                         <CardHeader className="pb-2">
                             <CardTitle className="text-base flex items-center gap-2"><Sparkles className="text-accent" size={18}/> AI Explanation</CardTitle>
                         </CardHeader>
                         <CardContent>
                             <p className="text-sm text-muted-foreground whitespace-pre-wrap">{result.explanation}</p>
                         </CardContent>
                     </Card>
                </TabsContent>
                <TabsContent value="assignments" className="flex-grow overflow-y-auto">
                    <Accordion type="single" collapsible className="w-full">
                        {result.routes.map((route, idx) => (
                            <AccordionItem value={route.vehicleId} key={route.vehicleId}>
                                <AccordionTrigger>
                                    <div className="flex items-center gap-4">
                                         <Truck style={{ color: vehicleColors[idx % vehicleColors.length] }}/>
                                         <div className="text-left">
                                            <p className="font-bold">{route.vehicleId}</p>
                                            <p className="text-sm text-muted-foreground">{route.summary}</p>
                                         </div>
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="space-y-4">
                                     <div className="text-xs space-y-2">
                                       <h4 className="font-semibold">Route Details:</h4>
                                        {route.legs.map((leg, legIdx) => (
                                            <div key={legIdx} className="flex items-center gap-2 pl-4 border-l-2 ml-1" style={{borderColor: vehicleColors[idx % vehicleColors.length]}}>
                                                <RouteIcon size={16} className="text-muted-foreground"/>
                                                <div>
                                                   <p>{leg.summary}</p>
                                                   <p className="text-muted-foreground">{leg.duration} ({leg.distance})</p>
                                                </div>
                                            </div>
                                        ))}
                                     </div>
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </TabsContent>
                <TabsContent value="idle" className="flex-grow overflow-y-auto">
                     <ul className="space-y-2">
                        {result.idleVehicles.map(vehicle => (
                            <li key={vehicle.id} className="flex items-center gap-2 p-2 bg-muted/30 rounded-md">
                                <Truck className="text-muted-foreground opacity-50"/>
                                <span className="text-muted-foreground">{vehicle.id} is idle at {vehicle.address}</span>
                            </li>
                        ))}
                     </ul>
                </TabsContent>
            </Tabs>
        </Card>
    )
}

// ############################
// ### AUTOCOMPLETE INPUT #####
// ############################

const AddressAutocompleteInput = ({ onPlaceSelect, placeholder, className, country }) => {
    const places = useMapsLibrary('places');
    const inputRef = useRef(null);
    const [autocomplete, setAutocomplete] = useState(null);
    const map = useMap();

    useEffect(() => {
        if (places && map && inputRef.current && !autocomplete) {
            const newAutocomplete = new places.Autocomplete(inputRef.current, {
                fields: ["geometry.location", "formatted_address"],
                componentRestrictions: country ? { country } : undefined,
            });
            setAutocomplete(newAutocomplete);
        }
    }, [places, autocomplete, map, country]);

    useEffect(() => {
        if (autocomplete) {
            const listener = autocomplete.addListener('place_changed', () => {
                const place = autocomplete.getPlace();
                if (place.geometry) {
                    onPlaceSelect(place);
                    if (inputRef.current) {
                        inputRef.current.value = "";
                    }
                }
            });
            return () => {
                listener.remove();
            };
        }
    }, [autocomplete, onPlaceSelect]);

    return (
        <Input
            ref={inputRef}
            placeholder={placeholder}
            className={className}
        />
    );
};


// ############################
// ######## FORM ##############
// ############################

const FleetForm = ({ isPending, city, setCity, vehicles, setVehicles, demands, setDemands }) => {
    const [newDemandParcels, setNewDemandParcels] = useState(1);
    const [useTraffic, setUseTraffic] = useState(true);
    const [useWeather, setUseWeather] = useState(false);


    const handleAddVehicle = (place) => {
        const position = place.geometry.location.toJSON();
        const address = place.formatted_address;
        setVehicles(v => [...v, { address, position }]);
    };
    
    const handleAddDemand = (place) => {
        const position = place.geometry.location.toJSON();
        const address = place.formatted_address;
        setDemands(d => [...d, { address, parcels: newDemandParcels, position }]);
        setNewDemandParcels(1);
    };

    const handleCitySelect = (place) => {
        const newCity = place.formatted_address;
        const newCenter = place.geometry.location.toJSON();
        setCity({ name: newCity, center: newCenter });
    }

    return (
        <Card className="h-full flex flex-col bg-background/30 border-border/20 shadow-xl">
            <CardHeader>
                <CardTitle>Dispatch Controller</CardTitle>
                <CardDescription>Input your fleet and demand data to generate an optimized plan.</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow overflow-y-auto pr-2 space-y-6">
                <input type="hidden" name="city" value={city.name} />
                <input type="hidden" name="vehicles" value={JSON.stringify(vehicles)} />
                <input type="hidden" name="demands" value={JSON.stringify(demands)} />
                <input type="hidden" name="useTraffic" value={useTraffic} />
                <input type="hidden" name="useWeather" value={useWeather} />
                
                <div className="space-y-2">
                    <Label htmlFor="city">Map Region</Label>
                    <AddressAutocompleteInput
                         onPlaceSelect={handleCitySelect}
                         placeholder="Enter a city in India"
                         className="text-sm"
                         country="in"
                     />
                </div>

                {/* SIMULATION OPTIONS */}
                <div className="space-y-4">
                    <Label>Simulation Options</Label>
                    <div className="flex items-center justify-between p-3 border rounded-md">
                        <div className="flex items-center gap-2">
                           <TrafficCone size={16} />
                           <Label htmlFor="traffic-switch">Live Traffic</Label>
                        </div>
                        <Switch id="traffic-switch" checked={useTraffic} onCheckedChange={setUseTraffic} />
                    </div>
                     <div className="flex items-center justify-between p-3 border rounded-md">
                        <div className="flex items-center gap-2">
                           <Cloudy size={16} />
                           <Label htmlFor="weather-switch">Weather Effects</Label>
                        </div>
                        <Switch id="weather-switch" checked={useWeather} onCheckedChange={setUseWeather} />
                    </div>
                </div>
                
                {/* VEHICLES */}
                <div className="space-y-2">
                    <Label>Vehicles ({vehicles.length})</Label>
                    <div className="p-2 border rounded-md max-h-32 overflow-y-auto space-y-1">
                        {vehicles.map((v, i) => (
                           <div key={i} className="flex items-center justify-between text-sm bg-muted/20 p-1.5 rounded">
                               <div className="flex items-center gap-2 overflow-hidden">
                                <Truck size={16}/>
                                <span className="truncate">{v.address}</span>
                               </div>
                               <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" onClick={() => setVehicles(current => current.filter((_, idx) => idx !== i))}>
                                   <X size={14}/>
                               </Button>
                           </div>
                        ))}
                        {vehicles.length === 0 && <p className="text-xs text-muted-foreground text-center p-2">Add a vehicle to begin.</p>}
                    </div>
                    <AddressAutocompleteInput
                         onPlaceSelect={handleAddVehicle}
                         placeholder="Enter vehicle start address"
                         className="text-sm"
                         country="in"
                     />
                </div>

                {/* DEMANDS */}
                <div className="space-y-2">
                    <Label>Demand Points ({demands.length})</Label>
                     <div className="p-2 border rounded-md max-h-32 overflow-y-auto space-y-1">
                        {demands.map((d, i) => (
                           <div key={i} className="flex items-center justify-between text-sm bg-muted/20 p-1.5 rounded">
                               <div className="flex items-center gap-2 overflow-hidden">
                                <Package size={16}/>
                                <span className="truncate flex-1">{d.address}</span>
                                <span className="font-bold bg-primary/20 text-primary px-1.5 py-0.5 rounded-full text-xs shrink-0">{d.parcels}</span>
                               </div>
                               <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" onClick={() => setDemands(current => current.filter((_, idx) => idx !== i))}>
                                   <X size={14}/>
                               </Button>
                           </div>
                        ))}
                        {demands.length === 0 && <p className="text-xs text-muted-foreground text-center p-2">Add a demand point.</p>}
                    </div>
                    <div className="flex gap-2">
                       <AddressAutocompleteInput
                           onPlaceSelect={handleAddDemand}
                           placeholder="Enter delivery address"
                           className="text-sm flex-grow"
                           country="in"
                       />
                        <Input type="number" value={newDemandParcels} onChange={e => setNewDemandParcels(Number(e.target.value))} min={1} className="w-20 text-sm"/>
                    </div>
                </div>


            </CardContent>
            <div className="p-6 pt-0 shrink-0">
                <Button type="submit" size="lg" className="w-full" disabled={isPending || vehicles.length === 0 || demands.length === 0}>
                    {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Optimizing...</> : <>Generate Dispatch Plan</>}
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

  // Form state needs to be managed here to be passed to both FleetForm and MapView
  const [city, setCity] = useState({ name: 'Chennai', center: CITIES['Chennai']});
  const [vehicles, setVehicles] = useState([]);
  const [demands, setDemands] = useState([]);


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
                backgroundImage: `url('https://ik.imagekit.io/ollvf7fhfm/Untitled%20design_Nero_AI_Image_Upscaler_Photo.png?updatedAt=1756848051007')`,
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
      <main className="flex-grow flex pt-16 h-full w-full overflow-hidden">
        <div className="w-full md:w-1/3 xl:w-1/4 p-4 h-full overflow-y-auto">
          <form action={formAction} className="h-full">
            <FleetForm 
              isPending={isPending}
              city={city}
              setCity={setCity}
              vehicles={vehicles}
              setVehicles={setVehicles}
              demands={demands}
              setDemands={setDemands}
            />
          </form>
        </div>
        <div className="w-full md:w-2/3 xl:w-3/4 h-full flex flex-col">
            <div className="flex-grow h-1/2 relative">
                <MapView 
                  city={city.name}
                  mapCenter={city.center}
                  vehicles={vehicles}
                  demands={demands}
                  result={result} 
                  isPending={isPending} 
                />
            </div>
            <div className="h-1/2 p-4 overflow-y-auto">
                <ResultsDisplay result={result} />
            </div>
        </div>
      </main>
    </div>
  );
}
