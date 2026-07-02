import React, { useState, useEffect } from "react";
import { 
  Activity, 
  Layers, 
  Monitor, 
  UserCheck, 
  Clock, 
  Radio, 
  MapPin,
  ClipboardList,
  Home,
  ArrowLeft
} from "lucide-react";

interface HeaderProps {
  isConnected: boolean;
  viewMode: "home" | "receptionist" | "waiting-room";
  setViewMode: (mode: "home" | "receptionist" | "waiting-room") => void;
}

export default function Header({ isConnected, viewMode, setViewMode }: HeaderProps) {
  const [time, setTime] = useState(new Date());

  // Dynamic live clock for hospital administration
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-50 shadow-lg" id="hospital-header">
      <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Hospital Branding */}
        <div 
          onClick={() => setViewMode("home")}
          className="flex items-center gap-3 cursor-pointer group active:scale-[0.98] transition-transform select-none"
          title="Return to Welcome Screen"
          id="header-branding-link"
        >
          <div className="relative">
            <div className="bg-white border-2 border-slate-200/80 p-2.5 rounded-xl shadow-md flex items-center justify-center transition-colors">
              <Activity className="h-6 w-6 text-red-500 animate-pulse" id="brand-logo" />
            </div>
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-slate-900 rounded-full animate-ping"></span>
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-slate-900 rounded-full"></span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-xl tracking-tight text-white group-hover:text-emerald-400 transition-colors">
                NextGen health care
              </h1>
            </div>
            <p className="text-xs text-slate-400 font-medium group-hover:text-slate-350 transition-colors">Anna Nagar, Chennai</p>
          </div>
        </div>

        {/* Real-time Duty Doctor Indicators */}
        <div className="hidden lg:flex items-center gap-4 text-slate-400 text-3xs font-semibold py-1 px-3 bg-slate-800/40 border border-slate-800 rounded-xl">
          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-3">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span>
            <span>Room 1: Dr. Aravind (General)</span>
          </div>
          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-3">
            <span className="w-1.5 h-1.5 bg-sky-400 rounded-full"></span>
            <span>Room 2: Dr. Shalini (Pulmono)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full"></span>
            <span>Room 3: Dr. Karthick (ENT)</span>
          </div>
        </div>

        {/* Controls: Mode Switching */}
        <div className="flex flex-wrap items-center gap-3">
          {viewMode !== "home" && (
            <button
              onClick={() => setViewMode("home")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-slate-800 hover:bg-slate-750 border border-slate-700 transition-all cursor-pointer active:scale-95"
              id="back-to-home-header"
            >
              <ArrowLeft className="h-3 w-3 text-emerald-400" />
              <span>Back to Home</span>
            </button>
          )}

          {/* Live System Time */}
          <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/60 border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono select-none">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
