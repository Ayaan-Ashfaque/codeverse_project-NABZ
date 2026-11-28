"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { db, isConfigured } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { SITE, SLOTS, today } from "@/lib/site";
import type { Doctor } from "@/lib/types";

export default function DoctorPage() {
  const { id } = useParams<{ id: string }>();
  const { data: d, error, loading } = useLoad(isConfigured ? id : null, async () =>
    must(await db().from("doctors").select("*").eq("id", id).maybeSingle<Doctor>()),
  );

  if (!isConfigured) return <p className="wrap py-16 text-ink-2">The database is not connected yet.</p>;
  if (loading) return <p className="wrap py-16 text-ink-3">Loading…</p>;
  if (error) return <p className="wrap py-16">Could not load this page: {error}</p>;
  if (!d)
    return (
      <div className="wrap py-16">
        <h1 className="text-3xl">This listing was not found</h1>
        <Link href="/doctors" className="mt-4 inline-block underline">
          Back to the directory
        </Link>
      </div>
    );

  const bookable = d.accepts_bookings && d.user_id !== null;
  const rows: [string, React.ReactNode][] = [
    ["Speciality", d.specialization],
    ["Also treats", d.specialities.length ? d.specialities.join(", ") : null],
    ["Qualification", d.qualification],
    ["Experience", d.experience_years != null ? `${d.experience_years} years` : null],
    ["Consultation fee", d.fee != null ? <span className="figures">₹{d.fee}</span> : null],
    ["Days", d.days],
    ["Timings", d.timings],
    ["Clinic or hospital", d.clinic_name],
    ["Address", [d.address, d.area, d.state].filter(Boolean).join(", ")],
    ["Languages", d.languages.length ? d.languages.join(", ") : null],
    ["Registration no.", d.registration_no ? <span className="figures">{d.registration_no}</span> : null],
  ];

  return (
    <div className="wrap py-10">
      <Link href="/doctors" className="text-sm text-ink-2 hover:underline">
        ← Directory
      </Link>

      <div className="mt-4 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="flex flex-wrap gap-1.5">
            {bookable ? <span className="tag tag-accent">Books on {SITE.name}</span> : <span className="tag">Contact directly</span>}
            {d.verified ? <span className="tag">Verified</span> : <span className="tag tag-warn">Not yet verified</span>}
            {d.kind === "hospital" && <span className="tag">Hospital</span>}
          </p>
          <h1 className="mt-3 text-4xl sm:text-5xl">{d.name}</h1>
          <p className="mt-2 text-lg text-ink-2">{d.specialization}</p>
          {d.about && <p className="mt-5 max-w-2xl whitespace-pre-line">{d.about}</p>}

          <dl className="mt-8 border-t border-rule">
            {rows
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-rule py-2.5 text-[0.9375rem] sm:grid-cols-[12rem_1fr]">
                  <dt className="text-ink-3">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>

          {!d.verified && (
            <p className="mt-4 text-sm text-ink-3">
              {d.user_id
                ? `These details were entered by the doctor and have not yet been checked by ${SITE.name}.`
                : "These details come from public listings and may be out of date. Please confirm by phone before you travel."}
              {d.source_url && (
                <>
                  {" "}
                  <a href={d.source_url} target="_blank" rel="noreferrer" className="underline">
                    Source
                  </a>
                </>
              )}
            </p>
          )}
        </div>

        <aside className="self-start">
          {bookable ? <BookingForm doctor={d} /> : <ContactCard doctor={d} />}
        </aside>
      </div>
    </div>
  );
}

function ContactCard({ doctor: d }: { doctor: Doctor }) {
  return (
    <div className="panel p-5">
      <p className="eyebrow">Book directly with the clinic</p>
      <p className="mt-2 text-[0.9375rem] text-ink-2">
        {d.name} has not joined {SITE.name}, so appointments cannot be requested here. Use the details below.
      </p>
      <div className="mt-4 space-y-3">
        {d.phone ? (
          <a href={`tel:${d.phone.replace(/[^+\d]/g, "")}`} className="btn btn-primary w-full">
            Call <span className="figures">{d.phone}</span>
          </a>
        ) : (
          <p className="text-sm text-ink-3">No phone number is listed.</p>
        )}
        {d.email && (
          <a href={`mailto:${d.email}`} className="btn w-full">
            Email the clinic
          </a>
        )}
        {d.website && (
          <a href={d.website} target="_blank" rel="noreferrer" className="btn btn-quiet w-full">
            Visit website
          </a>
        )}
        {(d.address || d.area) && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.clinic_name, d.address, d.area, d.state, SITE.country].filter(Boolean).join(", "))}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-quiet w-full"
          >
            Open in Maps
          </a>
        )}
      </div>
      <p className="mt-5 border-t border-rule pt-4 text-sm text-ink-2">
        Is this you?{" "}
        <Link href="/login?as=doctor&mode=join" className="underline">
          Join {SITE.name}
        </Link>{" "}
        to take requests and follow your patients.
      </p>
    </div>
  );
}

function BookingForm({ doctor: d }: { doctor: Doctor }) {
  const { loading, profile, userId } = useAuth();
  const [date, setDate] = useState(today());
  const [slot, setSlot] = useState(SLOTS[0]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (loading) return <div className="panel p-5 text-ink-3">Loading…</div>;

  if (!profile)
    return (
      <div className="panel p-5">
        <p className="eyebrow">Request an appointment</p>
        <p className="mt-2 text-[0.9375rem] text-ink-2">Sign in as a patient to send {d.name} a request.</p>
        <Link href={`/login?next=${encodeURIComponent(`/doctors/${d.id}`)}`} className="btn btn-primary mt-4 w-full">
          Sign in or create an account
        </Link>
        {d.phone && (
          <p className="mt-4 text-sm text-ink-2">
            Or call the clinic: <span className="figures">{d.phone}</span>
          </p>
        )}
      </div>
    );

  if (profile.role !== "patient")
    return (
      <div className="panel p-5 text-[0.9375rem] text-ink-2">
        {d.user_id === userId ? (
          <>
            This is your own listing.{" "}
            <Link href="/doctor/profile" className="underline">
              Edit it
            </Link>
          </>
        ) : (
          "Appointments can be requested from a patient account."
        )}
      </div>
    );

  if (sent)
    return (
      <div className="panel p-5">
        <p className="eyebrow">Request sent</p>
        <p className="mt-2 text-[0.9375rem]">
          {d.name} will confirm a time. Once confirmed, you can message them and share your readings.
        </p>
        <Link href="/patient" className="btn mt-4 w-full">
          Go to my care
        </Link>
      </div>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await db()
      .from("appointments")
      .insert({ patient_id: userId, doctor_id: d.id, preferred_date: date, preferred_slot: slot, reason: reason.trim() });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <form onSubmit={submit} className="panel space-y-4 p-5">
      <div>
        <p className="eyebrow">Request an appointment</p>
        <p className="mt-1 text-sm text-ink-2">The doctor confirms the exact time.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="date">
            Preferred date
          </label>
          <input id="date" type="date" className="input" min={today()} value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="slot">
            Time of day
          </label>
          <select id="slot" className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="reason">
          What is it about?
        </label>
        <textarea
          id="reason"
          className="input"
          rows={4}
          maxLength={2000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="For example: sugar has been high for two weeks, need a review"
          required
        />
      </div>
      {error && <p className="notice notice-warn">{error}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Sending…" : "Send request"}
      </button>
      {d.fee != null && (
        <p className="text-sm text-ink-3">
          Consultation fee <span className="figures">₹{d.fee}</span>, paid at the clinic.
        </p>
      )}
    </form>
  );
}
