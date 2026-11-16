"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate } from "@/lib/site";
import type { Profile } from "@/lib/types";
import { Gate, Tabs } from "@/components/Gate";
import { Chat } from "@/components/Chat";
import { Story } from "@/components/Story";
import { VitalsPanel } from "@/components/VitalsPanel";
import { DiaryPanel } from "@/components/DiaryPanel";
import { MedsPanel } from "@/components/MedsPanel";
import { ReportsPanel } from "@/components/ReportsPanel";

export default function Page() {
  return (
    <Gate role="doctor">
      <PatientRecord />
    </Gate>
  );
}

function PatientRecord() {
  const { id } = useParams<{ id: string }>();
  const { doctor } = useAuth();
  const { data, loading } = useLoad(doctor ? `patient-${id}` : null, async () => {
    const patient = must(await db().from("profiles").select("*").eq("id", id).maybeSingle<Profile>());
    const linked = must(await db().from("appointments").select("id").eq("patient_id", id).eq("doctor_id", doctor!.id).in("status", ["confirmed", "completed"]).limit(1));
    const age = patient?.date_of_birth ? Math.floor((Date.now() - Date.parse(patient.date_of_birth)) / (365.25 * 86400000)) : null;
    return { patient, age, linked: (linked ?? []).length > 0 };
  });

  if (!doctor) return <p className="wrap py-16">Your listing could not be loaded.</p>;
  if (loading) return <p className="wrap py-16 text-ink-3">Loading…</p>;
  const p = data?.patient;
  if (!p || !data.linked)
    return (
      <div className="wrap py-16">
        <h1 className="text-3xl">This record is not available</h1>
        <p className="mt-2 text-ink-2">A patient&rsquo;s record opens once you have confirmed an appointment with them.</p>
        <Link href="/doctor" className="btn mt-5">
          Back to my practice
        </Link>
      </div>
    );

  const age = data.age;
  const facts: [string, string | null][] = [
    ["Condition", p.condition],
    ["Age", age != null ? `${age} (born ${formatDate(p.date_of_birth!)})` : null],
    ["Gender", p.gender],
    ["Blood group", p.blood_group],
    ["Phone", p.phone],
    ["Emergency contact", p.emergency_contact],
  ];

  return (
    <div className="wrap py-10">
      <Link href="/doctor" className="text-sm text-ink-2 hover:underline">
        ← My practice
      </Link>
      <h1 className="mt-3 text-4xl">{p.full_name || "Unnamed patient"}</h1>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-y border-rule py-3 text-sm">
        {facts
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt className="text-ink-3">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>

      <div className="mt-8">
        <Tabs
          tabs={[
            { id: "story", label: "Story and timeline", content: <Story patientId={p.id} doctorId={doctor.id} /> },
            { id: "chat", label: "Messages", content: <div className="max-w-2xl"><Chat patientId={p.id} doctorId={doctor.id} me="doctor" otherName={p.full_name || "the patient"} /></div> },
            { id: "vitals", label: "Readings", content: <VitalsPanel patientId={p.id} editable={false} /> },
            { id: "diary", label: "Symptom diary", content: <DiaryPanel patientId={p.id} editable={false} /> },
            { id: "meds", label: "Medicines", content: <MedsPanel patientId={p.id} viewer="doctor" doctorId={doctor.id} /> },
            { id: "reports", label: "Reports and photos", content: <ReportsPanel patientId={p.id} editable={false} /> },
          ]}
        />
      </div>
    </div>
  );
}
