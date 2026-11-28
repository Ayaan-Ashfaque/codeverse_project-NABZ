"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { SITE, SPECIALIZATIONS, STATES, formatDate } from "@/lib/site";
import { notify } from "@/lib/notify";
import { lastVisit, nextVisit } from "@/lib/visits";
import type { Appointment, Doctor, Profile } from "@/lib/types";
import { Gate, Tabs } from "@/components/Gate";

type Row = Appointment & { patient: Pick<Profile, "id" | "full_name" | "phone" | "condition"> | null };

export default function DoctorPage() {
  return (
    <Gate role="doctor">
      <DoctorHome />
    </Gate>
  );
}

function DoctorHome() {
  const { doctor } = useAuth();
  if (!doctor) return <p className="wrap py-16">Your listing could not be loaded. Please sign out and sign in again.</p>;
  return <Practice doctor={doctor} />;
}

function Practice({ doctor }: { doctor: Doctor }) {
  const { data, error, loading, reload } = useLoad(`practice-${doctor.id}`, async () =>
    must(
      await db()
        .from("appointments")
        .select("*, patient:profiles(id, full_name, phone, condition)")
        .eq("doctor_id", doctor.id)
        .order("preferred_date", { ascending: true })
        .returns<Row[]>(),
    ),
  );
  const appts = data ?? [];
  const pending = appts.filter((a) => a.status === "pending");
  const upcoming = appts.filter((a) => a.status === "confirmed");
  const patients = [
    ...new Map(appts.filter((a) => (a.status === "confirmed" || a.status === "completed") && a.patient).map((a) => [a.patient!.id, a.patient!])).values(),
  ]
    .map((p) => {
      const mine = appts.filter((a) => a.patient_id === p.id);
      return { ...p, last: lastVisit(mine), next: nextVisit(mine) };
    })
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  return (
    <div className="wrap py-10">
      <p className="eyebrow">My practice</p>
      <h1 className="mt-2 text-4xl">{doctor.name}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-ink-2">
        {doctor.specialization}
        {doctor.verified ? <span className="tag tag-accent">Verified</span> : <span className="tag tag-warn">Not yet verified</span>}
        {!doctor.accepts_bookings && <span className="tag">Requests switched off</span>}
        <Link href={`/doctors/${doctor.id}`} className="text-sm underline">
          View public listing
        </Link>
      </p>

      {loading ? (
        <p className="mt-8 text-ink-3">Loading…</p>
      ) : error ? (
        <p className="notice notice-warn mt-8">{error}</p>
      ) : (
        <div className="mt-8">
          <Tabs
            tabs={[
              {
                id: "requests",
                label: `Requests (${pending.length})`,
                content:
                  pending.length === 0 ? (
                    <p className="text-ink-2">No new requests. Patients find you in the directory and ask for an appointment from your listing.</p>
                  ) : (
                    <ul className="border-t border-rule">
                      {pending.map((a) => (
                        <RequestRow key={a.id} a={a} reload={reload} />
                      ))}
                    </ul>
                  ),
              },
              {
                id: "upcoming",
                label: `Confirmed (${upcoming.length})`,
                content:
                  upcoming.length === 0 ? (
                    <p className="text-ink-2">No confirmed appointments.</p>
                  ) : (
                    <ul className="border-t border-rule">
                      {upcoming.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule py-3">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 font-medium">
                              {a.patient?.full_name || "Patient"}
                              {a.kind === "checkup" && <span className="tag tag-accent">Check-up</span>}
                            </p>
                            <p className="text-sm text-ink-2">
                              {formatDate(a.preferred_date)}, {a.confirmed_time || a.preferred_slot.toLowerCase()} · {a.reason}
                            </p>
                          </div>
                          <Link href={`/doctor/patients/${a.patient_id}`} className="btn btn-sm">
                            Open record
                          </Link>
                          <button
                            className="btn btn-sm btn-quiet"
                            onClick={async () => {
                              await db().from("appointments").update({ status: "completed" }).eq("id", a.id);
                              reload();
                            }}
                          >
                            Mark as done
                          </button>
                        </li>
                      ))}
                    </ul>
                  ),
              },
              {
                id: "patients",
                label: `My patients (${patients.length})`,
                content:
                  patients.length === 0 ? (
                    <p className="text-ink-2">Patients appear here after you confirm their first appointment. From then on you can message them and see what they share.</p>
                  ) : (
                    <ul className="border-t border-rule">
                      {patients.map((p) => (
                        <li key={p.id} className="border-b border-rule">
                          <Link href={`/doctor/patients/${p.id}`} className="grid gap-x-6 gap-y-1 py-3 hover:bg-accent-soft sm:grid-cols-[1.2fr_1.3fr_1fr_1fr] sm:px-2">
                            <span>
                              <span className="block font-serif text-xl">{p.full_name || "Unnamed patient"}</span>
                              <span className="figures text-sm text-ink-3">{p.phone}</span>
                            </span>
                            <span className="text-sm text-ink-2 sm:self-center">{p.condition || "No condition stated"}</span>
                            <span className="text-sm sm:self-center">
                              <span className="block text-xs text-ink-3">Last visit</span>
                              {p.last ? formatDate(p.last.preferred_date) : "None yet"}
                            </span>
                            <span className="text-sm sm:self-center">
                              <span className="block text-xs text-ink-3">Next check-up</span>
                              {p.next ? formatDate(p.next.preferred_date) : <span className="text-ink-3">Not set</span>}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ),
              },
              { id: "listing", label: "My listing", content: <ListingForm doctor={doctor} /> },
            ]}
          />
        </div>
      )}
    </div>
  );
}

function RequestRow({ a, reload }: { a: Row; reload: () => void }) {
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(status: "confirmed" | "declined") {
    setBusy(true);
    setError(null);
    const { error } = await db()
      .from("appointments")
      .update({ status, confirmed_time: status === "confirmed" ? time.trim() || null : null, doctor_note: note.trim() || null })
      .eq("id", a.id);
    setBusy(false);
    if (error) return setError(error.message);
    notify("decision", a.id);
    reload();
  }

  return (
    <li className="grid gap-x-8 gap-y-3 border-b border-rule py-4 lg:grid-cols-2">
      <div>
        <p className="font-serif text-xl">{a.patient?.full_name || "Patient"}</p>
        <p className="text-sm text-ink-2">
          {a.patient?.condition || "No condition stated"}
          {a.patient?.phone && (
            <>
              {" · "}
              <span className="figures">{a.patient.phone}</span>
            </>
          )}
        </p>
        <p className="mt-2 text-sm">
          <span className="text-ink-3">Wants: </span>
          {formatDate(a.preferred_date)}, {a.preferred_slot.toLowerCase()}
        </p>
        <p className="mt-1 whitespace-pre-line text-[0.9375rem]">{a.reason}</p>
      </div>
      <div className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`time-${a.id}`}>
              Time you can see them
            </label>
            <input id={`time-${a.id}`} className="input" value={time} onChange={(e) => setTime(e.target.value)} placeholder="e.g. 10:30 am" maxLength={40} />
          </div>
          <div>
            <label className="label" htmlFor={`note-${a.id}`}>
              Note to the patient
            </label>
            <input id={`note-${a.id}`} className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" maxLength={500} />
          </div>
        </div>
        {error && <p className="notice notice-warn">{error}</p>}
        <div className="flex gap-2">
          <button className="btn btn-primary" disabled={busy} onClick={() => answer("confirmed")}>
            Confirm
          </button>
          <button className="btn btn-quiet" disabled={busy} onClick={() => answer("declined")}>
            Decline
          </button>
        </div>
        <p className="text-xs text-ink-3">Confirming connects you: you can message this patient and see the readings, diary and reports they share.</p>
      </div>
    </li>
  );
}

function ListingForm({ doctor }: { doctor: Doctor }) {
  const { refresh, profile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (n: string) => String(f.get(n) || "").trim() || null;
    const list = (n: string) =>
      String(f.get(n) || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
    const num = (n: string) => (text(n) === null ? null : Number(text(n)));
    setBusy(true);
    setNote(null);
    const { error } = await db()
      .from("doctors")
      .update({
        name: text("name") ?? doctor.name,
        qualification: text("qualification"),
        specialization: text("specialization") ?? doctor.specialization,
        specialities: list("specialities"),
        registration_no: text("registration_no"),
        clinic_name: text("clinic_name"),
        address: text("address"),
        area: text("area"),
        state: text("state"),
        phone: text("phone"),
        email: text("email"),
        website: text("website"),
        timings: text("timings"),
        days: text("days"),
        experience_years: num("experience_years"),
        languages: list("languages"),
        about: text("about"),
        accepts_bookings: f.get("accepts_bookings") === "on",
      })
      .eq("id", doctor.id);
    const emails = f.get("email_reminders") === "on";
    if (!error && profile && profile.email_reminders !== emails) await db().from("profiles").update({ email_reminders: emails }).eq("id", profile.id);
    setBusy(false);
    setNote(error ? error.message : "Saved. Your public listing is updated.");
    if (!error) refresh();
  }

  const F = ({ name, label, span, ...rest }: { name: keyof Doctor; label: string; span?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className={span ? "sm:col-span-2" : ""}>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="input"
        defaultValue={Array.isArray(doctor[name]) ? (doctor[name] as string[]).join(", ") : ((doctor[name] as string | number | null) ?? "")}
        {...rest}
      />
    </div>
  );

  return (
    <form onSubmit={save} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <label className="notice flex items-start gap-3 sm:col-span-2">
        <input type="checkbox" name="accepts_bookings" defaultChecked={doctor.accepts_bookings} className="mt-1" />
        <span>
          <strong className="font-medium">Take appointment requests on {SITE.name}.</strong> Switch this off to stay in the directory with your contact details only; patients will then call your clinic directly.
        </span>
      </label>

      {F({ name: "name", label: "Name shown to patients", required: true, maxLength: 120 })}
      {F({ name: "qualification", label: "Qualifications", placeholder: "e.g. MBBS, MD (Medicine)", maxLength: 200 })}
      <div>
        <label className="label" htmlFor="specialization">
          Main speciality
        </label>
        <select id="specialization" name="specialization" className="input" defaultValue={doctor.specialization}>
          {!SPECIALIZATIONS.includes(doctor.specialization) && <option>{doctor.specialization}</option>}
          {SPECIALIZATIONS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {F({ name: "specialities", label: "Also treats (separate with commas)", placeholder: "e.g. Thyroid, Hypertension", maxLength: 400 })}
      {F({ name: "registration_no", label: "Medical council registration no.", maxLength: 60 })}
      {F({ name: "experience_years", label: "Years of experience", type: "number", min: 0, max: 80 })}
      {F({ name: "phone", label: "Clinic phone", type: "tel", maxLength: 16 })}
      {F({ name: "days", label: "Days", placeholder: "e.g. Mon to Sat", maxLength: 80 })}
      {F({ name: "timings", label: "Timings", placeholder: "e.g. 10 am to 1 pm, 6 pm to 8 pm", maxLength: 120 })}
      {F({ name: "clinic_name", label: "Clinic or hospital name", maxLength: 160 })}
      <div>
        <label className="label" htmlFor="state">
          State
        </label>
        <select id="state" name="state" className="input" required defaultValue={doctor.state ?? ""}>
          <option value="" disabled>
            Choose one
          </option>
          {STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {F({ name: "area", label: "City and area", maxLength: 80 })}
      {F({ name: "address", label: "Full address", span: true, maxLength: 300 })}
      {F({ name: "email", label: "Public email (optional)", type: "email", maxLength: 160 })}
      {F({ name: "website", label: "Website (optional)", type: "url", placeholder: "https://", maxLength: 200 })}
      {F({ name: "languages", label: "Languages (separate with commas)", placeholder: "Hindi, English", span: true, maxLength: 200 })}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="about">
          About
        </label>
        <textarea id="about" name="about" rows={4} className="input" defaultValue={doctor.about ?? ""} maxLength={2000} placeholder="A few plain sentences patients will read on your listing." />
      </div>
      <label className="flex items-start gap-3 text-[0.9375rem] sm:col-span-2">
        <input type="checkbox" name="email_reminders" defaultChecked={profile?.email_reminders ?? true} className="mt-1" />
        <span>
          Email me about new appointment requests and messages, and send me tomorrow&rsquo;s list each morning.
          <span className="block text-sm text-ink-3">Emails go to the address you sign in with. They never include medical details.</span>
        </span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save listing"}
        </button>
        {note && <span className="text-sm text-ink-2">{note}</span>}
      </div>
    </form>
  );
}
