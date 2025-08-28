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
  ChevronRight,
  CloudRain,
  Download,
  FileUp,
  Loader2,
  MapIcon,
  MousePointerClick,
  Plane,
  Plus,
  Rocket,
  Sparkles,
  TrafficCone,
  Trash2,
  Truck,
} from "lucide-react";

import { runOptimization } from "@/app/actions";
import { CITIES, FLEET_MODES, initialDemands, initialRegion, initialVehicles, type OptimizationResult } from "@/lib/data";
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
import { useToast } from "@/hooks/use-toast";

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
    'ride-hailing': <Car />,
    'ecommerce': <Truck />,
    'airlines': <Plane />,
    'government': <Car />,
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full md:w-auto"
      disabled={pending}
    >
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Optimizing...
        </>
      ) : (
        <>
          <Sparkles className="mr-2 h-4 w-4" />
          Start Simulation
        </>
      )}
    </Button>
  );
}

const ManualSetupMap = ({ vehicles, setVehicles, demands, setDemands, city }) => {
  const map = useMap();
  const [adding, setAdding] = useState<'vehicle' | 'demand' | null>(null);

  useEffect(() => {
    if (map) {
      const listener = map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (adding === 'vehicle' && e.latLng) {
          setVehicles(v => [...v, e.latLng!.toJSON()]);
        }
        if (adding === 'demand' && e.latLng) {
          setDemands(d => [...d, e.latLng!.toJSON()]);
        }
        setAdding(null);
      });
      return () => google.maps.event.removeListener(listener);
    }
  }, [map, adding, setVehicles, setDemands]);
  
  return (
    <div className="relative">
       <div className="absolute top-2 left-2 z-10 flex gap-2">
         <Button size="sm" onClick={() => setAdding('vehicle')} variant={adding === 'vehicle' ? 'secondary' : 'default'}>
            <Plus className="mr-2"/> Add Vehicle
         </Button>
         <Button size="sm" onClick={() => setAdding('demand')} variant={adding === 'demand' ? 'secondary' : 'default'}>
            <Plus className="mr-2"/> Add Demand
         </Button>
       </div>
       {adding && <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 bg-primary text-primary-foreground text-sm p-2 rounded-md flex items-center gap-2">
        <MousePointerClick/> Tap on the map to add a {adding} location.
        </div>}
      <Map
        mapId="setup-map"
        className="h-[400px] w-full rounded-md"
        center={CITIES[city]}
        defaultZoom={12}
        gestureHandling={"greedy"}
        disableDefaultUI={true}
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
  const [currentStep, setCurrentStep] = useState(1);
  const [fleetMode, setFleetMode] = useState(FLEET_MODES[1].id);
  const [inputType, setInputType] = useState<'csv' | 'manual'>('manual');
  
  // State for manual input
  const [city, setCity] = useState(Object.keys(CITIES)[0]);
  const [manualVehicles, setManualVehicles] = useState<{lat: number, lng: number}[]>([]);
  const [manualDemands, setManualDemands] = useState<{lat: number, lng: number}[]>([]);


  if(result && !result.error){
    return <FleetOptimizerPage result={result} />
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      {/* Landing */}
      {currentStep === 0 && <div className="text-center py-20">
        <h1 className="text-5xl md:text-7xl font-bold font-headline bg-clip-text text-transparent bg-gradient-to-b from-primary via-primary to-primary/60">
          Fle-w
        </h1>
        <p className="mt-4 text-lg md:text-xl text-muted-foreground">
          Revolutionizing Fleet Operations—Seamless, Smart, Real-Time.
        </p>
        <Button size="lg" className="mt-8" onClick={() => setCurrentStep(1)}>
          Get Started <ChevronRight />
        </Button>
      </div>}

      <form action={formAction} className="space-y-8 max-w-4xl mx-auto">
        {/* Step 1: Fleet Mode */}
        <Card className={cn("transition-all", currentStep >= 1 ? 'opacity-100' : 'opacity-40')}>
          <CardHeader>
            <CardTitle>Step 1: Choose Your Fleet Mode</CardTitle>
            <CardDescription>
              Select the type of fleet you want to optimize. The recommended algorithm will be used.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <input type="hidden" name="fleetMode" value={fleetMode} />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {FLEET_MODES.map((mode) => (
                <Card
                  key={mode.id}
                  className={cn(
                    "p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all",
                    fleetMode === mode.id
                      ? "bg-primary/20 border-primary ring-2 ring-primary"
                      : "hover:bg-muted"
                  )}
                  onClick={() => setFleetMode(mode.id)}
                >
                  <div className="text-primary">{fleetIcons[mode.id]}</div>
                  <h3 className="font-semibold mt-2">{mode.name}</h3>
                  <p className="text-xs text-muted-foreground">{mode.description}</p>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Input Method */}
        <Card className={cn("transition-all", currentStep >= 2 ? 'opacity-100' : 'opacity-40')}>
          <CardHeader>
            <CardTitle>Step 2: Input Your Data</CardTitle>
            <CardDescription>
              Upload a CSV file or set up your fleet manually on the map.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <input type="hidden" name="inputType" value={inputType} />
            <div className="flex gap-4">
                <Button variant={inputType === 'csv' ? 'secondary' : 'outline'} onClick={() => setInputType('csv')} className="w-full"><FileUp className="mr-2"/> Upload Data File</Button>
                <Button variant={inputType === 'manual' ? 'secondary' : 'outline'} onClick={() => setInputType('manual')} className="w-full"><MapIcon className="mr-2"/> Manual Setup</Button>
            </div>

            {inputType === 'csv' ? (
                <div className="space-y-4">
                     <div>
                        <Label htmlFor="vehicles-csv">Vehicle Locations (CSV format)</Label>
                        <Textarea id="vehicles-csv" name="vehicles" defaultValue={initialVehicles} placeholder="Enter one vehicle address per line" className="font-code text-sm" />
                    </div>
                    <div>
                        <Label htmlFor="demands-csv">Demand Locations (CSV format)</Label>
                        <Textarea id="demands-csv" name="demands" defaultValue={initialDemands} placeholder="e.g., 2 parcels to 123 Main St..." className="font-code text-sm" />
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
          </CardContent>
        </Card>
        
        {/* Step 3: Environment */}
        <Card className={cn("transition-all", currentStep >= 3 ? 'opacity-100' : 'opacity-40')}>
          <CardHeader>
            <CardTitle>Step 3: Configure Environment</CardTitle>
            <CardDescription>
              Toggle real-world factors to see their impact on the simulation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <Label htmlFor="demandHotspots" className="flex items-center gap-2 cursor-pointer">
                    <Rocket className="text-red-400" /> Demand Hotspots
                </Label>
                <Switch id="demandHotspots" name="demandHotspots" disabled/>
              </div>
          </CardContent>
        </Card>
        
        {/* Step 4: Submit */}
        <div className="flex justify-end pt-4">
            <SubmitButton />
        </div>
      </form>

      {/* This ensures the initial render step is correct */}
      <script dangerouslySetInnerHTML={{ __html: `(function() {
          const form = document.querySelector('form');
          if(form) {
            const currentStep = ${currentStep};
            if(currentStep === 1) {
              form.children[1].classList.add('opacity-40');
              form.children[2].classList.add('opacity-40');
            }
             if(currentStep === 2) {
              form.children[2].classList.add('opacity-40');
            }
          }
      })()`}} />

    </div>
  );
}
