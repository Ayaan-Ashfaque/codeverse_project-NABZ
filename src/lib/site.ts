/** Change the site's name and wording here, in one place. */
export const SITE = {
  name: "Nabz",
  country: "India",
  tagline: "Stay in touch with your doctor between visits.",
};

export const SPECIALIZATIONS = [
  "General Physician",
  "Diabetologist",
  "Cardiologist",
  "Endocrinologist",
  "Nephrologist",
  "Pulmonologist",
  "Neurologist",
  "Psychiatrist",
  "Oncologist",
  "Rheumatologist",
  "Gastroenterologist",
  "Orthopaedic",
  "Gynaecologist",
  "Paediatrician",
  "Dermatologist",
  "ENT",
  "Ophthalmologist",
  "Urologist",
  "Dentist",
  "Physiotherapist",
  "Multi-speciality hospital",
];

/** States and union territories. */
export const STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

export type VitalKind = {
  key: string;
  label: string;
  unit: string;
  /** Second number, used only for blood pressure. */
  second?: string;
  min: number;
  max: number;
  step: string;
};

export const VITAL_KINDS: VitalKind[] = [
  { key: "sugar_fasting", label: "Blood sugar (fasting)", unit: "mg/dL", min: 20, max: 700, step: "1" },
  { key: "sugar_after_meal", label: "Blood sugar (after meal)", unit: "mg/dL", min: 20, max: 700, step: "1" },
  { key: "bp", label: "Blood pressure", unit: "mmHg", second: "Lower number", min: 40, max: 280, step: "1" },
  { key: "pulse", label: "Pulse", unit: "beats/min", min: 20, max: 250, step: "1" },
  { key: "weight", label: "Weight", unit: "kg", min: 1, max: 400, step: "0.1" },
  { key: "temperature", label: "Temperature", unit: "°F", min: 90, max: 110, step: "0.1" },
  { key: "spo2", label: "Oxygen level (SpO2)", unit: "%", min: 50, max: 100, step: "1" },
];

export function vitalKind(key: string): VitalKind {
  return VITAL_KINDS.find((k) => k.key === key) ?? { key, label: key, unit: "", min: 0, max: 100000, step: "any" };
}

export const FEELINGS = ["Very bad", "Bad", "Okay", "Good", "Very good"];

export const SLOTS = ["Any time", "Morning", "Afternoon", "Evening"];

export function formatDate(iso: string, withYear = true): string {
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** Today's date as YYYY-MM-DD in the visitor's own time zone. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
