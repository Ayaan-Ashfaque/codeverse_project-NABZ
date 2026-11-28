"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate, today } from "@/lib/site";
import { notify } from "@/lib/notify";
import { lastVisit, nextVisit } from "@/lib/visits";
import type { Appointment, Profile } from "@/lib/types";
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
  const { data, loading, reload } = useLoad(doctor ? `patient-${id}` : null, async () => {
    const patient = must(await db().from("profiles").select("*").eq("id", id).maybeSingle<Profile>());
    const appts = must(await db().from("appointments").select("*").eq("patient_id", id).eq("doctor_id", doctor!.id).returns<Appointment[]>()) ?? [];
    const age = patient?.date_of_birth ? Math.floor((Date.now() - Date.parse(patient.date_of_birth)) / (365.25 * 86400000)) : null;
    return { patient, age, appts, linked: appts.some((a) => a.status === "confirmed" || a.status === "completed") };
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
  const last = lastVisit(data.appts);
  const next = nextVisit(data.appts);
  const facts: [string, string | null][] = [
    ["Last visit", last ? formatDate(last.preferred_date) : "None yet"],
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

      <CheckupPanel patientId={p.id} doctorId={doctor.id} next={next} reload={reload} />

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

const SOON = [
  ["2 weeks", 14],
  ["1 month", 30],
  ["3 months", 91],
  ["6 months", 182],
] as const;

function addDays(n: number) {
  const d = new Date(today() + "T00:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The doctor sets the date of the next check-up. It becomes a confirmed appointment the patient can see. */
function CheckupPanel({ patientId, doctorId, next, reload }: { patientId: string; doctorId: string; next: Appointment | null; reload: () => void }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return setError("Choose a date.");
    setBusy(true);
    setError(null);
    // Moving an existing check-up: retire the old one quietly (the patient gets one email, for the new date).
    if (next?.kind === "checkup") await db().from("appointments").update({ status: "cancelled" }).eq("id", next.id);
    const { data, error } = await db()
      .from("appointments")
      .insert({
        patient_id: patientId,
        doctor_id: doctorId,
        kind: "checkup",
        status: "confirmed",
        preferred_date: date,
        preferred_slot: "Any time",
        confirmed_time: time.trim() || null,
        doctor_note: note.trim() || null,
        reason: "Follow-up check-up",
      })
      .select("id")
      .single<{ id: string }>();
    setBusy(false);
    if (error) return setError(error.message);
    notify("checkup", data.id);
    setDate("");
    setTime("");
    setNote("");
    setEditing(false);
    reload();
  }

  async function cancel() {
    if (!next || !confirm("Cancel this check-up? The patient will be told by email.")) return;
    const { error } = await db().from("appointments").update({ status: "cancelled" }).eq("id", next.id);
    if (error) return setError(error.message);
    notify("cancel", next.id);
    reload();
  }

  const showForm = editing || !next;
  return (
    <section className="panel mt-6 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl">Next check-up</h2>
        {next && !editing && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
              Change date
            </button>
            <button type="button" className="btn btn-sm btn-quiet" onClick={cancel}>
              Cancel it
            </button>
          </div>
        )}
      </div>
      {next && !editing && (
        <p className="mt-2 text-lg">
          <span className="figures">{formatDate(next.preferred_date)}</span>
          {next.confirmed_time ? `, ${next.confirmed_time}` : ""}
          {next.kind === "request" && <span className="ml-2 text-sm text-ink-3">(an appointment the patient asked for)</span>}
          {next.doctor_note && <span className="block text-sm text-ink-2">Note: {next.doctor_note}</span>}
        </p>
      )}
      {showForm && (
        <form onSubmit={save} className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick dates">
            {SOON.map(([label, days]) => (
              <button key={label} type="button" className="chip" aria-pressed={date === addDays(days)} onClick={() => setDate(addDays(days))}>
                In {label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
            <div>
              <label className="label" htmlFor="cu-date">
                Date
              </label>
              <input id="cu-date" type="date" className="input" min={today()} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="cu-time">
                Time (optional)
              </label>
              <input id="cu-time" className="input" value={time} onChange={(e) => setTime(e.target.value)} placeholder="e.g. 11 am" maxLength={40} />
            </div>
            <div>
              <label className="label" htmlFor="cu-note">
                Note to the patient (optional)
              </label>
              <input id="cu-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Fasting blood test the same morning" maxLength={500} />
            </div>
          </div>
          {error && <p className="notice notice-warn">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : next ? "Save new date" : "Set check-up"}
            </button>
            {editing && (
              <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>
                Keep the current date
              </button>
            )}
            <span className="text-sm text-ink-3">The patient sees it in their account, gets an email, and a reminder the day before.</span>
          </div>
        </form>
      )}
    </section>
  );
}
