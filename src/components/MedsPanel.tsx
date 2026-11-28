"use client";

import { useState } from "react";
import { db } from "@/lib/supabase";
import { notify } from "@/lib/notify";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate, today } from "@/lib/site";
import type { MedLog, Medication } from "@/lib/types";

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Medicines and doses taken.
 * The patient ticks off today's doses; the doctor prescribes and sees the last 7 days.
 */
export function MedsPanel({ patientId, viewer, doctorId }: { patientId: string; viewer: "patient" | "doctor"; doctorId?: string }) {
  const weekStart = daysAgo(6);
  const { data, error, loading, reload } = useLoad(`meds-${patientId}`, async () => {
    const meds = must(
      await db().from("medications").select("*").eq("patient_id", patientId).order("active", { ascending: false }).order("id", { ascending: false }).returns<Medication[]>(),
    );
    const logs = must(await db().from("med_logs").select("*").eq("patient_id", patientId).gte("log_date", weekStart).returns<MedLog[]>());
    return { meds, logs };
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (loading) return <p className="text-ink-3">Loading medicines…</p>;
  if (error) return <p className="notice notice-warn">Could not load medicines: {error}</p>;
  const { meds, logs } = data!;
  const t = today();

  const mine = (m: Medication) => (viewer === "patient" ? m.prescribed_by === null : m.prescribed_by === doctorId);

  async function toggle(m: Medication, slot: number) {
    const existing = logs.find((l) => l.medication_id === m.id && l.log_date === t && l.slot === slot);
    if (existing) await db().from("med_logs").delete().eq("id", existing.id);
    else await db().from("med_logs").insert({ medication_id: m.id, patient_id: patientId, log_date: t, slot });
    reload();
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (n: string) => String(f.get(n) || "").trim() || null;
    setBusy(true);
    setFormError(null);
    const { data: added, error } = await db()
      .from("medications")
      .insert({
        patient_id: patientId,
        prescribed_by: viewer === "doctor" ? doctorId : null,
        name: text("name"),
        dose: text("dose"),
        times_per_day: Number(f.get("times_per_day")),
        instructions: text("instructions"),
        end_date: text("end_date"),
      })
      .select("id")
      .single<{ id: number }>();
    setBusy(false);
    if (error) return setFormError(error.message);
    if (viewer === "doctor") notify("prescription", added.id);
    setAdding(false);
    reload();
  }

  async function stop(m: Medication) {
    if (!confirm(`Stop ${m.name}? It stays in the record as a past medicine.`)) return;
    await db().from("medications").update({ active: false, end_date: t }).eq("id", m.id);
    reload();
  }

  function week(m: Medication) {
    const from = m.start_date > weekStart ? m.start_date : weekStart;
    const to = m.end_date && m.end_date < t ? m.end_date : t;
    const days = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1);
    const taken = logs.filter((l) => l.medication_id === m.id && l.log_date >= from && l.log_date <= to).length;
    return { taken, expected: days * m.times_per_day };
  }

  const active = meds.filter((m) => m.active);
  const past = meds.filter((m) => !m.active);

  return (
    <div>
      {active.length === 0 ? (
        <p className="text-ink-2">No current medicines.</p>
      ) : (
        <ul className="border-t border-rule">
          {active.map((m) => {
            const w = week(m);
            return (
              <li key={m.id} className="grid gap-x-6 gap-y-2 border-b border-rule py-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-center">
                <div>
                  <p className="font-medium">
                    {m.name} {m.dose && <span className="font-normal text-ink-2">· {m.dose}</span>}
                  </p>
                  <p className="text-sm text-ink-2">
                    <span className="figures">{m.times_per_day}</span> time{m.times_per_day > 1 ? "s" : ""} a day
                    {m.instructions ? ` · ${m.instructions}` : ""}
                  </p>
                  <p className="text-xs text-ink-3">
                    {m.prescribed_by ? "Prescribed by the doctor" : "Added by the patient"} · since {formatDate(m.start_date)}
                    {m.end_date ? ` · until ${formatDate(m.end_date)}` : ""}
                  </p>
                </div>

                <div>
                  {viewer === "patient" && (
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Today's doses of ${m.name}`}>
                      {Array.from({ length: m.times_per_day }, (_, i) => i + 1).map((slot) => {
                        const done = logs.some((l) => l.medication_id === m.id && l.log_date === t && l.slot === slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={done}
                            onClick={() => toggle(m, slot)}
                            className={`btn btn-sm ${done ? "btn-primary" : "btn-quiet"}`}
                          >
                            {done ? "Taken" : `Dose ${slot}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <p className={`text-sm ${viewer === "patient" ? "mt-1 text-ink-3" : ""}`}>
                    Last 7 days:{" "}
                    <span className="figures">
                      {w.taken} of {w.expected}
                    </span>{" "}
                    doses taken
                    {w.expected > 0 && w.taken / w.expected < 0.7 && <span className="tag tag-warn ml-2">Doses missed</span>}
                  </p>
                </div>

                {mine(m) && (
                  <button className="cursor-pointer text-sm text-ink-3 hover:text-warn hover:underline sm:text-right" onClick={() => stop(m)}>
                    Stop
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <form onSubmit={add} className="mt-4 grid gap-3 border border-rule p-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="med-name">
              Medicine name
            </label>
            <input id="med-name" name="name" className="input" required maxLength={200} />
          </div>
          <div>
            <label className="label" htmlFor="med-dose">
              Dose
            </label>
            <input id="med-dose" name="dose" className="input" placeholder="e.g. 500 mg, 1 tablet" maxLength={100} />
          </div>
          <div>
            <label className="label" htmlFor="med-times">
              Times a day
            </label>
            <select id="med-times" name="times_per_day" className="input" defaultValue="1">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="med-end">
              Until (leave empty if ongoing)
            </label>
            <input id="med-end" name="end_date" type="date" className="input" min={t} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="med-inst">
              Instructions
            </label>
            <input id="med-inst" name="instructions" className="input" placeholder="e.g. after breakfast and dinner" maxLength={1000} />
          </div>
          {formError && <p className="notice notice-warn sm:col-span-2">{formError}</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : viewer === "doctor" ? "Prescribe" : "Add medicine"}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button className="btn mt-4" onClick={() => setAdding(true)}>
          {viewer === "doctor" ? "Prescribe a medicine" : "Add a medicine I take"}
        </button>
      )}

      {past.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm text-ink-2">Past medicines ({past.length})</summary>
          <ul className="mt-2 text-sm text-ink-2">
            {past.map((m) => (
              <li key={m.id} className="border-b border-rule py-1.5">
                {m.name}
                {m.dose ? `, ${m.dose}` : ""} · {formatDate(m.start_date)} to {m.end_date ? formatDate(m.end_date) : "?"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
