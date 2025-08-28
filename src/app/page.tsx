
// @ts-nocheck
"use client";

import { useState, useActionState, useEffect, useMemo, useRef } from "react";
import { useFormStatus } from "react-dom";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary,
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
  Clock,
  Loader2,
  Package,
  PlusCircle,
  Route as RouteIcon,
  Sparkles,
  Trash2,
  Truck,
  X,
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

// Custom hook to handle geocoding
const useGeocoder = () => {
  const geocodingApi = useMapsLibrary('geocoding');
  const [geocoder, setGeocoder] = useState(null);

  useEffect(() => {
    if (geocodingApi) {
      setGeocoder(new geocodingApi.Geocoder());
    }
  }, [geocodingApi]);

  return geocoder;
};

// ############################
// ##### MAP COMPONENTS #######
// ############################

const Polyline = (props) => {
  const map = useMap();
  const [polyline, setPolyline] = useState(null);

  useEffect(() => {
    if (map && !polyline) {
      const newPolyline = new google.maps.Polyline();
      newPolyline.setOptions(props);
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
      if (polyline) {
        polyline.setMap(null);
      }
    };
  }, [map, polyline]);

  return null;
};

const MapView = ({ result, isPending }) => {
  const mapRef = useRef(null);

  useEffect(() => {
    if (mapRef.current && result?.routes?.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      result.routes.forEach(route => {
        route.route.forEach(point => {
          bounds.extend(new google.maps.LatLng(point.lat, point.lng));
        });
      });
      result.demands.forEach(demand => {
          bounds.extend(new google.maps.LatLng(demand.position.lat, demand.position.lng));
      });
       result.vehicles.forEach(vehicle => {
          bounds.extend(new google.maps.LatLng(vehicle.position.lat, vehicle.position.lng));
      });
      mapRef.current.fitBounds(bounds);
    }
  }, [result]);

  const mapOptions = {
    mapId: "fleet-map",
    center: result?.mapCenter || CITIES["New York"],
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

  return (
    <div className="h-1/2 relative">
      {isPending && (
          <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10">
            <Loader2 className="animate-spin h-8 w-8"/>
          </div>
      )}
      <Map {...mapOptions} ref={mapRef}>
        {result?.routes?.map((route, idx) => (
            <Polyline
                key={`r-${route.vehicleId}`}
                path={route.route}
                strokeColor={vehicleColors[idx % vehicleColors.length]}
                strokeOpacity={0.8}
                strokeWeight={6}
                geodesic={true}
            />
        ))}

        {result?.vehicles?.map((v, i) => {
            const isIdle = result.idleVehicles.some(iv => iv.id === v.id);
            const route = result.routes.find(r => r.vehicleId === v.id);
            const color = route ? vehicleColors[result.routes.indexOf(route) % vehicleColors.length] : "#808080";
            
            return (
                <AdvancedMarker
                    key={`v-start-${v.id}`}
                    position={v.position}
                    title={`Vehicle ${v.id}`}
                >
                    <Truck className="h-8 w-8 p-1 bg-background rounded-full shadow-lg" style={{ color: color, opacity: isIdle ? 0.5 : 1 }} />
                </AdvancedMarker>
            )
        })}

        {result?.demands?.map((d) => (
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
                </TabsList>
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
                                     <Card className="bg-muted/30">
                                         <CardHeader className="pb-2">
                                             <CardTitle className="text-sm flex items-center gap-2"><Sparkles className="text-accent" size={16}/> AI Explanation</CardTitle>
                                         </CardHeader>
                                         <CardContent>
                                             <p className="text-xs text-muted-foreground">{result.explanation}</p>
                                         </CardContent>
                                     </Card>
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
                                <span className="text-muted-foreground">{vehicle.id} is idle</span>
                            </li>
                        ))}
                     </ul>
                </TabsContent>
            </Tabs>
        </Card>
    )
}

// ############################
// ######## FORM ##############
// ############################

const FleetForm = ({ isPending }) => {
    const [city, setCity] = useState(Object.keys(CITIES)[0]);
    const [vehicles, setVehicles] = useState([]);
    const [demands, setDemands] = useState([]);

    const [newVehicleAddress, setNewVehicleAddress] = useState("");
    const [newDemandAddress, setNewDemandAddress] = useState("");
    const [newDemandParcels, setNewDemandParcels] = useState(1);
    const geocoder = useGeocoder();

    const addAddress = async (type) => {
        const address = type === 'vehicle' ? newVehicleAddress : newDemandAddress;
        if (!address || !geocoder) return;

        const request = { address, region: city };
        geocoder.geocode(request, (results, status) => {
            if (status === 'OK' && results[0]) {
                const position = results[0].geometry.location.toJSON();
                if (type === 'vehicle') {
                    setVehicles(v => [...v, position]);
                    setNewVehicleAddress("");
                } else {
                    setDemands(d => [...d, { address, parcels: newDemandParcels, position }]);
                    setNewDemandAddress("");
                    setNewDemandParcels(1);
                }
            } else {
                alert(`Geocode was not successful for the following reason: ${status}`);
            }
        });
    };
    
    return (
        <Card className="h-full flex flex-col bg-background/30 border-border/20 shadow-xl">
            <CardHeader>
                <CardTitle>Dispatch Controller</CardTitle>
                <CardDescription>Input your fleet and demand data to generate an optimized plan.</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow overflow-y-auto pr-2 space-y-6">
                <input type="hidden" name="city" value={city} />
                <input type="hidden" name="vehicles" value={JSON.stringify(vehicles)} />
                <input type="hidden" name="demands" value={JSON.stringify(demands)} />
                
                <div className="space-y-2">
                    <Label htmlFor="city">Map Region</Label>
                    <Select name="city" value={city} onValueChange={setCity}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a city" />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(CITIES).map(cityName => (
                                <SelectItem key={cityName} value={cityName}>{cityName}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                
                {/* VEHICLES */}
                <div className="space-y-2">
                    <Label>Vehicles ({vehicles.length})</Label>
                    <div className="p-2 border rounded-md max-h-32 overflow-y-auto space-y-1">
                        {vehicles.map((v, i) => (
                           <div key={i} className="flex items-center justify-between text-sm bg-muted/20 p-1.5 rounded">
                               <div className="flex items-center gap-2">
                                <Truck size={16}/>
                                <span>{`Location ${i + 1}`}</span>
                               </div>
                               <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setVehicles(current => current.filter((_, idx) => idx !== i))}>
                                   <X size={14}/>
                               </Button>
                           </div>
                        ))}
                        {vehicles.length === 0 && <p className="text-xs text-muted-foreground text-center p-2">Add a vehicle to begin.</p>}
                    </div>
                    <div className="flex gap-2">
                        <Input value={newVehicleAddress} onChange={e => setNewVehicleAddress(e.target.value)} placeholder="Enter vehicle start address" className="text-sm"/>
                        <Button type="button" onClick={() => addAddress('vehicle')} disabled={!newVehicleAddress}><PlusCircle size={16}/></Button>
                    </div>
                </div>

                {/* DEMANDS */}
                <div className="space-y-2">
                    <Label>Demand Points ({demands.length})</Label>
                     <div className="p-2 border rounded-md max-h-32 overflow-y-auto space-y-1">
                        {demands.map((d, i) => (
                           <div key={i} className="flex items-center justify-between text-sm bg-muted/20 p-1.5 rounded">
                               <div className="flex items-center gap-2">
                                <Package size={16}/>
                                <span className="truncate flex-1">{d.address}</span>
                                <span className="font-bold bg-primary/20 text-primary px-1.5 py-0.5 rounded-full text-xs">{d.parcels}</span>
                               </div>
                               <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setDemands(current => current.filter((_, idx) => idx !== i))}>
                                   <X size={14}/>
                               </Button>
                           </div>
                        ))}
                        {demands.length === 0 && <p className="text-xs text-muted-foreground text-center p-2">Add a demand point.</p>}
                    </div>
                    <div className="flex gap-2">
                        <Input value={newDemandAddress} onChange={e => setNewDemandAddress(e.target.value)} placeholder="Enter delivery address" className="text-sm"/>
                        <Input type="number" value={newDemandParcels} onChange={e => setNewDemandParcels(Number(e.target.value))} min={1} className="w-20 text-sm"/>
                        <Button type="button" onClick={() => addAddress('demand')} disabled={!newDemandAddress}><PlusCircle size={16}/></Button>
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


// ############################
// ######## MAIN PAGE #########
// ############################

export default function Home() {
  const [result, formAction] = useActionState(runOptimization, undefined);
  const { pending } = useFormStatus();
  const { toast } = useToast();

  useEffect(() => {
    if (result?.error) {
      toast({
        variant: "destructive",
        title: "Optimization Error",
        description: result.error,
      });
    }
  }, [result?.error, toast]);

  return (
    <div className="h-screen w-screen flex flex-col bg-background">
      <Header />
      <main className="flex-grow flex pt-16">
        <form action={formAction} className="w-full md:w-1/3 xl:w-1/4 p-4 h-full">
           <FleetForm isPending={pending}/>
        </form>
        <div className="w-full md:w-2/3 xl:w-3/4 h-full flex flex-col">
            <MapView result={result} isPending={pending} />
            <div className="h-1/2 p-4 overflow-y-auto">
                <ResultsDisplay result={result} />
            </div>
        </div>
      </main>
    </div>
  );
}
