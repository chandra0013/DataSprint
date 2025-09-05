

// @ts-nocheck
"use client";

import React, { useState, useEffect, useMemo, useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
import {
    Bot,
    Car,
    MapIcon as MapIconLucide,
    Package,
    ShieldCheck,
    Sparkles,
    Zap,
    Play,
    Download,
    Send,
    RefreshCw,
    MessageSquare,
    Lightbulb,
    Info
} from "lucide-react";
import { motion } from "framer-motion";
import { Map, AdvancedMarker, APIProvider, Pin, useMap } from '@vis.gl/react-google-maps';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, RadialBarChart, RadialBar } from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';


import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { runOptimization, getAIAssistantResponse } from './actions';
import { CITIES, type OptimizationResult, type Vehicle, type Demand, type Allocation } from '@/lib/data';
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
// #### MAP COMPONENTS      ####
// ############################

function Directions({ vehicle, demand }: { vehicle: Vehicle; demand: Demand }) {
    const map = useMap();
    const [route, setRoute] = useState(null);
    const directionsService = useRef(null);
    const directionsRenderer = useRef(null);

    useEffect(() => {
        if (!map) return;
        if (!directionsService.current) {
            directionsService.current = new window.google.maps.DirectionsService();
        }
        if (!directionsRenderer.current) {
            directionsRenderer.current = new window.google.maps.DirectionsRenderer({
                suppressMarkers: true, // We use our own markers
                polylineOptions: {
                    strokeColor: '#3b82f6',
                    strokeOpacity: 0.8,
                    strokeWeight: 5,
                },
            });
        }
        directionsRenderer.current.setMap(map);

        directionsService.current.route({
            origin: vehicle.position,
            destination: demand.pickup,
            travelMode: window.google.maps.TravelMode.DRIVING
        }, (result, status) => {
            if (status === 'OK') {
                directionsRenderer.current.setDirections(result);
            } else {
                console.error(`Directions request failed due to ${status}`);
            }
        });

        return () => {
            if (directionsRenderer.current) {
                directionsRenderer.current.setMap(null);
            }
        };
    }, [map, vehicle, demand]);

    return null;
}

const Traffic = () => {
  const map = useMap();
  const [trafficLayer, setTrafficLayer] = useState(null);

  useEffect(() => {
    if (!map) return;

    const layer = new window.google.maps.TrafficLayer();
    layer.setMap(map);
    setTrafficLayer(layer);

    return () => {
      if (layer) {
        layer.setMap(null);
      }
    };
  }, [map]);

  return null;
};


// ############################
// #### MAIN APP COMPONENTS ####
// ############################

function MapView({ result, showTraffic, ref }) {
  const { vehicles, demands, allocations, mapCenter } = result;

  return (
    <div ref={ref} className="w-full h-full">
      <Map
          mapId={'fleet-map'}
          style={{ width: '100%', height: '100%' }}
          center={mapCenter}
          defaultZoom={11}
          gestureHandling={'greedy'}
          disableDefaultUI={false}
      >
          {showTraffic && <Traffic />}

          {vehicles.map((v) => (
              <AdvancedMarker key={v.id} position={v.position} title={`Vehicle ${v.id}`}>
                <TooltipProvider>
                    <UITooltip>
                        <TooltipTrigger>
                            <Pin background={v.status === 'idle' ? '#16a34a' : '#dc2626'} glyphColor={'white'} borderColor={'#4b5563'}>
                                <Car />
                            </Pin>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p className="font-bold">Vehicle {v.id}</p>
                            <p>Status: <span className="font-medium">{v.status}</span></p>
                            <p>Fuel: <span className="font-medium">{v.fuelLevel?.toFixed(1)}%</span></p>
                             {v.assigned_demand && (
                                <>
                                <p>Demand: <span className="font-medium">{v.assigned_demand}</span></p>
                                <p>Assigned at: <span className="font-medium">{allocations.find(a => a.vehicle_id === v.id)?.created_at.toLocaleTimeString()}</span></p>
                                </>
                            )}
                        </TooltipContent>
                    </UITooltip>
                </TooltipProvider>
              </AdvancedMarker>
          ))}
          {demands.filter(d => d.status === 'pending').map((d) => (
             <React.Fragment key={d.id}>
                  <AdvancedMarker position={d.pickup} title={`Pickup ${d.id}`}>
                      <Pin background={'#2563eb'} glyphColor={'white'} borderColor={'#4b5563'} />
                  </AdvancedMarker>
                   <AdvancedMarker position={d.drop} title={`Drop ${d.id}`}>
                      <Pin background={'#d97706'} glyphColor={'white'} borderColor={'#4b5563'} />
                  </AdvancedMarker>
             </React.Fragment>
          ))}
           {allocations.map((alloc) => {
              const vehicle = vehicles.find(v => v.id === alloc.vehicle_id);
              const demand = demands.find(d => d.id === alloc.demand_id);
              if (!vehicle || !demand) return null;
              return <Directions key={alloc.id} vehicle={vehicle} demand={demand} />;
          })}
      </Map>
    </div>
  );
}

const COLORS = {
    idle: '#22c55e', // green-500
    busy: '#ef4444', // red-500
    maintenance: '#f59e0b', // amber-500
    priority: ['#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f97316'] // blue, indigo, purple, pink, orange
};

const VehicleStatusPieChart = React.forwardRef(({ result }, ref) => {
    "use client";
    const data = useMemo(() => {
        if (!result.vehicles) return [];
        const idle = result.vehicles.filter(v => v.status === 'idle').length;
        const busy = result.vehicles.filter(v => v.status !== 'idle' && v.status !== 'maintenance').length;
        return [
            { name: 'Idle', value: idle, color: COLORS.idle },
            { name: 'Busy', value: busy, color: COLORS.busy },
        ];
    }, [result.vehicles]);

    return (
        <div ref={ref}>
          <ResponsiveContainer width="100%" height={150}>
              <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                      {data.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
              </PieChart>
          </ResponsiveContainer>
        </div>
    );
});

const PriorityBreakdownPieChart = React.forwardRef(({ result }, ref) => {
    "use client";
    const data = useMemo(() => {
        if (!result.allocations || !result.demands) return [];
        const priorityCounts = result.allocations.reduce((acc, alloc) => {
            const demand = result.demands.find(d => d.id === alloc.demand_id);
            if (demand) {
                acc[demand.priority] = (acc[demand.priority] || 0) + 1;
            }
            return acc;
        }, {});
        return Object.entries(priorityCounts).map(([p, count]) => ({
            name: `Priority ${p}`,
            value: count,
            color: COLORS.priority[parseInt(p, 10) - 1] || '#8884d8'
        }));
    }, [result.allocations, result.demands]);

    if (data.length === 0) return <p className="text-muted-foreground text-center p-4">No assignments yet.</p>;

    return (
        <div ref={ref}>
          <ResponsiveContainer width="100%" height={150}>
              <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                      {data.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip />
              </PieChart>
          </ResponsiveContainer>
        </div>
    );
});

const PerformanceGauge = React.forwardRef(({ name, value }, ref) => {
    "use client";
    const endAngle = 360 * (value / 100);
    return (
        <div className="text-center" ref={ref}>
            <ResponsiveContainer width="100%" height={120}>
                <RadialBarChart
                    cx="50%"
                    cy="50%"
                    innerRadius="60%"
                    outerRadius="80%"
                    barSize={10}
                    data={[{ name, value }]}
                    startAngle={90}
                    endAngle={90 - 360}
                >
                    <RadialBar
                        minAngle={15}
                        background
                        clockWise
                        dataKey='value'
                        fill={COLORS.priority[0]}
                    />
                    <text
                        x="50%"
                        y="50%"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-current text-foreground text-lg font-bold"
                    >
                        {`${value.toFixed(1)}%`}
                    </text>
                </RadialBarChart>
            </ResponsiveContainer>
            <p className="text-sm text-muted-foreground -mt-4">{name}</p>
        </div>
    )
});

const FinancialPerformanceBarChart = React.forwardRef(({ result }, ref) => {
    "use client";
    const data = useMemo(() => {
        return result.vehicles.map(v => ({
            name: v.id,
            earnings: v.earnings || 0
        }));
    }, [result.vehicles]);

    return (
        <div ref={ref}>
          <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} interval={0} />
                  <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₹${value}`} />
                  <Tooltip wrapperClassName="!bg-background !border-border" cursor={{ fill: 'rgba(128, 128, 128, 0.1)' }}/>
                  <Bar dataKey="earnings" fill={COLORS.priority[1]} radius={[4, 4, 0, 0]} />
              </BarChart>
          </ResponsiveContainer>
        </div>
    );
});

const AssignmentTable = React.forwardRef(({ result }, ref) => {
    "use client";
    const assignments = useMemo(() => {
        if (!result.allocations) return [];
        return result.allocations.map(alloc => {
            const vehicle = result.vehicles.find(v => v.id === alloc.vehicle_id);
            const demand = result.demands.find(d => d.id === alloc.demand_id);
            const busyVehicles = result.vehicles.filter(v => v.status !== 'idle' && v.status !== 'maintenance').length;
            const utilization = result.vehicles.length > 0 ? (busyVehicles / result.vehicles.length) * 100 : 0;
            return {
                vehicleId: vehicle?.id || 'N/A',
                demandId: demand?.id || 'N/A',
                priority: demand?.priority || 'N/A',
                utilization: (utilization + Math.random() * 2 - 1).toFixed(1)
            }
        });
    }, [result]);
    
    return (
        <CardContent ref={ref}>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Vehicle</TableHead>
                        <TableHead>Demand</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Utilization (%)</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {assignments.length > 0 ? (
                        assignments.map((a, i) => (
                            <TableRow key={i}>
                                <TableCell>{a.vehicleId}</TableCell>
                                <TableCell>{a.demandId}</TableCell>
                                <TableCell>{a.priority}</TableCell>
                                <TableCell>{a.utilization}%</TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell colSpan={4} className="text-center">No active assignments.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
    )
});


const FleetAssistantPanel = ({ result }) => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [tip, setTip] = useState('Click "Get Tip" for an optimization suggestion.');

    const handleGetTip = async () => {
        setLoading(true);
        const fleetState = JSON.stringify({
            vehicles: result.vehicles,
            demands: result.demands,
            stats: result.stats
        });
        const res = await getAIAssistantResponse(fleetState);
        setTip(res.response);
        setLoading(false);
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const userMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        const fleetState = JSON.stringify({
            vehicles: result.vehicles,
            demands: result.demands,
            stats: result.stats
        });
        const res = await getAIAssistantResponse(fleetState, input);
        const aiMessage = { role: 'assistant', content: res.response };

        setMessages(prev => [...prev, aiMessage]);
        setLoading(false);
    };

    return (
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Bot />
          </Button>
        </SheetTrigger>
        <SheetContent className="w-[400px] sm:w-[540px] flex flex-col">
          <SheetHeader>
            <SheetTitle>AI Fleet Assistant</SheetTitle>
          </SheetHeader>
          <div className="flex-grow flex flex-col gap-4 py-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-sm font-medium">
                        <Lightbulb className="inline-block mr-2" />
                        Quick Tip
                    </CardTitle>
                    <Button variant="ghost" size="icon" onClick={handleGetTip} disabled={loading}>
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">{tip}</p>
                </CardContent>
            </Card>

            <div className="flex-grow rounded-lg border p-4 space-y-4 overflow-y-auto">
              {messages.map((msg, index) => (
                <div key={index} className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                  {msg.role === 'assistant' && <Bot className="h-6 w-6" />}
                  <div className={`flex flex-col gap-1 max-w-[320px] p-4 border rounded-xl ${msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-tr-none' : 'bg-muted rounded-tl-none'}`}>
                      <p className="text-sm font-normal">{msg.content}</p>
                  </div>
                </div>
              ))}
              {loading && <div className="text-center text-muted-foreground">AI is thinking...</div>}
            </div>
            
            <form onSubmit={handleSendMessage} className="flex w-full items-center space-x-2">
                <Input
                    type="text"
                    placeholder="Ask about optimization..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={loading}
                />
                <Button type="submit" size="icon" disabled={loading}>
                    <Send className="h-4 w-4" />
                </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    );
};


const initialState: OptimizationResult = {
  vehicles: [],
  demands: [],
  allocations: [],
  logs: ["Simulation not started."],
  mapCenter: CITIES['Hyderabad'],
  error: undefined,
  currentTime: new Date('2025-01-09T09:00:00.000Z').toISOString(),
  stats: {
    utilization: 0,
    assignmentRate: 0,
    totalEarnings: 0,
    avgWaitTime: 0,
  }
};


function AppContent({ onBack }) {
    const [result, formAction] = useActionState(runOptimization, initialState);
    const { toast } = useToast();
    const [isAutoProcessing, setIsAutoProcessing] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);
    const [showTraffic, setShowTraffic] = useState(false);


    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isAutoProcessing) {
            interval = setInterval(() => {
                // To submit the form programmatically
                 if (formRef.current) {
                    formRef.current.requestSubmit();
                }
            }, 2000); // Process every 2 seconds
        }
        return () => clearInterval(interval);
    }, [isAutoProcessing]);

    // Refs for capturing components as images
    const mapRef = useRef(null);
    const vehicleStatusChartRef = useRef(null);
    const priorityBreakdownChartRef = useRef(null);
    const utilizationGaugeRef = useRef(null);
    const assignmentRateGaugeRef = useRef(null);
    const financialChartRef = useRef(null);
    const assignmentTableRef = useRef(null);

    const handleDownloadReport = async () => {
        toast({ title: 'Generating Report...', description: 'Please wait while we capture the dashboard data.' });

        const doc = new jsPDF();
        let yPos = 20;

        // Title
        doc.setFontSize(22);
        doc.text("Fleet Optimization Report", 105, yPos, { align: 'center' });
        yPos += 10;
        doc.setFontSize(12);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 105, yPos, { align: 'center' });
        yPos += 20;

        // --- Helper to add sections ---
        const addImageSection = async (title, elementRef, y) => {
            if (y + 80 > 280) { // Check if new page is needed
                doc.addPage();
                y = 20;
            }
            doc.setFontSize(16);
            doc.text(title, 15, y);
            y += 10;
            if (elementRef.current) {
                try {
                    const canvas = await html2canvas(elementRef.current, { backgroundColor: '#111827' }); // Dark background for charts
                    const imgData = canvas.toDataURL('image/png');
                    doc.addImage(imgData, 'PNG', 15, y, 180, 80);
                    y += 90;
                } catch(e) {
                    console.error("Error capturing element:", e);
                    doc.text("Error rendering chart.", 15, y);
                    y += 10;
                }
            }
            return y;
        };
        
        // --- Add Sections to PDF ---
        yPos = await addImageSection("Fleet Allocation Map", mapRef, yPos);
        yPos = await addImageSection("Vehicle Status", vehicleStatusChartRef, yPos);
        yPos = await addImageSection("Priority Breakdown", priorityBreakdownChartRef, yPos);
        yPos = await addImageSection("Financial Performance", financialChartRef, yPos);
        yPos = await addImageSection("Assignment Table", assignmentTableRef, yPos);
        
        doc.save(`fleet-report-${new Date().toISOString().split('T')[0]}.pdf`);
        toast({ title: 'Report Downloaded', description: 'Your PDF report has been saved.' });
    };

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
        <div className="flex flex-col h-screen bg-muted/20 text-foreground">
            <Header onBack={onBack} />
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 pt-20">
                {/* --- Left Column: Map --- */}
                <div className="lg:col-span-2 rounded-lg overflow-hidden relative">
                   <MapView result={result} showTraffic={showTraffic} ref={mapRef} />
                   <FleetAssistantPanel result={result} />
                </div>

                {/* --- Right Column: Controls & Stats --- */}
                <div className="lg:col-span-1 flex flex-col gap-4 overflow-y-auto">
                    <Card>
                        <CardHeader>
                            <CardTitle>Simulation Controls</CardTitle>
                            <CardDescription>Configure and advance the simulation.</CardDescription>
                        </CardHeader>
                        <CardContent>
                             <form ref={formRef} action={formAction} className="space-y-6">
                                <div>
                                    <Label htmlFor="city">City</Label>
                                    <Select name="city" defaultValue="Hyderabad" id="city">
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select City" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Object.keys(CITIES).map(city => (
                                                <SelectItem key={city} value={city}>{city}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="flex items-center justify-between rounded-lg border p-3 shadow-sm">
                                    <Label htmlFor="useTraffic" className="flex flex-col gap-1">
                                        <span className="font-semibold">Simulate Traffic</span>
                                        <span className="font-normal text-muted-foreground text-sm">Factor in real-time traffic delays.</span>
                                    </Label>
                                    <Switch id="useTraffic" name="useTraffic" checked={showTraffic} onCheckedChange={setShowTraffic} />
                                </div>

                                <div className="flex items-center justify-between rounded-lg border p-3 shadow-sm">
                                    <Label htmlFor="useWeather" className="flex flex-col gap-1">
                                        <span className="font-semibold">Simulate Weather</span>
                                        <span className="font-normal text-muted-foreground text-sm">Apply weather-based travel delays.</span>
                                    </Label>
                                    <Switch id="useWeather" name="useWeather" defaultChecked />
                                </div>

                                <div className="flex items-center justify-between rounded-lg border p-3 shadow-sm">
                                    <Label htmlFor="autoProcess" className="flex flex-col gap-1">
                                        <span className="font-semibold">Auto-Process</span>
                                        <span className="font-normal text-muted-foreground text-sm">Run simulation automatically.</span>
                                    </Label>
                                    <Switch id="autoProcess" name="autoProcess" checked={isAutoProcessing} onCheckedChange={setIsAutoProcessing} />
                                </div>


                                <input type="hidden" name="currentTime" value={result.currentTime || initialState.currentTime} />

                                <div className="flex gap-2 !mt-8">
                                  <Button type="submit" disabled={useFormStatus().pending || isAutoProcessing} className="w-full" size="lg">
                                      {useFormStatus().pending ? "Processing..." : (
                                          <>
                                              <Play className="mr-2 h-4 w-4" />
                                              Process Demands
                                          </>
                                      )}
                                  </Button>
                                  <Button variant="outline" size="lg" onClick={handleDownloadReport} type="button">
                                      <Download className="mr-2 h-4 w-4" />
                                      Report
                                  </Button>
                                </div>


                                {result?.error && (
                                    <Alert variant="destructive" className="mt-4">
                                        <AlertTitle>Error</AlertTitle>
                                        <AlertDescription>{result.error}</AlertDescription>
                                    </Alert>
                                )}
                            </form>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Vehicle Status</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <VehicleStatusPieChart result={result} ref={vehicleStatusChartRef} />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Priority Breakdown</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <PriorityBreakdownPieChart result={result} ref={priorityBreakdownChartRef} />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Performance Metrics</CardTitle>
                        </CardHeader>
                        <CardContent className="flex justify-around">
                            <PerformanceGauge name="Utilization" value={result.stats?.utilization || 0} ref={utilizationGaugeRef} />
                            <PerformanceGauge name="Assignment Rate" value={result.stats?.assignmentRate || 0} ref={assignmentRateGaugeRef} />
                        </CardContent>
                    </Card>
                     <Card>
                        <CardHeader>
                            <CardTitle>Financial Performance (Earnings)</CardTitle>
                        </CardHeader>
                        <CardContent>
                           <FinancialPerformanceBarChart result={result} ref={financialChartRef} />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Live Assignments</CardTitle>
                        </CardHeader>
                        <AssignmentTable result={result} ref={assignmentTableRef} />
                    </Card>
                </div>
            </main>
        </div>
    );
}

function GovernanceScreen({ onBack }) {
    return (
        <div className="flex flex-col h-screen bg-muted/20 text-foreground">
            <Header onBack={onBack} />
            <main className="flex-1">
                {/* This is the blank screen */}
            </main>
        </div>
    );
}

export default function Home() {
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode', 'app_running', 'governance_mode'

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
                            Login / Sign Up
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
                        onClick={() => setAppState('governance_mode')}
                    />
                </div>
                <div className="text-center mt-12">
                   <Button variant="link" onClick={() => setAppState('landing')}>&larr; Back to Home</Button>
                </div>
             </div>
        </div>
      )
  }
  
  if (appState === 'governance_mode') {
      return <GovernanceScreen onBack={() => setAppState('selecting_mode')} />;
  }

  if (appState === 'app_running') {
      return <AppContent onBack={() => setAppState('selecting_mode')} />;
  }


  return null;
}
