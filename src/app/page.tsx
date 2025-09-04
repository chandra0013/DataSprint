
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

export default function Home() {
  const { toast } = useToast();
  const [appState, setAppState] = useState('landing'); // 'landing', 'selecting_mode'
  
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
                        onClick={() => setAppState('landing')}
                    />
                    <ModeCard
                        icon={<Car size={32} />}
                        title="Ride Hailing"
                        description="Assign the nearest available drivers to pick up passengers and transport them to their destinations (e.g., Uber, Lyft)."
                        onClick={() => setAppState('landing')}
                    />
                    <ModeCard
                        icon={<ShieldCheck size={32} />}
                        title="Governance"
                        description="Manage and dispatch public sector vehicles for services like waste management, emergency response, or infrastructure maintenance."
                        onClick={() => setAppState('landing')}
                    />
                </div>
                <div className="text-center mt-12">
                   <Button variant="link" onClick={() => setAppState('landing')}>&larr; Back to Home</Button>
                </div>
             </div>
        </div>
      )
  }

  return null;
}
