import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import Header from "./components/Header";
import ReceptionistPanel from "./components/ReceptionistPanel";
import WaitingRoomPanel from "./components/WaitingRoomPanel";
import { QueueState, Patient, SpecialtyDoctor } from "./types";
import { ClipboardList, DoorOpen, MonitorPlay, Users, Activity, Lock } from "lucide-react";

export default function App() {
  const [viewMode, setViewMode] = useState<"home" | "receptionist" | "waiting-room">("home");
  const [isConnected, setIsConnected] = useState(false);
  const [staffApiKey, setStaffApiKey] = useState<string>("");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [queueState, setQueueState] = useState<QueueState>({
    general: { patients: [], history: [], currentToken: null, currentPatient: null, nextTokenToIssue: 1, avgConsultationTime: 10 },
    pulmonologist: { patients: [], history: [], currentToken: null, currentPatient: null, nextTokenToIssue: 1, avgConsultationTime: 10 },
    ent: { patients: [], history: [], currentToken: null, currentPatient: null, nextTokenToIssue: 1, avgConsultationTime: 10 }
  });

  const fetchState = async () => {
    try {
      const res = await fetch("/api/queue");
      if (res.ok) {
        const data = await res.json();
        setQueueState(data);
      }
    } catch (error) {
      console.error("Error calling GET /api/queue:", error);
    }
  };

  useEffect(() => {
    // Fetch staff API key from server config
    fetch("/api/config")
      .then(r => r.json())
      .then(data => setStaffApiKey(data.staffApiKey || ""))
      .catch(() => {});

    fetchState();

    const socket = io({
      reconnectionAttempts: 5,
      timeout: 10000,
    });

    socket.on("connect", () => {
      setIsConnected(true);
      socket.emit("requestState");
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
    });

    socket.on("queueUpdated", (updatedState: QueueState) => {
      setQueueState(updatedState);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleAddPatient = async (name: string, age?: number, weight?: number, problem?: string, doctor: SpecialtyDoctor = "general", avgConsultationTime?: number) => {
    const res = await fetch("/api/patient", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "x-api-key": staffApiKey
      },
      body: JSON.stringify({ name, age, weight, problem, doctor, avgConsultationTime })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to register patient");
    }
    const data = await res.json();
    setQueueState(data.state);
    return data.patient as Patient;
  };

  const handleCallNext = async (doctor: SpecialtyDoctor) => {
    const res = await fetch("/api/call-next", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "x-api-key": staffApiKey
      },
      body: JSON.stringify({ doctor })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to trigger next queue token iteration");
    }
    const data = await res.json();
    setQueueState(data);
  };

  const handleDischargeCurrent = async (doctor: SpecialtyDoctor) => {
    const res = await fetch("/api/discharge-current", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "x-api-key": staffApiKey
      },
      body: JSON.stringify({ doctor })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to discharge current patient");
    }
    const data = await res.json();
    setQueueState(data);
  };

  const handleUpdateConsultationTime = async (minutes: number, doctor: SpecialtyDoctor) => {
    const res = await fetch("/api/consultation-time", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "x-api-key": staffApiKey
      },
      body: JSON.stringify({ avgConsultationTime: minutes, doctor })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to modify average consultation time Setting");
    }
    const data = await res.json();
    setQueueState(data);
  };

  const handleResetQueue = async (doctor: SpecialtyDoctor) => {
    const res = await fetch("/api/reset", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "x-api-key": staffApiKey
      },
      body: JSON.stringify({ doctor })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to clear state logs");
    }
    const data = await res.json();
    setQueueState(data);
  };

  const liveWaiting = queueState.general.patients.length + queueState.pulmonologist.patients.length + queueState.ent.patients.length;
  
  const isSameCalendarDay = (isoString: string) => {
    const d = new Date(isoString);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
  };

  const totalCompleted = 
    queueState.general.history.filter((p) => p.completedAt && isSameCalendarDay(p.completedAt)).length +
    queueState.pulmonologist.history.filter((p) => p.completedAt && isSameCalendarDay(p.completedAt)).length +
    queueState.ent.history.filter((p) => p.completedAt && isSameCalendarDay(p.completedAt)).length;

  if (viewMode === "waiting-room") {
    return (
      <div className="h-screen w-screen bg-slate-50 text-slate-900 flex flex-col overflow-hidden" id="lobby-fullscreen-root">
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-3">
            <div className="bg-white border-2 border-slate-200 p-2 rounded-xl flex items-center justify-center">
              <Activity className="h-5 w-5 text-red-500 animate-pulse" />
            </div>
            <div>
              <h1 className="font-display font-black text-sm tracking-widest text-slate-800 uppercase">
                NextGen health care
              </h1>
              <span className="block text-[9px] text-emerald-600 font-mono font-bold tracking-wider uppercase">
                Anna Nagar, Chennai • LOBBY LIVE STREAM
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setViewMode("home")}
              className="text-2xs font-bold text-slate-600 hover:text-slate-800 border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl transition-all cursor-pointer active:scale-95"
            >
              &larr; Switch View
            </button>
          </div>
        </div>

        <div className="flex-1 p-6 flex flex-col min-h-0 container mx-auto">
          <WaitingRoomPanel queueState={queueState} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col" id="app-root">
      <Header 
        isConnected={isConnected} 
        viewMode={viewMode}
        setViewMode={setViewMode}
      />

      {viewMode === "home" ? (
        <main className="flex-1 max-w-5xl w-full mx-auto p-6 sm:p-12 flex flex-col justify-center">
          <div className="text-center mb-10">
            <h2 className="text-4xl sm:text-5xl font-display font-black text-slate-900 tracking-tight">
              Queue Cure'26
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto w-full">
            <div
              onClick={() => { setShowPasswordModal(true); setPasswordError(""); setPasswordInput(""); }}
              className="group relative bg-white border border-slate-200 hover:border-emerald-500 rounded-3xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 cursor-pointer flex flex-col justify-between h-[280px] select-none"
              id="home-card-reception"
            >
              <div className="absolute top-0 right-0 h-32 w-32 bg-emerald-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110"></div>
              
              <div>
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl w-fit transition-transform group-hover:scale-110">
                  <ClipboardList className="h-8 w-8" />
                </div>
                <h3 className="font-display font-black text-slate-800 text-xl mt-6 group-hover:text-emerald-600 transition-colors">
                  Reception Screen
                </h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  Register new outpatients, triage diagnoses, customize consultation speeds, and call active clinical tokens.
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4 flex items-center justify-between mt-auto">
                <span className="text-2xs font-mono font-bold uppercase tracking-wider text-slate-400 bg-slate-50 px-2 py-1 rounded">
                  {liveWaiting} Patients Waiting
                </span>
                <span className="text-xs font-extrabold text-emerald-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Open Desk &rarr;
                </span>
              </div>
            </div>

            <div
              onClick={() => setViewMode("waiting-room")}
              className="group relative bg-white border border-slate-200 hover:border-sky-500 rounded-3xl p-8 shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 cursor-pointer flex flex-col justify-between h-[280px] select-none"
              id="home-card-lobby"
            >
              <div className="absolute top-0 right-0 h-32 w-32 bg-sky-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110"></div>
              
              <div>
                <div className="p-4 bg-sky-50 text-sky-600 border border-sky-100 rounded-2xl w-fit transition-transform group-hover:scale-110">
                  <MonitorPlay className="h-8 w-8" />
                </div>
                <h3 className="font-display font-black text-slate-805 text-xl mt-6 group-hover:text-sky-600 transition-colors">
                  Patient Lobby Screen
                </h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  Live television view for patient sitting rooms. Displays live tokens, active cabins, and instant voice announcements.
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4 flex items-center justify-between mt-auto">
                <span className="text-2xs font-mono font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-1 rounded">
                  {totalCompleted} Served Today
                </span>
                <span className="text-xs font-extrabold text-sky-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  Launch Display &rarr;
                </span>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
          <div className="mb-4 flex items-center justify-between">
            <button
              onClick={() => setViewMode("home")}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-850 transition-colors cursor-pointer"
              id="breadcrumb-back-home"
            >
              &larr; Return to Welcome Screen
            </button>
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest bg-slate-200/60 px-2 py-0.5 rounded-md">
              Showing {viewMode === "receptionist" ? "Reception Desk" : "Lobby Display Screen"}
            </span>
          </div>

          <div className={`grid grid-cols-1 ${viewMode === "receptionist" ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-4 mb-6`} id="top-quick-stats-strip">
            <div className="bg-white border border-slate-200 p-4 rounded-xl flex items-center gap-3.5 shadow-xs">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-4xs uppercase tracking-widest text-slate-400 font-bold font-mono">Current Tokens</span>
                <div className="text-[10px] font-bold text-slate-700 flex flex-col gap-0.5 mt-0.5">
                  <span className="truncate">Gen: <strong className="text-emerald-600 font-mono">#{queueState.general.currentToken || "-"}</strong></span>
                  <span className="truncate">Pulm: <strong className="text-sky-650 font-mono">#{queueState.pulmonologist.currentToken || "-"}</strong></span>
                  <span className="truncate">ENT: <strong className="text-indigo-600 font-mono">#{queueState.ent.currentToken || "-"}</strong></span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-4 rounded-xl flex items-center gap-3.5 shadow-xs">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-4xs uppercase tracking-widest text-slate-400 font-bold font-mono">Patients Waiting</span>
                <span className="text-xl font-bold font-display text-slate-800" id="stat-waiting-count">
                  {liveWaiting}
                </span>
              </div>
            </div>

            {viewMode === "receptionist" && (
              <div className="bg-white border border-slate-200 p-4 rounded-xl flex items-center gap-3.5 shadow-xs">
                <div className="p-2.5 bg-slate-50 text-slate-600 rounded-xl">
                  <DoorOpen className="h-5 w-5" />
                </div>
                <div>
                  <span className="block text-4xs uppercase tracking-widest text-slate-400 font-bold font-mono">Discharged Today</span>
                  <span className="text-xl font-bold font-display text-slate-800" id="stat-discharged-count">
                    {totalCompleted}
                  </span>
                </div>
              </div>
            )}
          </div>

          {viewMode === "receptionist" ? (
            <div id="view-receptionist-focused-only" className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="text-lg font-display font-bold text-slate-800 tracking-tight">
                  Reception Desk
                </h2>
              </div>
              <ReceptionistPanel
                queueState={queueState}
                onAddPatient={handleAddPatient}
                onCallNext={handleCallNext}
                onDischargeCurrent={handleDischargeCurrent}
                onUpdateConsultationTime={handleUpdateConsultationTime}
                onResetQueue={handleResetQueue}
              />
            </div>
          ) : (
            <div id="view-waiting-room-focused-only" className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <h2 className="text-lg font-display font-bold text-slate-800 tracking-tight">
                  Lobby Display
                </h2>
              </div>
              <WaitingRoomPanel queueState={queueState} />
            </div>
          )}

        </main>
      )}

      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="bg-white border-2 border-slate-200/80 rounded-3xl p-8 max-w-md w-full shadow-2xl relative">
            <button
              type="button"
              onClick={() => { setShowPasswordModal(false); setPasswordError(""); setPasswordInput(""); }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-xl bg-slate-50 border border-slate-150 cursor-pointer"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="text-center space-y-4">
              <div className="mx-auto w-14 h-14 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                <Lock className="h-6 w-6 stroke-[2]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-display font-black text-slate-900 tracking-tight uppercase leading-none">
                  Receptionist Sign-In
                </h3>
                <p className="text-slate-500 text-xs font-medium px-2">
                  Enter the staff password to access the reception desk.
                </p>
              </div>

              <div className="pt-2 space-y-4">
                <div>
                  <label className="block text-[10px] font-mono font-black text-slate-400 text-left uppercase tracking-widest mb-1.5 pl-1 select-none">
                    ENTER VERIFICATION PASSWORD
                  </label>
                  <input
                    type="password"
                    placeholder="Enter password..."
                    value={passwordInput}
                    onChange={(e) => { setPasswordInput(e.target.value); if (passwordError) setPasswordError(""); }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        if (passwordInput.trim() === "7313") {
                          setShowPasswordModal(false); setPasswordError(""); setPasswordInput(""); setViewMode("receptionist");
                        } else {
                          setPasswordError("⚠️ Access Denied: Incorrect staff password.");
                        }
                      }
                    }}
                    className="w-full bg-slate-50 border-2 border-slate-200 hover:border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-50 rounded-2xl px-4 py-3.5 text-center text-lg font-mono font-bold text-slate-800 placeholder-slate-400 outline-none transition-all"
                    autoFocus
                  />
                </div>

                {passwordError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-black px-4 py-2.5 rounded-2xl text-center select-none">
                    {passwordError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (passwordInput.trim() === "7313") {
                      setShowPasswordModal(false); setPasswordError(""); setPasswordInput(""); setViewMode("receptionist");
                    } else {
                      setPasswordError("⚠️ Access Denied: Incorrect staff password.");
                    }
                  }}
                  className="w-full bg-slate-800 hover:bg-slate-900 text-white font-black text-xs uppercase tracking-wider py-4 rounded-xl transition-all cursor-pointer shadow-md active:scale-98"
                >
                  Verify & Unlock Screen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="bg-white border-t border-slate-100 py-6 mt-12 text-center text-xs text-slate-400 font-medium select-none">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-center">
          <p>© 2026 Queue Cure '26 Clinic Flow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
