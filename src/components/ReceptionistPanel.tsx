import React, { useState, useEffect } from "react";
import { 
  UserPlus, 
  Play, 
  Clock, 
  Users, 
  History, 
  Trash2, 
  Volume2, 
  VolumeX, 
  ChevronRight,
  User,
  Activity,
  AlertTriangle,
  RotateCcw,
  DoorOpen,
  Printer,
  Stethoscope,
  X,
  Thermometer,
  ShieldAlert,
  Flame,
  FileCheck
} from "lucide-react";
import { QueueState, Patient, SpecialtyDoctor } from "../types";

interface ReceptionistPanelProps {
  queueState: QueueState;
  onAddPatient: (name: string, age?: number, weight?: number, problem?: string, doctor?: SpecialtyDoctor, avgConsultationTime?: number) => Promise<Patient>;
  onCallNext: (doctor: SpecialtyDoctor) => Promise<void>;
  onDischargeCurrent: (doctor: SpecialtyDoctor) => Promise<void>;
  onUpdateConsultationTime: (time: number, doctor: SpecialtyDoctor) => Promise<void>;
  onResetQueue: (doctor: SpecialtyDoctor) => Promise<void>;
}

const SPECIALTY_DISEASES: Record<SpecialtyDoctor, string[]> = {
  general: [
    "General Checkup / Consultation",
    "Acute Fever & Body Aches",
    "Hypertension Control Run",
    "Diabetes Routine Review",
    "Severe Migraine / Headache",
    "Stomach Pain & Indigestion"
  ],
  pulmonologist: [
    "Acute Asthma Attack",
    "Persistent Wheezing & Cough",
    "COPD Follow-Up Check",
    "Pneumonia Symptoms Assessment",
    "Chronic Bronchitis Flare-Up",
    "Shortness of Breath / Dyspnea"
  ],
  ent: [
    "Ear Infection / Middle Ear Pain",
    "Chronic Sinusitis & Nasal Blockage",
    "Severe Sore Throat & Tonsillitis",
    "Hearing Loss Checkup",
    "Vertigo & Dizziness",
    "Acute Nosebleed (Epistaxis)"
  ]
};

const SPECIALTY_DEETS: Record<SpecialtyDoctor, { label: string; doctor: string; room: string; badgeColor: string; textColor: string; accentColor: string }> = {
  general: { 
    label: "General Medicine", 
    doctor: "Dr. Aravind (Physician)", 
    room: "Room 1", 
    badgeColor: "bg-teal-50 border-teal-200 text-teal-800",
    textColor: "text-teal-700",
    accentColor: "teal"
  },
  pulmonologist: { 
    label: "Pulmonology Cabin", 
    doctor: "Dr. Shalini (Pulmonologist)", 
    room: "Room 2", 
    badgeColor: "bg-sky-50 border-sky-200 text-sky-800",
    textColor: "text-sky-700",
    accentColor: "sky"
  },
  ent: { 
    label: "Ear, Nose & Throat (ENT)", 
    doctor: "Dr. Karthick (ENT Specialist)", 
    room: "Room 3", 
    badgeColor: "bg-indigo-50 border-indigo-200 text-indigo-800",
    textColor: "text-indigo-700",
    accentColor: "indigo"
  }
};

const PRIORITY_LEVELS = [
  { level: "standard", label: "Priority 3: Standard Care", desc: "Routine review / mild symptoms", badge: "bg-emerald-50 text-emerald-800 border-emerald-250", colorAccent: "emerald" },
  { level: "urgent", label: "Priority 2: Urgent Clinic Care", desc: "Acute discomfort / pain", badge: "bg-amber-50 text-amber-800 border-amber-250", colorAccent: "amber" },
  { level: "emergency", label: "Priority 1: Immediate Triage", desc: "Chest pain / breathing issues / toxic shock", badge: "bg-rose-100 text-rose-800 border-rose-300 animate-pulse", colorAccent: "rose" }
] as const;

export function parseClinicalProblem(problemText: string = "") {
  if (problemText && problemText.startsWith("||")) {
    const endIdx = problemText.indexOf("||", 2);
    if (endIdx !== -1) {
      const header = problemText.slice(2, endIdx);
      const remainingComplaint = problemText.slice(endIdx + 2);
      const parts = header.split("|");
      let priority: "standard" | "urgent" | "emergency" = "standard";
      let bp = "";
      let temp = "";
      let pulse = "";
      for (const part of parts) {
        const [k, v] = part.split(":");
        if (k === "PRIORITY" && (v === "standard" || v === "urgent" || v === "emergency")) {
          priority = v;
        } else if (k === "BP") {
          bp = v;
        } else if (k === "TEMP") {
          temp = v;
        } else if (k === "PULSE") {
          pulse = v;
        }
      }
      return { priority, bp, temp, pulse, complaint: remainingComplaint };
    }
  }
  return { priority: "standard" as const, bp: "", temp: "", pulse: "", complaint: problemText };
}

function serializeClinicalProblem(priority: string, bp: string, temp: string, pulse: string, text: string): string {
  return `||PRIORITY:${priority}|BP:${bp}|TEMP:${temp}|PULSE:${pulse}||${text}`;
}


const ALL_LANGUAGES = [
  { id: "english",    label: "English",    lang: "en-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `Attention in the lobby. Ticket number ${token}. Patient ${name}, please proceed immediately to ${dept} in ${room}.` },
  { id: "tamil",      label: "Tamil",      lang: "ta-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `லாபியில் கவனிக்கவும். டிக்கெட் எண் ${token}. நோயாளி ${name}, தயவுசெய்து ${dept}, ${room} க்கு உடனடியாக வருக.` },
  { id: "hindi",      label: "Hindi",      lang: "hi-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `लॉबी में ध्यान दें। टिकट नंबर ${token}। मरीज़ ${name}, कृपया तुरंत ${dept}, ${room} में आएं।` },
  { id: "malayalam",  label: "Malayalam",  lang: "ml-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `ലോബിയിൽ ശ്രദ്ധിക്കുക. ടിക്കറ്റ് നമ്പർ ${token}. രോഗി ${name}, ദയവായി ഉടനടി ${dept}, ${room} ലേക്ക് വരൂ.` },
  { id: "kannada",    label: "Kannada",    lang: "kn-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `ಲಾಬಿಯಲ್ಲಿ ಗಮನಿಸಿ. ಟಿಕೆಟ್ ಸಂಖ್ಯೆ ${token}. ರೋಗಿ ${name}, ದಯವಿಟ್ಟು ತಕ್ಷಣ ${dept}, ${room} ಗೆ ಬನ್ನಿ.` },
  { id: "telugu",     label: "Telugu",     lang: "te-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `లాబీలో దయచేసి శ్రద్ధ వహించండి. టికెట్ నంబర్ ${token}. రోగి ${name}, దయచేసి వెంటనే ${dept}, ${room} కి వెళ్ళండి.` },
  { id: "urdu",       label: "Urdu",       lang: "ur-PK", buildMsg: (token: number, name: string, dept: string, room: string) => `لابی میں توجہ فرمائیں۔ ٹکٹ نمبر ${token}۔ مریض ${name}، براہ کرم فوری طور پر ${dept}، ${room} میں تشریف لائیں۔` },
  { id: "marathi",    label: "Marathi",    lang: "mr-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `लॉबीत लक्ष द्या. तिकीट क्रमांक ${token}. रुग्ण ${name}, कृपया ताबडतोब ${dept}, ${room} मध्ये या.` },
  { id: "punjabi",    label: "Punjabi",    lang: "pa-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `ਲਾਬੀ ਵਿੱਚ ਧਿਆਨ ਦਿਓ। ਟਿਕਟ ਨੰਬਰ ${token}। ਮਰੀਜ਼ ${name}, ਕਿਰਪਾ ਕਰਕੇ ਤੁਰੰਤ ${dept}, ${room} ਵਿੱਚ ਆਓ।` },
  { id: "rajasthani", label: "Rajasthani", lang: "hi-IN", buildMsg: (token: number, name: string, dept: string, room: string) => `लॉबी में ध्यान दीजो। टिकट नंबर ${token}। मरीज ${name}, कृपया अभी ${dept}, ${room} में पधारो।` },
];

export default function ReceptionistPanel({
  queueState,
  onAddPatient,
  onCallNext,
  onDischargeCurrent,
  onUpdateConsultationTime,
  onResetQueue
}: ReceptionistPanelProps) {
  const [activeDoctor, setActiveDoctor] = useState<SpecialtyDoctor>("general");
  
  const [registerDoctor, setRegisterDoctor] = useState<SpecialtyDoctor>("general");

  const [newPatientName, setNewPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientWeight, setPatientWeight] = useState("");
  const [patientProblem, setPatientProblem] = useState("");
  const [customAvgConsultationTime, setCustomAvgConsultationTime] = useState(10);

  const [clinicalPriority, setClinicalPriority] = useState<"standard" | "urgent" | "emergency">("standard");
  const [vitalBP, setVitalBP] = useState("");
  const [vitalTemp, setVitalTemp] = useState("");
  const [vitalPulse, setVitalPulse] = useState("");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [isDischarging, setIsDischarging] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceSpeed, setVoiceSpeed] = useState(0.85);
  const [selectedLangIds, setSelectedLangIds] = useState<string[]>(["english", "tamil", "hindi"]);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [selectedPrintPatient, setSelectedPrintPatient] = useState<Patient | null>(null);

  const handleDiseaseSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value) {
      setPatientProblem(e.target.value);
    }
  };

  useEffect(() => {
    setPatientProblem("");
    if (queueState[registerDoctor]) {
      setCustomAvgConsultationTime(queueState[registerDoctor].avgConsultationTime);
    }
  }, [registerDoctor, queueState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedPrintPatient(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleAddPatientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientName.trim() || isSubmitting) return;

    try {
      setIsSubmitting(true);
      const parsedAge = patientAge.trim() ? Number(patientAge) : undefined;
      const parsedWeight = patientWeight.trim() ? Number(patientWeight) : undefined;
      
      const packedProblem = serializeClinicalProblem(
        clinicalPriority,
        vitalBP.trim(),
        vitalTemp.trim(),
        vitalPulse.trim(),
        patientProblem.trim()
      );

      const registered = await onAddPatient(
        newPatientName.trim(),
        parsedAge,
        parsedWeight,
        packedProblem,
        registerDoctor,
        customAvgConsultationTime
      );
      
      setNewPatientName("");
      setPatientAge("");
      setPatientWeight("");
      setPatientProblem("");
      
      setVitalBP("");
      setVitalTemp("");
      setVitalPulse("");
      setClinicalPriority("standard");

      setActiveDoctor(registerDoctor);

      if (registered) {
        setSelectedPrintPatient(registered);
      }
    } catch (error) {
      console.error("Error onboarding patient:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCallNextClick = async () => {
    if (isCalling) return;
    try {
      setIsCalling(true);
      
      const targetQueue = queueState[activeDoctor];
      const imminentNextPatient = targetQueue.patients[0];
      
      await onCallNext(activeDoctor);

      if (voiceEnabled && imminentNextPatient && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const deets = SPECIALTY_DEETS[activeDoctor];
        const langs = ALL_LANGUAGES.filter(l => selectedLangIds.includes(l.id));
        const speakNext = (index: number) => {
          if (index >= langs.length) return;
          const langConf = langs[index];
          const msg = langConf.buildMsg(
            imminentNextPatient.tokenNumber,
            imminentNextPatient.name,
            deets.label,
            deets.room
          );
          const utterance = new SpeechSynthesisUtterance(msg);
          utterance.lang = langConf.lang;
          utterance.rate = voiceSpeed;
          utterance.pitch = 1.0;
          utterance.onend = () => setTimeout(() => speakNext(index + 1), 700);
          window.speechSynthesis.speak(utterance);
        };
        speakNext(0);
      }
    } catch (error) {
      console.error("Error starting consultation sequence:", error);
    } finally {
      setIsCalling(false);
    }
  };

  const handleDischargeCurrentClick = async () => {
    const targetQueue = queueState[activeDoctor];
    if (isDischarging || !targetQueue.currentPatient) return;
    try {
      setIsDischarging(true);
      await onDischargeCurrent(activeDoctor);
    } catch (error) {
      console.error("Error discharging active patient Case:", error);
    } finally {
      setIsDischarging(false);
    }
  };

  const currentWorkspaceQueue = queueState[activeDoctor];
  const estBacklogMin = currentWorkspaceQueue.patients.length * currentWorkspaceQueue.avgConsultationTime;

  const isSameCalendarDay = (isoString: string) => {
    const d = new Date(isoString);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
  };

  const historyToday = currentWorkspaceQueue.history.filter(
    (p) => p.completedAt && isSameCalendarDay(p.completedAt)
  );
  
  const historyOlder = currentWorkspaceQueue.history.filter(
    (p) => !p.completedAt || !isSameCalendarDay(p.completedAt)
  );

  return (
    <div className="space-y-6" id="hosp-admin-panel">
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <div className="lg:col-span-12 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm relative overflow-hidden" id="hospital-onboarding-section">
          <div className="absolute top-0 right-0 h-24 w-24 bg-teal-500/5 rounded-bl-full pointer-events-none -mr-4 -mt-4"></div>
          
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-teal-500 text-white rounded-xl shadow-xs">
              <UserPlus className="h-6 w-6 text-white" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-slate-800 text-lg">Patient Onboarding & Ticket Issue</h3>
            </div>
          </div>

          <form onSubmit={handleAddPatientSubmit} className="space-y-5">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-doctor" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Assigned Treatment Cabinet
                </label>
                <select
                  id="reg-doctor"
                  value={registerDoctor}
                  onChange={(e) => setRegisterDoctor(e.target.value as SpecialtyDoctor)}
                  className="w-full bg-slate-50 border border-slate-200 hover:bg-slate-100/50 focus:bg-white focus:border-teal-500 rounded-xl px-4 py-3.5 text-xs text-slate-800 font-bold transition-all outline-none"
                >
                  <option value="general">🏥 General Medicine (Cabin 1 - Dr. Aravind)</option>
                  <option value="pulmonologist">🫁 Pulmonology Ward (Cabin 2 - Dr. Shalini)</option>
                  <option value="ent">👂 Ear, Nose & Throat (Cabin 3 - Dr. Karthick)</option>
                </select>
              </div>

              <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 flex flex-col justify-center animate-fade-in relative overflow-hidden" id="avg-consultation-intensity">
                <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-sky-150/15 to-transparent pointer-events-none"></div>
                
                <div className="flex items-center mb-1.5 relative z-10 w-full">
                  <label htmlFor="custom-avg-time" className="block text-[10px] font-extrabold uppercase tracking-wider text-sky-850 font-mono">
                    ⏱️ Average Consultation Duration (Mins)
                  </label>
                </div>

                <div className="flex items-center gap-3 relative z-10">
                  <input
                    id="custom-avg-time"
                    type="number"
                    min="1"
                    max="180"
                    value={customAvgConsultationTime}
                    onChange={(e) => setCustomAvgConsultationTime(Math.max(1, Number(e.target.value)))}
                    className="w-24 bg-white border-2 border-sky-300 hover:border-sky-450 focus:border-sky-500 focus:ring-4 focus:ring-sky-100 rounded-2xl px-4 py-2 text-center text-xl font-mono font-black text-sky-900 outline-none transition-all shadow-sm cursor-text"
                    required
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 leading-tight">
                      Adjust average care speed to <span className="text-sky-600 font-mono font-black text-sm">{customAvgConsultationTime} min</span>/patient.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6">
                <label htmlFor="pat-name" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Patient Full Name
                </label>
                <input
                  id="pat-name"
                  type="text"
                  placeholder="e.g. Michael Henderson"
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 rounded-xl px-4 py-2.5 text-xs text-slate-800 font-bold placeholder-slate-400 transition-all outline-none"
                  required
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="pat-age" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Age (Years)
                </label>
                <input
                  id="pat-age"
                  type="number"
                  min="0"
                  max="125"
                  placeholder="e.g. 42"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-xs text-slate-800 font-bold placeholder-slate-400 transition-all outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="pat-weight" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Weight (kg)
                </label>
                <input
                  id="pat-weight"
                  type="number"
                  min="1"
                  max="350"
                  placeholder="e.g. 78"
                  value={patientWeight}
                  onChange={(e) => setPatientWeight(e.target.value)}
                  className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-xs text-slate-800 font-bold placeholder-slate-400 transition-all outline-none"
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4">
              <span className="block text-4xs uppercase tracking-wider font-extrabold text-slate-400 mb-3 font-mono">
                🩺 Clinic Vitals Station Intake (Optional Desk Checks)
              </span>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="vital-bp" className="block text-[10px] font-bold text-slate-600 mb-1">
                    BP (mmHg)
                  </label>
                  <input
                    id="vital-bp"
                    type="text"
                    placeholder="120/80"
                    value={vitalBP}
                    onChange={(e) => setVitalBP(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-teal-500 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-800 text-center"
                  />
                </div>
                <div>
                  <label htmlFor="vital-temp" className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center justify-center gap-0.5">
                    <Thermometer className="h-3 w-3 text-red-450" />
                    Temp (°F)
                  </label>
                  <input
                    id="vital-temp"
                    type="text"
                    placeholder="98.6"
                    value={vitalTemp}
                    onChange={(e) => setVitalTemp(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-teal-500 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-800 text-center"
                  />
                </div>
                <div>
                  <label htmlFor="vital-pulse" className="block text-[10px] font-bold text-slate-600 mb-1 flex items-center justify-center gap-0.5">
                    <Activity className="h-3 w-3 text-emerald-500" />
                    Pulse (BPM)
                  </label>
                  <input
                    id="vital-pulse"
                    type="text"
                    placeholder="75"
                    value={vitalPulse}
                    onChange={(e) => setVitalPulse(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-teal-500 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-800 text-center"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-5">
                <label htmlFor="reg-disease" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Symptom Template presets
                </label>
                <select
                  id="reg-disease"
                  onChange={handleDiseaseSelect}
                  value=""
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 rounded-xl px-3 py-2.5 text-3xs text-slate-700 font-semibold outline-none"
                >
                  <option value="" disabled>--- Select Prefilled Disease ---</option>
                  {SPECIALTY_DISEASES[registerDoctor]?.map((disease, idx) => (
                    <option key={idx} value={disease}>{disease}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-7">
                <label htmlFor="reg-problem" className="block text-3xs uppercase tracking-wider font-extrabold text-slate-500 mb-1.5 font-mono">
                  Admitting Notes / Symptoms Details
                </label>
                <textarea
                  id="reg-problem"
                  rows={2}
                  placeholder="Record custom symptoms or purpose of clinical consult..."
                  value={patientProblem}
                  onChange={(e) => setPatientProblem(e.target.value)}
                  className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-2 text-xs text-slate-800 font-bold placeholder-slate-450 transition-all outline-none resize-none"
                />
              </div>
            </div>

            <button
              id="submit-register-patient"
              type="submit"
              disabled={isSubmitting || !newPatientName.trim()}
              className={`w-full flex items-center justify-center gap-2 text-white font-extrabold text-xs uppercase tracking-wider py-3.5 px-4 rounded-xl transition-all shadow-md cursor-pointer ${
                isSubmitting || !newPatientName.trim()
                  ? "bg-slate-300 pointer-events-none cursor-not-allowed shadow-none"
                  : clinicalPriority === "emergency"
                    ? "bg-rose-600 hover:bg-rose-700 active:scale-[0.99] animate-pulse"
                    : "bg-teal-600 hover:bg-teal-700 active:scale-[0.99]"
              }`}
            >
              <span>{isSubmitting ? "Onboarding to Database..." : `Issue Ticket Admission #${queueState[registerDoctor]?.nextTokenToIssue}`}</span>
              {!isSubmitting && <ChevronRight className="h-4 w-4" />}
            </button>
          </form>
        </div>

      </div>

      <div className="border-b border-slate-200 pt-3">
        <span className="block text-4xs uppercase font-extrabold tracking-widest text-slate-400 mb-1.5 font-mono">Live Consultation Counter Console Selection</span>
        <div className="flex gap-2 overflow-x-auto pb-px">
          {Object.entries(SPECIALTY_DEETS).map(([key, item]) => {
            const isTabActive = activeDoctor === key;
            const size = queueState[key as SpecialtyDoctor]?.patients?.length || 0;
            const currentC = queueState[key as SpecialtyDoctor]?.currentPatient;

            let tabActiveThemeColor = "border-teal-500 text-teal-650 font-extrabold";
            if (key === "pulmonologist") tabActiveThemeColor = "border-sky-500 text-sky-700 font-extrabold";
            if (key === "ent") tabActiveThemeColor = "border-indigo-500 text-indigo-700 font-extrabold";

            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveDoctor(key as SpecialtyDoctor)}
                className={`flex items-center gap-2.5 px-4 py-3.5 border-b-2 font-display text-sm font-bold transition-all shrink-0 select-none cursor-pointer ${
                  isTabActive
                    ? `${tabActiveThemeColor} bg-white`
                    : "border-transparent text-slate-450 hover:text-slate-805 hover:bg-slate-100/50"
                }`}
              >
                <Stethoscope className="h-4 w-4 text-slate-400 shrink-0" />
                <span>Dr. {item.doctor.split(" (")[0].replace("Dr. ", "")} ({item.room})</span>
                
                {currentC && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}

                <span className={`text-[9px] px-2 py-0.5 rounded-full font-mono font-bold leading-none ${
                  size > 0 ? "bg-amber-100 text-amber-805" : "bg-slate-100 text-slate-400"
                }`}>
                  {size} in line
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white text-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200" id="doctor-dispatch-console">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600 border border-emerald-150">
              <Activity className="h-5 w-5 text-emerald-500 animate-pulse" />
            </div>
            <div>
              <h3 className="font-display font-medium text-slate-800 text-base">
                Active Counter: <span className="font-bold text-teal-600">{SPECIALTY_DEETS[activeDoctor].label}</span> ({SPECIALTY_DEETS[activeDoctor].room})
              </h3>
              <p className="text-3xs text-slate-500 mt-0.5">{SPECIALTY_DEETS[activeDoctor].doctor} on active duty</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          <div className="lg:col-span-5 flex flex-col justify-between bg-slate-50 border border-slate-200 rounded-2xl p-5">
            <div className="space-y-3.5">
              <span className="inline-flex bg-teal-50 text-teal-700 text-3xs font-extrabold uppercase px-2.5 py-1 rounded-full border border-teal-150 tracking-wider">
                Counter Controller
              </span>

            </div>

            <div className="mt-6 space-y-4">
              <button
                type="button"
                onClick={handleCallNextClick}
                disabled={isCalling || currentWorkspaceQueue.patients.length === 0}
                className={`w-full flex items-center justify-center gap-2 font-display font-bold text-xs uppercase tracking-wider py-4 px-6 rounded-xl transition-all shadow-md cursor-pointer ${
                  currentWorkspaceQueue.patients.length === 0
                    ? "bg-slate-150 text-slate-400 border border-slate-200 shadow-none cursor-not-allowed"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95"
                }`}
                id="btn-call-next"
              >
                <Play className="h-4 w-4 fill-white text-white" />
                <span>{isCalling ? "Calling Patient..." : "Call Next Ticket"}</span>
              </button>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setVoiceEnabled(!voiceEnabled)}
                  className={`w-full flex items-center justify-between text-2xs font-extrabold tracking-wide px-3 py-2 rounded-lg border transition-all cursor-pointer ${
                    voiceEnabled
                      ? "bg-emerald-55 bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/50"
                      : "bg-slate-100 hover:bg-slate-200/55 border-slate-250 text-slate-500"
                  }`}
                  id="btn-toggle-voice"
                >
                  <span className="flex items-center gap-2">
                    {voiceEnabled ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4 text-slate-450" />}
                    Vocal Speech Signaling
                  </span>
                  <span>{voiceEnabled ? "ACTIVE" : "OFF"}</span>
                </button>

                {voiceEnabled && (
                  <div className="px-1 space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-4xs text-slate-500 uppercase tracking-widest font-mono">
                        <span>Announcement Pace</span>
                        <span>{Math.round(voiceSpeed * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.05"
                        value={voiceSpeed}
                        onChange={(e) => setVoiceSpeed(parseFloat(e.target.value))}
                        className="w-full accent-teal-600 h-1 bg-slate-200 rounded-lg outline-none cursor-ew-resize"
                        title="Adjust web speech speed"
                      />
                    </div>

                    <div className="border-t border-slate-200 pt-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-4xs font-extrabold text-slate-500 uppercase tracking-widest font-mono">
                          Announcement Languages
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowLangPicker(p => !p)}
                          className="text-4xs font-bold text-teal-600 hover:text-teal-700 uppercase tracking-wider cursor-pointer"
                        >
                          {showLangPicker ? "▲ Done" : "▼ Change"}
                        </button>
                      </div>

                      {showLangPicker ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {ALL_LANGUAGES.map(lang => {
                            const isSel = selectedLangIds.includes(lang.id);
                            const order = selectedLangIds.indexOf(lang.id);
                            return (
                              <button
                                key={lang.id}
                                type="button"
                                onClick={() => {
                                  setSelectedLangIds(prev => {
                                    if (isSel) {
                                      if (prev.length <= 1) return prev;
                                      return prev.filter(id => id !== lang.id);
                                    } else {
                                      if (prev.length >= 3) return [...prev.slice(1), lang.id];
                                      return [...prev, lang.id];
                                    }
                                  });
                                }}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-4xs font-extrabold border transition-all cursor-pointer tracking-wide uppercase ${
                                  isSel
                                    ? "bg-teal-600 text-white border-teal-600"
                                    : "bg-white text-slate-500 border-slate-200 hover:border-teal-300"
                                }`}
                              >
                                <span className={`w-4 h-4 flex-shrink-0 flex items-center justify-center rounded text-4xs font-black ${isSel ? "bg-white/20 text-white" : "bg-slate-100 text-slate-400"}`}>
                                  {isSel ? order + 1 : "·"}
                                </span>
                                {lang.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex gap-1.5 flex-wrap">
                          {selectedLangIds.map((id, idx) => {
                            const lang = ALL_LANGUAGES.find(l => l.id === id);
                            return lang ? (
                              <span key={id} className="flex items-center gap-1 text-4xs bg-teal-50 text-teal-700 border border-teal-200 px-2 py-1 rounded-lg font-extrabold uppercase tracking-wide">
                                <span className="text-teal-400 font-mono">{idx + 1}</span>
                                {lang.label}
                              </span>
                            ) : null;
                          })}
                        </div>
                      )}
                      <p className="text-4xs text-slate-400 font-mono">Pick up to 3</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-5 relative overflow-hidden flex flex-col justify-between">

            <div className="pt-2">
              <span className="text-4xs font-extrabold text-slate-400 uppercase tracking-widest block mb-3 font-mono">
                CABIN DIAGNOSTICS: CURRENT ACTIVE CASE
              </span>
              
              {currentWorkspaceQueue.currentPatient ? (
                <div className="space-y-4 font-sans">
                  {(() => {
                    const parsed = parseClinicalProblem(currentWorkspaceQueue.currentPatient.problem);
                    const prioMeta = PRIORITY_LEVELS.find(p => p.level === parsed.priority) || PRIORITY_LEVELS[0];
                    
                    let bgPrioColor = "bg-emerald-50 border-emerald-150 text-emerald-700";
                    if (parsed.priority === "urgent") bgPrioColor = "bg-amber-50 border-amber-150 text-amber-700";
                    if (parsed.priority === "emergency") bgPrioColor = "bg-rose-50 border-rose-150 text-rose-700 animate-pulse";

                    return (
                      <>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-display font-black text-4xl mr-1 font-mono text-emerald-600" id="current-token-receptionist">
                              #{currentWorkspaceQueue.currentPatient.tokenNumber}
                            </span>
                            <span className={`border text-xs font-extrabold uppercase px-2.5 py-1 rounded-md tracking-wider ${bgPrioColor}`}>
                              {parsed.priority} PRIORITY
                            </span>
                          </div>
                          
                          <p className="text-slate-500 text-4xs font-mono" id="call-time-label">
                            Counter Called: <span className="text-slate-700">
                              {currentWorkspaceQueue.currentPatient.calledAt 
                                ? new Date(currentWorkspaceQueue.currentPatient.calledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) 
                                : "Just called"}
                            </span>
                          </p>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <h5 className="font-display font-black text-slate-800 text-base flex items-center gap-2" id="current-patient-name-reception">
                              <User className="h-4.5 w-4.5 text-slate-400" />
                              {currentWorkspaceQueue.currentPatient.name}
                            </h5>
                            <div className="flex items-center gap-2 mt-1 text-4xs font-bold text-slate-450 font-mono uppercase tracking-wider">
                              <span>Age: {currentWorkspaceQueue.currentPatient.age !== undefined ? `${currentWorkspaceQueue.currentPatient.age} Yrs` : "N/A"}</span>
                              <span>•</span>
                              <span>Weight: {currentWorkspaceQueue.currentPatient.weight !== undefined ? `${currentWorkspaceQueue.currentPatient.weight} kg` : "N/A"}</span>
                            </div>
                          </div>

                          {(parsed.bp || parsed.temp || parsed.pulse) && (
                            <div className="grid grid-cols-3 gap-2.5 bg-white border border-slate-200 rounded-xl p-3 text-center">
                              {parsed.bp && (
                                <div className="border-r border-slate-200">
                                  <span className="block text-[8px] font-bold text-slate-505 font-mono tracking-wider">BLOOD PRES.</span>
                                  <span className="block text-xs font-mono font-bold text-slate-800 mt-0.5">{parsed.bp} <span className="text-[8px] text-slate-500">mmHg</span></span>
                                </div>
                              )}
                              {parsed.temp && (
                                <div className="border-r border-slate-200">
                                  <span className="block text-[8px] font-bold text-slate-505 font-mono tracking-wider">TEMPERATURE</span>
                                  <span className="block text-xs font-mono font-bold text-slate-800 mt-0.5">{parsed.temp} <span className="text-[8px] text-slate-500">°F</span></span>
                                </div>
                              )}
                              {parsed.pulse && (
                                <div>
                                  <span className="block text-[8px] font-bold text-slate-505 font-mono tracking-wider">HEART RATE</span>
                                  <span className="block text-xs font-mono font-bold text-slate-800 mt-0.5">{parsed.pulse} <span className="text-[8px] text-slate-500">BPM</span></span>
                                </div>
                              )}
                            </div>
                          )}

                          {parsed.complaint && (
                            <div className="bg-white border border-slate-150 rounded-xl p-3 text-2xs text-slate-700 space-y-1">
                              <span className="block font-bold text-slate-400 uppercase text-[8px] tracking-wider font-mono">Clinics Symptoms Overview / Complaint</span>
                              <p className="italic leading-relaxed font-sans">{parsed.complaint}</p>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={handleDischargeCurrentClick}
                          disabled={isDischarging}
                          className="w-full flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer"
                          id="btn-discharge-current"
                        >
                          <DoorOpen className="h-4 w-4 text-teal-600" />
                          <span>{isDischarging ? "Completing Case..." : "discharge patient & complete checkup"}</span>
                        </button>
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                  <Stethoscope className="h-10 w-10 text-slate-400 stroke-[1.2]" />
                  <p className="font-extrabold text-xs text-slate-500 uppercase tracking-widest font-display">{SPECIALTY_DEETS[activeDoctor].doctor} stands idling</p>
                  <p className="text-2xs text-slate-505 max-w-sm font-sans">Cabin is currently clear.</p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>LOBBY STANDBY: <strong className="text-slate-700 font-bold">{currentWorkspaceQueue.patients.length} patients</strong></span>
              <span>COMPLETED TODAY: <strong className="text-slate-700 font-bold">{historyToday.length}</strong></span>
            </div>
          </div>

        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="waiting-and-history-section">
        
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col h-[360px]">
          <div className="flex items-center justify-between mb-3.5 flex-shrink-0">
            <div>
              <h4 className="font-display font-extrabold text-slate-800 text-sm">{SPECIALTY_DEETS[activeDoctor].label} Queue Line ({currentWorkspaceQueue.patients.length})</h4>
            </div>
            <span className="bg-teal-50 text-teal-850 px-2.5 py-1 rounded-full text-4xs font-extrabold uppercase tracking-wider border border-teal-200">
              Lobby Active
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
            {currentWorkspaceQueue.patients.length > 0 ? (
              currentWorkspaceQueue.patients.map((patient, index) => {
                const parsed = parseClinicalProblem(patient.problem);
                
                let textPrioColor = "text-emerald-500 border-emerald-500/20 bg-emerald-50";
                if (parsed.priority === "urgent") textPrioColor = "text-amber-500 border-amber-500/20 bg-amber-50";
                if (parsed.priority === "emergency") textPrioColor = "text-rose-600 border-rose-500/20 bg-rose-50 font-black animate-pulse";

                return (
                  <div
                    key={patient.id}
                    className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-2xl transition-all"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-10 h-10 flex-shrink-0 flex items-center justify-center bg-teal-50 border border-teal-100 text-teal-800 font-mono font-black text-sm rounded-xl">
                        #{patient.tokenNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                          <span className="font-bold text-slate-800 text-xs truncate max-w-[140px]">{patient.name}</span>
                          <span className={`text-[8px] font-extrabold uppercase px-1 py-0.2 rounded shrink-0 ${textPrioColor}`}>
                            {parsed.priority}
                          </span>
                        </div>
                        
                        <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[9px] text-slate-500 font-bold font-mono">
                          <span>Age: {patient.age !== undefined ? `${patient.age}y` : "N/A"}</span>
                          <span>•</span>
                          <span>Wt: {patient.weight !== undefined ? `${patient.weight}kg` : "N/A"}</span>
                          <span>•</span>
                          <span>In: {new Date(patient.addedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>

                        {(parsed.bp || parsed.temp || parsed.complaint) && (
                          <div className="flex items-center gap-1 shrink-0 mt-1">
                            {parsed.bp && (
                              <span className="text-[8px] bg-slate-150 text-slate-655 px-1 rounded font-mono font-bold">BP: {parsed.bp}</span>
                            )}
                            {parsed.complaint && (
                              <span className="text-[8px] text-slate-450 italic truncate max-w-[130px]">"{parsed.complaint}"</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPrintPatient(patient)}
                        className="p-2 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer transition-all active:scale-90"
                        title="Reprint Ticket Slip"
                      >
                        <Printer className="h-4.5 w-4.5" />
                      </button>
                      <div className="text-right min-w-16">
                        <span className="text-3xs font-extrabold text-slate-500 font-mono block">
                          {index === 0 ? "NEXT" : `~ ${index * currentWorkspaceQueue.avgConsultationTime}m wait`}
                        </span>
                        <span className="text-[9px] text-slate-400 font-bold uppercase">{index} ahead</span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs py-8 gap-1.5">
                <Users className="h-10 w-10 text-slate-300 stroke-[1.2]" />
                <p className="font-extrabold text-slate-500">Cabin Waiting line is clear</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col h-[360px]">
          <div className="flex items-center justify-between mb-3.5 flex-shrink-0">
            <div>
              <h4 className="font-display font-extrabold text-slate-800 text-sm">Discharged Patient Logs</h4>
            </div>
            <span className="bg-emerald-50 text-emerald-805 px-2.5 py-1 rounded-full text-4xs font-extrabold uppercase tracking-wider border border-emerald-250">
              {historyToday.length} Served Today
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
            {currentWorkspaceQueue.history.length > 0 ? (
              <>
                {historyToday.length > 0 && (
                  [...historyToday].reverse().map((patient) => (
                    <div
                      key={patient.id}
                      className="flex items-center justify-between p-3 bg-emerald-50/20 border border-emerald-100 rounded-2xl opacity-90 hover:bg-emerald-50/45 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-500 font-mono font-bold text-xs rounded-xl">
                          #{patient.tokenNumber}
                        </span>
                        <div>
                          <span className="block font-bold text-slate-700 text-xs line-through decoration-slate-300">{patient.name}</span>
                          <span className="block text-[9px] text-slate-400 font-semibold">
                            Consult Duration: {patient.completedAt && patient.calledAt ? `${Math.max(1, Math.round((new Date(patient.completedAt).getTime() - new Date(patient.calledAt).getTime()) / 60000))} mins` : "N/A"}
                          </span>
                        </div>
                      </div>
                      <div className="text-right text-[10px] text-slate-500 font-mono">
                        <div>In: {patient.calledAt ? new Date(patient.calledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "N/A"}</div>
                        {patient.completedAt && (
                          <div className="text-emerald-600 font-semibold">Out: {new Date(patient.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {historyOlder.length > 0 && (
                  <>
                    <div className="flex items-center gap-2 pt-2 pb-1">
                      <span className="text-[8px] tracking-widest font-extrabold text-slate-400 uppercase font-mono">Previous Shift Logs</span>
                      <div className="flex-1 border-t border-slate-100"></div>
                    </div>
                    {[...historyOlder].reverse().map((patient) => (
                      <div
                        key={patient.id}
                        className="flex items-center justify-between p-3 bg-slate-5 w-full bg-slate-50/50 border border-slate-100 rounded-2xl opacity-75 hover:opacity-100 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 flex items-center justify-center bg-slate-100 text-slate-400 font-mono text-xs rounded-xl">
                            #{patient.tokenNumber}
                          </span>
                          <div>
                            <span className="block font-semibold text-slate-600 text-xs line-through decoration-slate-305">{patient.name}</span>
                            <span className="block text-[9px] text-slate-400 font-mono">
                              Resolved: {patient.completedAt ? new Date(patient.completedAt).toLocaleDateString([], { day: '2-digit', month: 'short' }) : "N/A"}
                            </span>
                          </div>
                        </div>
                        <div className="text-right text-[9px] font-mono text-slate-400">
                          {patient.completedAt && (
                            <div>{new Date(patient.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs py-8 gap-1.5">
                <History className="h-10 w-10 text-slate-300 stroke-[1.2]" />
                <p className="font-extrabold text-slate-500">No historically resolved sessions</p>
              </div>
            )}
          </div>
        </div>

      </div>

      <div className="bg-slate-100 border border-slate-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-slate-550 flex-shrink-0 mt-0.5 sm:mt-0" id="danger-icon" />
          <div>
            <h4 className="text-xs font-bold text-slate-705 uppercase tracking-wide">Danger Zone: Clinic Counters Reset</h4>
          </div>
        </div>

        {showResetConfirm ? (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-[10px] font-extrabold text-red-650 font-mono animate-pulse mr-1">RESET THIS DR WARD RECORD?</span>
            <button
              onClick={async () => {
                await onResetQueue(activeDoctor);
                setShowResetConfirm(false);
              }}
              className="bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold uppercase py-1.5 px-3 rounded-lg active:scale-90 transition-all cursor-pointer outline-none"
              id="confirm-reset-btn"
            >
              wipe database
            </button>
            <button
              onClick={() => setShowResetConfirm(false)}
              className="bg-white hover:bg-slate-50 text-slate-650 border border-slate-200 text-[10px] font-bold uppercase py-1.5 px-3 rounded-lg active:scale-95 transition-all cursor-pointer outline-none"
              id="cancel-reset-btn"
            >
              Abort
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowResetConfirm(true)}
            className="flex items-center gap-1.5 bg-slate-200 hover:bg-slate-300/80 text-slate-600 hover:text-slate-800 text-[10px] font-bold uppercase py-2 px-4 rounded-xl border border-slate-300 active:scale-95 transition-all outline-none cursor-pointer self-end sm:self-auto"
            id="reset-state-trigger"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-550" />
            <span>Reset {SPECIALTY_DEETS[activeDoctor].label} Records</span>
          </button>
        )}
      </div>

      {selectedPrintPatient && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-4 z-50 no-print overflow-y-auto" 
          id="print-slip-modal-container"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedPrintPatient(null);
            }
          }}
        >
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl max-w-sm w-full font-sans flex flex-col items-center animate-in fade-in zoom-in duration-200 relative my-8">
            
            <button
              type="button"
              onClick={() => setSelectedPrintPatient(null)}
              className="absolute top-4.5 right-4.5 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all active:scale-90 cursor-pointer"
              title="Close Panel"
              aria-label="Close"
              id="close-print-modal-btn"
            >
              <X className="h-4.5 w-4.5" />
            </button>

            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mb-3">
              <Printer className="h-6 w-6 text-emerald-505" />
            </div>
            
            <h3 className="font-display font-black text-slate-800 text-base text-center">
              Print Clinic Ticket Slip
            </h3>

            <div id="printable-slip-wrapper" className="w-full bg-slate-50 border border-dashed border-slate-305 rounded-2xl p-5 font-mono text-2xs text-slate-800 space-y-4 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 flex justify-between px-2 -mt-0.5 opacity-40 select-none">
                {[...Array(12)].map((_, i) => (
                  <div key={i} className="w-2.5 h-2.5 bg-slate-400 rounded-full" />
                ))}
              </div>

              <div className="text-center space-y-1 pt-1">
                <span className="block font-sans font-black text-xs text-slate-800 uppercase tracking-widest">🏥 NEXTGEN HEALTH CARE</span>
                <span className="block text-[8px] text-slate-400 font-sans uppercase font-bold tracking-widest">Anna Nagar, Chennai • Outpatient Department</span>
                <div className="border-t border-slate-250 my-1.5"></div>
                
                <p className="text-[8px] text-slate-400 font-mono">
                  {selectedPrintPatient.addedAt 
                    ? `${new Date(selectedPrintPatient.addedAt).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })} • ${new Date(selectedPrintPatient.addedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : new Date().toLocaleString()}
                </p>
              </div>

              <div className="border-t border-dashed border-slate-300 py-3 text-center space-y-1">
                <span className="block text-[8px] font-bold tracking-widest text-slate-400 uppercase">ASSIGNED CLINIC TOKEN</span>
                <h2 className="text-4xl font-extrabold text-slate-900 tracking-tighter font-sans">
                  #{selectedPrintPatient.tokenNumber}
                </h2>
                
                {(() => {
                  const docKey = selectedPrintPatient.doctor || "general";
                  const parsed = parseClinicalProblem(selectedPrintPatient.problem);
                  let priorityLabel = "Priority 3: Standard Care";
                  let priorityTagColor = "bg-emerald-100 text-emerald-800 border-emerald-200";
                  if (parsed.priority === "urgent") {
                    priorityLabel = "Priority 2: Urgent Care";
                    priorityTagColor = "bg-amber-100 text-amber-800 border-amber-200";
                  } else if (parsed.priority === "emergency") {
                    priorityLabel = "Priority 1: Immediate Triage";
                    priorityTagColor = "bg-rose-100 text-rose-800 border-rose-200";
                  }

                  return (
                    <div className="space-y-1.5">
                      <span className="inline-block py-0.5 px-2 bg-slate-100/90 text-slate-800 border border-slate-200 font-sans text-[8px] font-extrabold rounded uppercase tracking-wider">
                        {SPECIALTY_DEETS[docKey].label}
                      </span>
                      <span className={`block py-0.5 font-sans text-[8px] font-extrabold rounded border max-w-[150px] mx-auto uppercase ${priorityTagColor}`}>
                        {priorityLabel}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="border-t border-dashed border-slate-300 py-3 space-y-1.5 text-left text-[10px] leading-relaxed">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase">PHYSICIAN:</span>
                  <span className="font-bold text-slate-800 text-right truncate max-w-[170px]">
                    {SPECIALTY_DEETS[selectedPrintPatient.doctor || "general"].doctor}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase">CABIN COUNTER:</span>
                  <span className="font-extrabold text-indigo-700">
                    {SPECIALTY_DEETS[selectedPrintPatient.doctor || "general"].room}
                  </span>
                </div>
                
                <div className="border-t border-slate-200 my-1 bg-slate-200/20 h-px"></div>

                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase">PATIENT:</span>
                  <span className="font-black text-slate-800">{selectedPrintPatient.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase">DEMOGRAPHICS:</span>
                  <span className="font-bold text-slate-800">
                    {(() => {
                      const ageText = selectedPrintPatient.age !== undefined ? `${selectedPrintPatient.age} Yrs` : "N/A";
                      const weightText = selectedPrintPatient.weight !== undefined ? `${selectedPrintPatient.weight} kg` : "N/A";
                      return `${ageText} (${weightText})`;
                    })()}
                  </span>
                </div>

                {(() => {
                  const parsed = parseClinicalProblem(selectedPrintPatient.problem);
                  if (parsed.bp || parsed.temp || parsed.pulse) {
                    return (
                      <div className="pt-2 mt-1.5 border-t border-slate-200 bg-slate-100/50 p-2 rounded-lg space-y-1 text-4xs font-mono">
                        <span className="block font-bold text-slate-400 uppercase tracking-wider text-[8px]">In-Desk Vitals Metrics:</span>
                        {parsed.bp && <div className="flex justify-between"><span>Blood Pressure:</span><span className="font-bold text-slate-750">{parsed.bp} mmHg</span></div>}
                        {parsed.temp && <div className="flex justify-between"><span>Body Temperature:</span><span className="font-bold text-slate-750">{parsed.temp} °F</span></div>}
                        {parsed.pulse && <div className="flex justify-between"><span>Pulse beats:</span><span className="font-bold text-slate-755">{parsed.pulse} BPM</span></div>}
                      </div>
                    );
                  }
                  return null;
                })()}

                {(() => {
                  const parsed = parseClinicalProblem(selectedPrintPatient.problem);
                  if (parsed.complaint) {
                    return (
                      <div className="pt-2 border-t border-slate-200 mt-2">
                        <span className="block text-[8px] text-slate-400 font-bold uppercase tracking-wider">CHIEF SYMPTOM:</span>
                        <p className="italic text-slate-600 leading-normal font-sans text-[10px]/normal mt-0.5">"{parsed.complaint}"</p>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              <div className="border-t border-dashed border-slate-300 pt-3 text-center space-y-1 bg-amber-50 rounded-xl p-2.5 border border-amber-200/70">
                <span className="block text-[8px] font-extrabold text-amber-700 uppercase tracking-widest font-mono">EXPECTED COUNTER TIME</span>
                <h3 className="text-2xs font-extrabold text-amber-800 font-sans">
                  {(() => {
                    const doc = selectedPrintPatient.doctor || "general";
                    const aheadCount = queueState[doc]?.patients?.filter(p => p.tokenNumber < selectedPrintPatient.tokenNumber).length || 0;
                    const waitMin = aheadCount * (queueState[doc]?.avgConsultationTime || 1);
                    return waitMin === 0 ? "Approach Counter Cabin Now!" : `~ ${waitMin} minutes expected`;
                  })()}
                </h3>
                <p className="text-[7.5px] text-amber-700 font-bold font-sans">
                  {(() => {
                    const doc = selectedPrintPatient.doctor || "general";
                    const aheadCount = queueState[doc]?.patients?.filter(p => p.tokenNumber < selectedPrintPatient.tokenNumber).length || 0;
                    return aheadCount === 0 ? "You are next in active standby line." : `${aheadCount} triage patient(s) ahead of you.`;
                  })()}
                </p>
              </div>

              <div className="text-center pt-2 text-[8px] text-slate-400 border-t border-dashed border-slate-200 font-sans leading-relaxed">
                <p className="font-extrabold text-slate-505 uppercase mt-1 tracking-wider">NextGen health care • Anna Nagar, Chennai</p>
              </div>
            </div>

            <div className="flex gap-2 w-full mt-4 justify-between">
              <button
                type="button"
                onClick={() => setSelectedPrintPatient(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-800 font-bold text-xs py-2.5 px-4 rounded-xl transition-all cursor-pointer text-center outline-none"
              >
                Close Ticket
              </button>
              
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.print();
                  }
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl transition-all shadow-md shadow-emerald-500/10 cursor-pointer flex items-center justify-center gap-1.5 outline-none"
                id="btn-trigger-print"
              >
                <Printer className="h-4 w-4" />
                <span>Print Ticket</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
