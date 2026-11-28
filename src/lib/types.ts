export type Role = "patient" | "doctor";

export type Profile = {
  id: string;
  role: Role;
  full_name: string;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  blood_group: string | null;
  condition: string | null;
  emergency_contact: string | null;
  email_reminders: boolean;
};

export type Doctor = {
  id: string;
  user_id: string | null;
  kind: "doctor" | "hospital";
  name: string;
  qualification: string | null;
  specialization: string;
  specialities: string[];
  registration_no: string | null;
  clinic_name: string | null;
  address: string | null;
  area: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  fee: number | null;
  timings: string | null;
  days: string | null;
  experience_years: number | null;
  languages: string[];
  about: string | null;
  accepts_bookings: boolean;
  verified: boolean;
  source: string;
  source_url: string | null;
};

export type AppointmentStatus = "pending" | "confirmed" | "declined" | "cancelled" | "completed";

export type Appointment = {
  id: string;
  patient_id: string;
  doctor_id: string;
  preferred_date: string;
  preferred_slot: string;
  reason: string;
  status: AppointmentStatus;
  confirmed_time: string | null;
  doctor_note: string | null;
  kind: "request" | "checkup";
  created_at: string;
};

export type Message = {
  id: number;
  patient_id: string;
  doctor_id: string;
  sender: Role;
  body: string;
  created_at: string;
};

export type Vital = {
  id: number;
  patient_id: string;
  kind: string;
  value: number;
  value2: number | null;
  note: string | null;
  recorded_at: string;
};

export type DiaryEntry = {
  id: number;
  patient_id: string;
  entry_date: string;
  feeling: number;
  pain: number | null;
  symptoms: string | null;
  side_effects: string | null;
  note: string | null;
};

export type Report = {
  id: number;
  patient_id: string;
  title: string;
  kind: string;
  storage_path: string;
  note: string | null;
  report_date: string;
};

export type Medication = {
  id: number;
  patient_id: string;
  prescribed_by: string | null;
  name: string;
  dose: string | null;
  times_per_day: number;
  instructions: string | null;
  start_date: string;
  end_date: string | null;
  active: boolean;
};

export type MedLog = {
  id: number;
  medication_id: number;
  patient_id: string;
  log_date: string;
  slot: number;
};

export type TimelineEvent = {
  date: string;
  title: string;
  detail: string;
  kind: "visit" | "reading" | "symptom" | "medicine" | "report" | "message" | "milestone";
  tone: "good" | "neutral" | "concern";
};

export type StoryContent = {
  headline: string;
  essay: string[];
  timeline: TimelineEvent[];
  to_discuss: string[];
};

export type Summary = {
  id: number;
  patient_id: string;
  doctor_id: string;
  content: StoryContent;
  created_at: string;
};
