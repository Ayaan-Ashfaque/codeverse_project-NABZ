"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate } from "@/lib/site";
import { notify } from "@/lib/notify";
import { lastVisit, nextVisit } from "@/lib/visits";
import type { Appointment, Doctor } from "@/lib/types";
import { Gate, STATUS_LABEL, Tabs } from "@/components/Gate";
import { VitalsPanel } from "@/components/VitalsPanel";
import { DiaryPanel } from "@/components/DiaryPanel";
import { MedsPanel } from "@/components/MedsPanel";
import { ReportsPanel } from "@/components/ReportsPanel";

type Row = Appointment & { doctor: Pick<Doctor, "id" | "name" | "specialization" | "phone" | "clinic_name"> | null };

export default function PatientPage() {
  return (
    <Gate role="patient">
      <PatientHome />
    </Gate>
  );
}

function PatientHome() {
  const { profile, userId } = useAuth();
  const id = userId!;
  const { data, error, loading, reload } = useLoad(`appointments-${id}`, async () =>
    must(
      await db()
        .from("appointments")
        .select("*, doctor:doctors(id, name, specialization, phone, clinic_name)")
        .eq("patient_id", id)
        .order("created_at", { ascending: false })
        .returns<Row[]>(),
    ),
  );
  const appts = data ?? [];
  const doctors = [
    ...new Map(appts.filter((a) => (a.status === "confirmed" || a.status === "completed") && a.doctor).map((a) => [a.doctor!.id, a.doctor!])).values(),
  ];
  const open = appts.filter((a) => a.status === "pending" || a.status === "confirmed");
  const closed = appts.filter((a) => !open.includes(a));

  async function cancel(a: Row) {
    if (!confirm("Cancel this appointment?")) return;
    const { error } = await db().from("appointments").update({ status: "cancelled" }).eq("id", a.id);
    if (error) alert(error.message);
    else notify("cancel", a.id);
    reload();
  }

  return (
    <div className="wrap py-10">
      <p className="eyebrow">My care</p>
      <h1 className="mt-2 text-4xl">Hello, {profile?.full_name.split(" ")[0] || "there"}</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <section>
          <h2 className="border-b-2 border-ink pb-2 text-2xl">My doctors</h2>
          {loading ? (
            <p className="mt-3 text-ink-3">Loading…</p>
          ) : error ? (
            <p className="notice notice-warn mt-3">{error}</p>
          ) : doctors.length === 0 ? (
            <div className="mt-3 text-ink-2">
              <p>You are not connected to a doctor yet. Once a doctor confirms your appointment, you can message them and they can see what you share here.</p>
              <Link href="/doctors" className="btn btn-primary mt-4">
                Find a doctor
              </Link>
            </div>
          ) : (
            <ul>
              {doctors.map((d) => {
                const mine = appts.filter((a) => a.doctor_id === d.id);
                const last = lastVisit(mine);
                const next = nextVisit(mine);
                return (
                <li key={d.id} className="flex flex-wrap items-center gap-3 border-b border-rule py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-xl">{d.name}</p>
                    <p className="text-sm text-ink-2">{[d.specialization, d.clinic_name].filter(Boolean).join(" · ")}</p>
                    <p className="mt-0.5 text-sm text-ink-3">
                      Last visit: {last ? formatDate(last.preferred_date) : "none yet"}
                      {" · "}
                      Next: {next ? <span className="text-accent">{formatDate(next.preferred_date)}</span> : "not set"}
                    </p>
                  </div>
                  <Link href={`/patient/doctors/${d.id}`} className="btn btn-primary btn-sm">
                    Messages and story
                  </Link>
                </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h2 className="border-b-2 border-ink pb-2 text-2xl">Appointments</h2>
          {open.length === 0 && !loading && <p className="mt-3 text-ink-2">No upcoming appointments.</p>}
          <ul>
            {open.map((a) => (
              <li key={a.id} className="border-b border-rule py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex-1 font-medium">{a.doctor?.name ?? "Doctor"}</p>
                  {a.kind === "checkup" && <span className="tag">Check-up set by your doctor</span>}
                  <span className={`tag ${a.status === "confirmed" ? "tag-accent" : ""}`}>{STATUS_LABEL[a.status]}</span>
                </div>
                <p className="text-sm text-ink-2">
                  {formatDate(a.preferred_date)}, {a.confirmed_time || a.preferred_slot.toLowerCase()}
                </p>
                {a.doctor_note && <p className="mt-1 text-sm">Doctor&rsquo;s note: {a.doctor_note}</p>}
                <button className="mt-1 cursor-pointer text-sm text-ink-3 hover:text-warn hover:underline" onClick={() => cancel(a)}>
                  Cancel
                </button>
              </li>
            ))}
          </ul>
          {closed.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-ink-2">Earlier appointments ({closed.length})</summary>
              <ul className="mt-1 text-sm text-ink-2">
                {closed.map((a) => (
                  <li key={a.id} className="border-b border-rule py-1.5">
                    {formatDate(a.preferred_date)} · {a.doctor?.name} · {STATUS_LABEL[a.status]}
                    {a.doctor_note ? ` · ${a.doctor_note}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>

      <section className="mt-12">
        <h2 className="text-3xl">My record</h2>
        <p className="mt-1 mb-5 max-w-2xl text-ink-2">
          Everything you add here is visible to you and to the doctors who have confirmed an appointment with you. Nobody else can see it.
        </p>
        <Tabs
          tabs={[
            { id: "meds", label: "Today's medicines", content: <MedsPanel patientId={id} viewer="patient" /> },
            { id: "vitals", label: "Readings", content: <VitalsPanel patientId={id} editable /> },
            { id: "diary", label: "Symptom diary", content: <DiaryPanel patientId={id} editable /> },
            { id: "reports", label: "Reports and photos", content: <ReportsPanel patientId={id} editable /> },
            { id: "details", label: "My details", content: <Details /> },
          ]}
        />
      </section>
    </div>
  );
}

function Details() {
  const { profile, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!profile) return null;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (n: string) => String(f.get(n) || "").trim() || null;
    setBusy(true);
    setNote(null);
    const { error } = await db()
      .from("profiles")
      .update({
        full_name: text("full_name") ?? "",
        phone: text("phone"),
        date_of_birth: text("date_of_birth"),
        gender: text("gender"),
        blood_group: text("blood_group"),
        condition: text("condition"),
        emergency_contact: text("emergency_contact"),
        email_reminders: f.get("email_reminders") === "on",
      })
      .eq("id", profile!.id);
    setBusy(false);
    setNote(error ? error.message : "Saved.");
    if (!error) refresh();
  }

  return (
    <form onSubmit={save} className="grid max-w-2xl gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="full_name">
          Full name
        </label>
        <input id="full_name" name="full_name" className="input" defaultValue={profile.full_name} required maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="phone">
          Mobile number
        </label>
        <input id="phone" name="phone" type="tel" className="input" defaultValue={profile.phone ?? ""} maxLength={16} />
      </div>
      <div>
        <label className="label" htmlFor="date_of_birth">
          Date of birth
        </label>
        <input id="date_of_birth" name="date_of_birth" type="date" className="input" defaultValue={profile.date_of_birth ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="gender">
          Gender
        </label>
        <select id="gender" name="gender" className="input" defaultValue={profile.gender ?? ""}>
          <option value="">Prefer not to say</option>
          <option>Female</option>
          <option>Male</option>
          <option>Other</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="blood_group">
          Blood group
        </label>
        <select id="blood_group" name="blood_group" className="input" defaultValue={profile.blood_group ?? ""}>
          <option value="">Not known</option>
          {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="emergency_contact">
          Emergency contact (name and number)
        </label>
        <input id="emergency_contact" name="emergency_contact" className="input" defaultValue={profile.emergency_contact ?? ""} maxLength={120} />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="condition">
          Ongoing condition
        </label>
        <input id="condition" name="condition" className="input" defaultValue={profile.condition ?? ""} maxLength={200} placeholder="e.g. Type 2 diabetes since 2019, high blood pressure" />
      </div>
      <label className="flex items-start gap-3 text-[0.9375rem] sm:col-span-2">
        <input type="checkbox" name="email_reminders" defaultChecked={profile.email_reminders ?? true} className="mt-1" />
        <span>
          Email me reminders: appointment confirmations, my next check-up, a reminder the day before, and new messages.
          <span className="block text-sm text-ink-3">Emails go to the address you sign in with. They never include medical details.</span>
        </span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save details"}
        </button>
        {note && <span className="text-sm text-ink-2">{note}</span>}
      </div>
    </form>
  );
}
