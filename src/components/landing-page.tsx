"use client";

import { useState, useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import {
  AdvancedMarker,
  Map,
  Pin,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  Car,
  CloudRain,
  FileUp,
  Loader2,
  MapIcon,
  MousePointerClick,
  Package,
  Plane,
  Plus,
  Rocket,
  Truck,
  TrafficCone,
  Server,
  Settings2,
  Database,
} from "lucide-react";

import { runOptimization } from "@/app/actions";
import { CITIES, FLEET_MODES, initialDemands, initialVehicles, type OptimizationResult } from "@/lib/data";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Switch } from "./ui/switch";
import { FleetOptimizerPage } from "./fleet-optimizer-page";
import { cn } from "@/lib/utils";
import { Header } from "./header";
import { useToast } from "@/hooks/use-toast";

const initialState: OptimizationResult = {
  vehicles: [],
  demands: [],
  routes: [],
  idleVehicles: [],
  explanation: "",
  mapCenter: CITIES["San Francisco"],
  config: {
    fleetMode: 'ecommerce',
    rain: false,
    traffic: false,
    demandHotspots: false,
  },
};

const fleetIcons = {
    'ride-hailing': <Car className="w-8 h-8" />,
    'ecommerce': <Truck className="w-8 h-8" />,
    'airlines': <Plane className="w-8 h-8" />,
    'government': <Car className="w-8 h-8" />,
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full mt-6 bg-primary/80 hover:bg-primary text-primary-foreground font-bold text-lg"
      disabled={pending}
    >
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Optimizing...
        </>
      ) : (
        <>
          <Rocket className="mr-2 h-4 w-4" />
          Start Simulation
        </>
      )}
    </Button>
  );
}

const ManualSetupMap = ({ vehicles, setVehicles, demands, setDemands, city }) => {
  const map = useMap();
  const [adding, setAdding] = useState<'vehicle' | 'demand' | null>('vehicle');

  useEffect(() => {
    if (map) {
      const listener = map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const newPosition = e.latLng.toJSON();

        if (adding === 'vehicle') {
          setVehicles(v => [...v, newPosition]);
        }
        if (adding === 'demand') {
          setDemands(d => [...d, newPosition]);
        }
        // Keep adding the same type until switched
        // setAdding(null); 
      });
      return () => google.maps.event.removeListener(listener);
    }
  }, [map, adding, setVehicles, setDemands]);
  
  return (
    <div className="relative">
       <div className="absolute top-2 left-2 z-10 flex gap-2">
         <Button size="sm" onClick={() => setAdding('vehicle')} variant={adding === 'vehicle' ? 'secondary' : 'default'} className="bg-background/70 backdrop-blur-sm">
            <Plus className="mr-2"/> Add Vehicle
         </Button>
         <Button size="sm" onClick={() => setAdding('demand')} variant={adding === 'demand' ? 'secondary' : 'default'} className="bg-background/70 backdrop-blur-sm">
            <Plus className="mr-2"/> Add Demand
         </Button>
       </div>
       {adding && <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 bg-primary/80 text-primary-foreground text-sm p-2 rounded-md flex items-center gap-2 backdrop-blur-sm">
        <MousePointerClick/> Tap on the map to add a {adding} location.
        </div>}
      <Map
        mapId="setup-map"
        className="h-[400px] w-full rounded-md"
        center={CITIES[city]}
        defaultZoom={12}
        gestureHandling={"greedy"}
        disableDefaultUI={true}
        mapTypeId="roadmap"
        styles={[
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
          ]}
      >
        {vehicles.map((v, i) => (
          <AdvancedMarker key={`v-${i}`} position={v}>
            <Truck className="text-primary" size={32} />
          </AdvancedMarker>
        ))}
        {demands.map((d, i) => (
          <AdvancedMarker key={`d-${i}`} position={d}>
             <Pin background={'#922E8B'} glyphColor={'#fff'} borderColor={'#922E8B'}>
                <Package />
              </Pin>
          </AdvancedMarker>
        ))}
      </Map>
    </div>
  );
};

export function LandingPage() {
  const [result, formAction] = useActionState(runOptimization, undefined);
  const [fleetMode, setFleetMode] = useState(FLEET_MODES[1].id);
  const [inputType, setInputType] = useState<'csv' | 'manual'>('manual');
  
  const [city, setCity] = useState(Object.keys(CITIES)[0]);
  const [manualVehicles, setManualVehicles] = useState<{lat: number, lng: number}[]>([]);
  const [manualDemands, setManualDemands] = useState<{lat: number, lng: number}[]>([]);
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


  if(result && !result.error){
    return <FleetOptimizerPage result={result} />
  }

  return (
    <>
      <div className="relative min-h-screen w-full overflow-hidden animated-gradient">
        <Header/>
        <div className="container mx-auto flex h-screen flex-col items-center justify-center text-center">
            <h1 className="text-8xl md:text-9xl font-bold font-headline text-primary-foreground tracking-tighter">
                Fle-w
            </h1>
            <p className="mt-2 text-lg md:text-xl text-primary-foreground/80 font-body">
                They just fly.
            </p>
        </div>
      </div>

      <section id="setup-section" className="py-20 bg-background">
        <div className="max-w-4xl mx-auto px-4">
            <form action={formAction}>
                 <Card className="bg-card/30 backdrop-blur-xl border-border/20 shadow-2xl">
                    <CardHeader>
                        <CardTitle className="text-3xl font-headline text-center">Start Your Simulation</CardTitle>
                        <CardDescription className="text-center">
                            Configure your fleet and environment in three simple steps.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="fleet-mode" className="w-full">
                            <TabsList className="grid w-full grid-cols-3 bg-muted/50">
                                <TabsTrigger value="fleet-mode"><Server className="mr-2"/>Fleet Mode</TabsTrigger>
                                <TabsTrigger value="data-input"><Database className="mr-2"/>Data Input</TabsTrigger>
                                <TabsTrigger value="environment"><Settings2 className="mr-2"/>Environment</TabsTrigger>
                            </TabsList>
                            
                            <TabsContent value="fleet-mode" className="mt-6">
                                <input type="hidden" name="fleetMode" value={fleetMode} />
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {FLEET_MODES.map((mode) => (
                                    <Card
                                    key={mode.id}
                                    className={cn(
                                        "p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300",
                                        "bg-background/50 hover:bg-muted/80",
                                        fleetMode === mode.id
                                        ? "ring-2 ring-primary"
                                        : ""
                                    )}
                                    onClick={() => setFleetMode(mode.id)}
                                    >
                                    <div className="text-accent p-3 bg-accent/10 rounded-full">{fleetIcons[mode.id]}</div>
                                    <h3 className="font-semibold mt-2 text-sm">{mode.name}</h3>
                                    <p className="text-xs text-muted-foreground">{mode.description}</p>
                                    </Card>
                                ))}
                                </div>
                            </TabsContent>

                            <TabsContent value="data-input" className="mt-6">
                                <input type="hidden" name="inputType" value={inputType} />
                                <div className="flex gap-4 mb-6">
                                    <Button type="button" variant={inputType === 'csv' ? 'secondary' : 'outline'} onClick={() => setInputType('csv')} className="w-full"><FileUp className="mr-2"/> Upload CSV</Button>
                                    <Button type="button" variant={inputType === 'manual' ? 'secondary' : 'outline'} onClick={() => setInputType('manual')} className="w-full"><MapIcon className="mr-2"/> Manual Setup</Button>
                                </div>
                                {inputType === 'csv' ? (
                                    <div className="space-y-4">
                                        <div>
                                            <Label htmlFor="vehicles-csv">Vehicle Locations (CSV format)</Label>
                                            <Textarea id="vehicles-csv" name="vehicles" defaultValue={initialVehicles} placeholder="Enter one vehicle address per line" className="font-code text-sm h-24" />
                                        </div>
                                        <div>
                                            <Label htmlFor="demands-csv">Demand Locations (CSV format)</Label>
                                            <Textarea id="demands-csv" name="demands" defaultValue={initialDemands} placeholder="e.g., 2 parcels to 123 Main St..." className="font-code text-sm h-24" />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <input type="hidden" name="vehicles" value={JSON.stringify(manualVehicles)} />
                                        <input type="hidden" name="demands" value={JSON.stringify(manualDemands)} />
                                        <div>
                                            <Label htmlFor="city">Select City</Label>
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
                                        <div>
                                            <Label>Vehicle & Demand Locations</Label>
                                            <ManualSetupMap vehicles={manualVehicles} setVehicles={setManualVehicles} demands={manualDemands} setDemands={setManualDemands} city={city} />
                                        </div>
                                    </div>
                                )}
                            </TabsContent>
                            
                            <TabsContent value="environment" className="mt-6 space-y-4">
                                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                                    <Label htmlFor="rain" className="flex items-center gap-2 cursor-pointer">
                                        <CloudRain className="text-blue-400" /> Rain
                                    </Label>
                                    <Switch id="rain" name="rain"/>
                                </div>
                                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                                    <Label htmlFor="traffic" className="flex items-center gap-2 cursor-pointer">
                                        <TrafficCone className="text-orange-400" /> Heavy Traffic
                                    </Label>
                                    <Switch id="traffic" name="traffic" />
                                </div>
                                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 opacity-50 cursor-not-allowed">
                                    <Label htmlFor="demandHotspots" className="flex items-center gap-2 cursor-not-allowed">
                                        <Rocket className="text-red-400" /> Demand Hotspots
                                    </Label>
                                    <Switch id="demandHotspots" name="demandHotspots" disabled/>
                                </div>
                            </TabsContent>
                        </Tabs>

                        <SubmitButton />
                    </CardContent>
                 </Card>
            </form>
        </div>
      </section>
    </>
  );
}
