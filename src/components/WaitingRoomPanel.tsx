import React, { useState, useEffect } from "react";
import { 
  Search, 
  Clock, 
  Activity, 
  CheckCircle2, 
  Stethoscope, 
  X, 
  Thermometer, 
  HeartPulse
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { QueueState, SpecialtyDoctor, Patient } from "../types";
import { parseClinicalProblem } from "./ReceptionistPanel";

interface WaitingRoomPanelProps {
  queueState: QueueState;
}

const DEPT_INFO: Record<SpecialtyDoctor, { label: string; doctor: string; room: string; themeColor: string; bgAccent: string; borderAccent: string; textAccent: string }> = {
  general: { 
    label: "General Medicine", 
    doctor: "Dr. Aravind (Senior Physician)", 
    room: "Cabin Room 1", 
    themeColor: "from-teal-600 via-emerald-600 to-teal-800",
    bgAccent: "bg-teal-50",
    borderAccent: "border-teal-200",
    textAccent: "text-teal-700"
  },
  pulmonologist: { 
    label: "Pulmonology Department", 
    doctor: "Dr. Shalini (Pulmonologist)", 
    room: "Cabin Room 2", 
    themeColor: "from-sky-600 via-cyan-600 to-sky-800",
    bgAccent: "bg-sky-50",
    borderAccent: "border-sky-200",
    textAccent: "text-sky-700"
  },
  ent: { 
    label: "ENT Diagnostics clinic", 
    doctor: "Dr. Karthick (Otolaryngologist)", 
    room: "Cabin Room 3", 
    themeColor: "from-indigo-600 via-indigo-700 to-indigo-900",
    bgAccent: "bg-indigo-50",
    borderAccent: "border-indigo-200",
    textAccent: "text-indigo-700"
  }
};

const LOBBY_NEWS_TICKER = [
  "🩺 CLINIC POLICY: Kindly complete your Vitals Intake Check with the reception desk before wait duration exceeds 10 minutes.",
  "💊 PHARMACY DISPATCH: NextGen's Pharmacy Counters 1 and 2 are active for instant outpatient prescriptions collection.",
  "😷 MASK MANDATE: For safety in patient reception lobbies, masks are strongly recommended if suffering from chronic respiratory infection symptoms."
];

export default function WaitingRoomPanel({ queueState }: WaitingRoomPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{
    found: boolean;
    docId?: SpecialtyDoctor;
    type?: "serving" | "waiting" | "served" | "none";
    position?: number;
    tokensAhead?: number;
    estimatedWait?: number;
    patientName?: string;
    tokenNumber?: number;
    priority?: "standard" | "urgent" | "emergency";
    bp?: string;
    temp?: string;
    pulse?: string;
  } | null>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [tickerIndex, setTickerIndex] = useState(0);

  const doctors: SpecialtyDoctor[] = ["general", "pulmonologist", "ent"];
  const [activeDoctorIndex, setActiveDoctorIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState(1);

  useEffect(() => {
    const slideTimer = setInterval(() => {
      setSlideDirection(1);
      setActiveDoctorIndex((prev) => (prev + 1) % doctors.length);
    }, 4500);
    return () => clearInterval(slideTimer);
  }, []);

  const handleTouchDoctor = (index: number) => {
    setSlideDirection(index > activeDoctorIndex ? 1 : -1);
    setActiveDoctorIndex(index);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % LOBBY_NEWS_TICKER.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const handleUnifiedSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      setSearchResult(null);
      setShowSearchModal(false);
      return;
    }

    for (const docId of doctors) {
      const track = queueState[docId];

      if (
        track.currentPatient && 
        (track.currentPatient.name.toLowerCase().includes(query) || 
         track.currentPatient.tokenNumber.toString() === query)
      ) {
        const parsed = parseClinicalProblem(track.currentPatient.problem);
        setSearchResult({
          found: true,
          docId,
          type: "serving",
          patientName: track.currentPatient.name,
          tokenNumber: track.currentPatient.tokenNumber,
          priority: parsed.priority,
          bp: parsed.bp,
          temp: parsed.temp,
          pulse: parsed.pulse
        });
        setShowSearchModal(true);
        return;
      }

      const waitingIndex = track.patients.findIndex(
        (p) => p.name.toLowerCase().includes(query) || p.tokenNumber.toString() === query
      );
      if (waitingIndex !== -1) {
        const patient = track.patients[waitingIndex];
        const parsed = parseClinicalProblem(patient.problem);
        setSearchResult({
          found: true,
          docId,
          type: "waiting",
          position: waitingIndex + 1,
          tokensAhead: waitingIndex,
          estimatedWait: waitingIndex * track.avgConsultationTime,
          patientName: patient.name,
          tokenNumber: patient.tokenNumber,
          priority: parsed.priority,
          bp: parsed.bp,
          temp: parsed.temp,
          pulse: parsed.pulse
        });
        setShowSearchModal(true);
        return;
      }

      const servedPatient = track.history.find(
        (p) => p.name.toLowerCase().includes(query) || p.tokenNumber.toString() === query
      );
      if (servedPatient) {
        const parsed = parseClinicalProblem(servedPatient.problem);
        setSearchResult({
          found: true,
          docId,
          type: "served",
          patientName: servedPatient.name,
          tokenNumber: servedPatient.tokenNumber,
          priority: parsed.priority,
          bp: parsed.bp,
          temp: parsed.temp,
          pulse: parsed.pulse
        });
        setShowSearchModal(true);
        return;
      }
    }

    setSearchResult({
      found: false,
      type: "none"
    });
    setShowSearchModal(true);
  };

  const currentDocId = doctors[activeDoctorIndex];
  const info = DEPT_INFO[currentDocId];
  const track = queueState[currentDocId];
  const curPatient = track.currentPatient;
  const parsed = curPatient ? parseClinicalProblem(curPatient.problem) : null;

  let cardBorderPulse = "border-slate-200 bg-white shadow-sm";
  let borderOuterPulse = "border-slate-200";
  let shadowStyle = {};
  if (curPatient) {
    if (parsed?.priority === "emergency") {
      cardBorderPulse = "border-red-300 ring-2 ring-red-100 bg-red-50/55";
      borderOuterPulse = "border-red-200";
      shadowStyle = { boxShadow: "0 4px 20px rgba(220, 38, 38, 0.08)" };
    } else if (parsed?.priority === "urgent") {
      cardBorderPulse = "border-amber-300 ring-1 ring-amber-100 bg-amber-50/55";
      borderOuterPulse = "border-amber-200";
      shadowStyle = { boxShadow: "0 4px 20px rgba(245, 158, 11, 0.08)" };
    } else {
      cardBorderPulse = "border-emerald-300 ring-1 ring-emerald-100 bg-emerald-50/30";
      borderOuterPulse = "border-emerald-200";
      shadowStyle = { boxShadow: "0 4px 20px rgba(16, 185, 129, 0.06)" };
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden w-full select-none justify-between gap-4 font-sans text-slate-800 bg-slate-50" id="waiting-room-root">
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0 relative" id="tv-monitor-layout">
        <AnimatePresence mode="wait" custom={slideDirection}>
          <motion.div
            key={activeDoctorIndex}
            custom={slideDirection}
            initial={{ opacity: 0, x: slideDirection * 150 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDirection * -150 }}
            transition={{ type: "spring", stiffness: 220, damping: 26 }}
            className="col-span-1 lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6 h-full min-h-0"
            style={{ width: "100%" }}
          >
            <div className="lg:col-span-8 flex flex-col h-full min-h-0 justify-between">
              <div 
                className={`flex-1 rounded-3xl p-6 border transition-all duration-500 flex flex-col justify-between relative overflow-hidden h-full min-h-0 ${cardBorderPulse}`}
                style={shadowStyle}
                id={`active-monitor-room-${currentDocId}`}
              >
                <div className={`absolute top-0 left-0 right-0 h-2 bg-gradient-to-r ${info.themeColor}`} />
                
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
                  <div>
                    <span className="block font-display font-black text-sm sm:text-base tracking-widest text-slate-500 uppercase">
                      📌 {info.label.toUpperCase()}
                    </span>
                    <span className="text-xs sm:text-sm text-slate-600 font-mono block mt-1 tracking-wider">
                      {info.room} • {info.doctor}
                    </span>
                  </div>
                  
                  {curPatient ? (
                    <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3.5 py-1.5 rounded-xl text-xs font-black tracking-widest font-mono uppercase animate-pulse">
                      <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shrink-0"></span>
                      <span>IN CONSULTATION</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 px-3 py-1 rounded-xl text-xs font-bold font-mono text-slate-500 tracking-wider uppercase">
                      <span className="w-2 h-2 bg-slate-400 rounded-full"></span>
                      <span>CABIN STANDBY</span>
                    </div>
                  )}
                </div>

                {curPatient ? (
                  <div className="flex-1 flex flex-col justify-center items-center py-6 text-center space-y-4 min-h-0">
                    <div className={`font-display font-black text-8xl sm:text-9xl tracking-tighter text-transparent bg-clip-text bg-gradient-to-r ${info.themeColor} drop-shadow-[0_2px_4px_rgba(0,0,0,0.05)] leading-none select-all filter contrast-125`}>
                      #{curPatient.tokenNumber}
                    </div>

                    <div className="space-y-3 w-full">
                      <h4 className="font-display font-black text-2xl sm:text-3.5xl lg:text-4xl text-slate-800 tracking-tight leading-tight uppercase font-sans py-1 max-w-2xl mx-auto truncate">
                        {curPatient.name}
                      </h4>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col justify-center items-center text-center space-y-4 py-8">
                    <div className="w-16 h-16 bg-slate-100 border-2 border-slate-200 text-slate-400 rounded-full flex items-center justify-center shadow-sm animate-pulse">
                      <Stethoscope className="h-9 w-9 stroke-[1.2]" />
                    </div>
                    <div className="space-y-2">
                      <span className="text-xs text-slate-400 uppercase tracking-[0.3em] font-mono font-black">ALL OUTPATIENTS SERVED</span>
                      <h4 className="text-xl sm:text-2xl font-black text-slate-705 font-sans tracking-tight">CABIN CHANNELS ACTIVE</h4>
                      <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto font-medium leading-relaxed">
                        Cabin room is currently idling. Hold physical ticket slips. Please be seated.
                      </p>
                    </div>
                  </div>
                )}


              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col h-full min-h-0 justify-between">
              <div id="standby-wait-list-card" className="bg-white border border-slate-200 rounded-3xl p-5 flex flex-col h-full min-h-0 shadow-sm">
                
                <div className="pb-3 border-b border-slate-100 mb-3 shrink-0 flex items-center justify-between">
                  <div>
                    <h4 className="font-display font-black text-slate-705 text-xs sm:text-sm uppercase tracking-wide">
                      📋 STANDBY COUNTER WAITLINE
                    </h4>
                    <p className="text-[10px] text-slate-505 font-semibold font-mono uppercase mt-0.5">{info.room} Line</p>
                  </div>
                  <span className="text-[10px] font-mono font-black uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-155 px-2.5 py-1 rounded-lg">
                    {track.patients.length} Waiting
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-3.5 pr-1.5 scrollbar-thin scrollbar-track-slate-50 scrollbar-thumb-slate-200 min-h-0">
                  {track.patients.length > 0 ? (
                    track.patients.map((patient, index) => {
                      const parsed = parseClinicalProblem(patient.problem);
                      
                      let bgClasses = "bg-slate-50 border-slate-200 hover:bg-slate-100/50";
                      let tokenBackground = "bg-slate-200 text-slate-700 font-semibold";
                      
                      if (index === 0) {
                        bgClasses = "bg-amber-50 border-amber-200 hover:bg-amber-100/50 animate-pulse ring-1 ring-amber-100/30";
                        tokenBackground = "bg-amber-500 text-white font-black";
                      }

                      if (parsed.priority === "emergency") {
                        bgClasses = "bg-red-50/55 border-red-200 hover:bg-red-100/40 animate-pulse ring-2 ring-red-100/50";
                        tokenBackground = "bg-red-600 text-white font-black";
                      }

                      return (
                        <div
                          key={patient.id}
                          className={`flex items-center justify-between p-3.5 border rounded-2xl transition-all ${bgClasses}`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span className={`w-11 h-11 flex-shrink-0 flex items-center justify-center font-mono font-black text-xs sm:text-sm rounded-xl ${tokenBackground}`}>
                              #{patient.tokenNumber}
                            </span>
                            <div className="min-w-0">
                              <span className="block font-black text-slate-805 text-sm truncated truncate">
                                {patient.name}
                              </span>
                              <span className="block text-[10px] text-slate-505 font-bold uppercase tracking-wider font-mono mt-0.5">
                                {parsed.priority === "emergency" 
                                  ? "🚨 EMERGENCY CASE" 
                                  : index === 0 
                                    ? "👋 PREPARING NEXT" 
                                    : `${index} token${index === 1 ? "" : "s"} ahead`}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-mono font-black text-slate-600 block">
                              {parsed.priority === "emergency"
                                ? "CRITICAL"
                                : index === 0 
                                  ? "PROCEED" 
                                  : `~${index * track.avgConsultationTime}m wait`}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs py-10 gap-2">
                      <CheckCircle2 className="h-10 w-10 text-emerald-500/80 stroke-[1.2]" />
                      <p className="font-extrabold text-slate-705">WAITLINE IS CLEAR</p>
                      <p className="text-slate-500 text-center max-w-[200px] text-2xs font-medium leading-relaxed">
                        There are currently no outpatients waiting for consultations under {info.room}.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="shrink-0 flex flex-col sm:flex-row items-center justify-between gap-4 py-2 border-t border-slate-205 bg-slate-50 mt-1 select-none" id="slider-and-inquiry-bar">
        
        <div className="flex flex-wrap items-center gap-2" id="doctor-touch-tabs">
          {doctors.map((docId, index) => {
            const info = DEPT_INFO[docId];
            const isActive = index === activeDoctorIndex;
            return (
              <button
                key={docId}
                type="button"
                onClick={() => handleTouchDoctor(index)}
                className={`px-4 py-2.5 rounded-xl text-3xs sm:text-2xs font-black uppercase tracking-wider transition-all duration-300 flex items-center gap-2 border cursor-pointer ${
                  isActive
                    ? "bg-white border-slate-300 text-slate-800 shadow-sm scale-102"
                    : "bg-slate-100/55 border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-350 hover:bg-slate-100"
                }`}
              >
                {isActive && (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
                <span>{info.room} - {info.label.split(" ")[0]} Cabin</span>
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block flex-1 max-w-[100px] bg-slate-200 h-1 rounded-full overflow-hidden mx-4 select-none">
          <div key={activeDoctorIndex} className="bg-emerald-500 h-full animate-progress-bar" />
        </div>

        <form onSubmit={handleUnifiedSearch} className="w-full sm:w-auto flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input 
              type="text"
              placeholder="Inquire Wait (Name or Token)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white text-xs text-slate-805 placeholder-slate-400 border border-slate-250 hover:border-slate-350 focus:border-indigo-500 rounded-xl pl-9 pr-3 py-2 w-full outline-none transition-all font-bold"
            />
          </div>
          <button
            type="submit"
            className="bg-indigo-600 hover:bg-indigo-750 border border-indigo-700 text-white font-black text-2xs uppercase tracking-wider px-4 py-2 rounded-xl transition-all shadow-md cursor-pointer active:scale-95 shrink-0"
          >
            Inquire
          </button>
        </form>
      </div>

      <div className="shrink-0 bg-white border border-slate-200 text-slate-600 rounded-2xl p-3.5 flex items-center justify-between gap-3 overflow-hidden shadow-sm relative" id="ticker-marquee-box">
        <div className="flex items-center gap-2 shrink-0 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl uppercase text-[10px] font-extrabold tracking-wider text-slate-600 font-mono relative z-10 shadow-sm">
          <Activity className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
          <span>HOSPITAL DISPATCH DETS</span>
        </div>

        <div className="flex-grow overflow-hidden h-6 relative flex items-center">
          <div 
            key={tickerIndex}
            className={`absolute inset-0 flex items-center text-xs sm:text-sm font-extrabold font-sans tracking-wide transition-all duration-400 animate-in slide-in-from-bottom-2 fade-in ${
              LOBBY_NEWS_TICKER[tickerIndex].startsWith("🚨")
                ? "text-red-500 animate-pulse"
                : "text-slate-700"
            }`}
          >
            {LOBBY_NEWS_TICKER[tickerIndex]}
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono font-black text-slate-400 shrink-0 uppercase tracking-wider select-none">
          <span>TV BROADCASTING</span>
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
        </div>
      </div>

      <AnimatePresence>
        {showSearchModal && searchResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm" id="inquiry-desktop-modal">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full shadow-xl relative"
            >
              <button 
                onClick={() => {
                  setShowSearchModal(false);
                  setSearchQuery("");
                }}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-xl bg-slate-50 border border-slate-150 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="text-center pt-2 text-slate-800">
                <div className="mx-auto w-12 h-12 bg-indigo-50 border border-indigo-150 text-indigo-600 rounded-full flex items-center justify-center mb-4">
                  <Clock className="h-6 w-6" />
                </div>
                
                <h3 className="text-lg font-black text-slate-800 uppercase tracking-wider">LIVE TICKET WAIT ESTIMATION</h3>
                <p className="text-2xs text-slate-500 font-mono mt-1 tracking-wider">OFFICIAL CLINIC PORTAL DISPATCH</p>
                
                <div className="my-6 border-y border-slate-100 py-5 space-y-4">
                  {searchResult.found ? (
                    <div className="space-y-4">
                      <div>
                        <div className="inline-block bg-indigo-600 text-white font-mono font-black text-sm px-4 py-1.5 rounded-2xl mb-1.5">
                          TICKET #{searchResult.tokenNumber}
                        </div>
                        <h4 className="text-lg font-black text-slate-800 uppercase truncate px-2">{searchResult.patientName}</h4>
                      </div>

                      {searchResult.docId && (
                        <div className="bg-slate-50 border border-slate-150 rounded-2xl p-3 text-center">
                          <span className="block text-4xs uppercase tracking-widest text-slate-505 font-mono font-bold">Assigned Department</span>
                          <span className="text-xs sm:text-sm font-black text-slate-750 mt-1 block">
                            🚪 {DEPT_INFO[searchResult.docId].label} ({DEPT_INFO[searchResult.docId].room})
                          </span>
                        </div>
                      )}

                      {searchResult.type === "serving" && (
                        <div className="bg-emerald-50 text-emerald-700 border border-emerald-150 rounded-2xl p-3.5 space-y-1 text-center animate-pulse">
                          <span className="block text-xs font-black uppercase tracking-wider">🔔 DISPATCH CALL LIVE!</span>
                          <p className="text-2xs font-semibold leading-relaxed">Your ticket is actively being seen inside the clinic room. Please step inside immediately.</p>
                        </div>
                      )}

                      {searchResult.type === "served" && (
                        <div className="bg-slate-50 border border-slate-150 rounded-2xl p-3.5 space-y-1 text-center text-slate-500">
                          <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto" />
                          <span className="block text-xs font-black uppercase tracking-wider">CONSULATION COMPLETE</span>
                          <p className="text-2xs leading-relaxed">Your department session for today has successfully completed and you have been discharged.</p>
                        </div>
                      )}

                      {searchResult.type === "waiting" && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-50 border border-slate-150 p-3 rounded-2xl text-center">
                            <span className="block text-4xs uppercase tracking-widest font-mono font-bold text-slate-500">Queue Position</span>
                            <span className="block text-lg font-mono font-black text-indigo-600 mt-0.5">#{searchResult.position} in line</span>
                          </div>
                          <div className="bg-slate-50 border border-slate-150 p-3 rounded-2xl text-center">
                            <span className="block text-4xs uppercase tracking-widest font-mono font-bold text-slate-500">Estimated Waiting</span>
                            <span className="block text-lg font-mono font-black text-amber-500 mt-0.5">~{searchResult.estimatedWait} mins</span>
                          </div>
                        </div>
                      )}

                      {(searchResult.bp || searchResult.temp) && (
                        <div className="flex items-center justify-center gap-4 text-xs font-mono font-bold text-slate-505 bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                          {searchResult.bp && <span>BP: <strong className="text-slate-805">{searchResult.bp}</strong></span>}
                          {searchResult.temp && <span>Temp: <strong className="text-slate-805">{searchResult.temp}°F</strong></span>}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-2 space-y-2">
                      <div className="text-red-500 text-sm font-black uppercase tracking-wider">🎫 TICKET RECORD NOT FOUND</div>
                      <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                        Could not locate any active outpatient token matching "<strong>{searchQuery}</strong>". Please make sure your ticket number or spelling is correct, or register with the receptionist counter.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    setShowSearchModal(false);
                    setSearchQuery("");
                  }}
                  className="w-full bg-slate-700 hover:bg-slate-805 text-white font-black text-xs uppercase tracking-wider py-3.5 rounded-2xl transition-all cursor-pointer active:scale-95"
                >
                  Dismiss Inquiry Screen
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
