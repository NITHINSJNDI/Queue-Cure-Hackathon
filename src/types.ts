export type SpecialtyDoctor = "general" | "pulmonologist" | "ent";

export interface Patient {
  id: string;
  name: string;
  tokenNumber: number;
  addedAt: string; // ISO string
  age?: number;
  weight?: number;
  problem?: string;
  doctor: SpecialtyDoctor;
}

export interface ServedPatient extends Patient {
  calledAt: string; // ISO string
  completedAt?: string; // ISO string
}

export interface DoctorQueueState {
  patients: Patient[];
  history: ServedPatient[];
  currentToken: number | null;
  currentPatient: ServedPatient | null;
  nextTokenToIssue: number;
  avgConsultationTime: number; // in minutes
}

export interface QueueState {
  general: DoctorQueueState;
  pulmonologist: DoctorQueueState;
  ent: DoctorQueueState;
  dbMode?: string;
}
