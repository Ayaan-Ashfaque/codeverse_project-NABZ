"use client";

import { useState } from "react";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { FEELINGS, formatDate, today } from "@/lib/site";
import type { DiaryEntry } from "@/lib/types";

/** The symptom diary. `editable` is true for the patient. */
export function DiaryPanel({ patientId, editable }: { patientId: string; editable: boolean }) {
  const { data, error, loading, reload } = useLoad(`diary-${patientId}`, async () =>
    must(
      await db()
        .from("diary_entries")
        .select("*")
        .eq("patient_id", patientId)
        .order("entry_date", { ascending: false })
        .order("id", { ascending: false })
        .limit(120)
        .returns<DiaryEntry[]>(),
    ),
  );
  const [pain, setPain] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const text = (n: string) => String(f.get(n) || "").trim() || null;
    setBusy(true);
    setFormError(null);
    const { error } = await db()
      .from("diary_entries")
      .insert({
        patient_id: patientId,
        entry_date: String(f.get("entry_date")),
        feeling: Number(f.get("feeling")),
        pain,
        symptoms: text("symptoms"),
        side_effects: text("side_effects"),
        note: text("note"),
      });
    setBusy(false);
    if (error) return setFormError(error.message);
    form.reset();
    setPain(0);
    reload();
  }

  async function remove(id: number) {
    if (!confirm("Delete this diary entry?")) return;
    await db().from("diary_entries").delete().eq("id", id);
    reload();
  }

  if (loading) return <p className="text-ink-3">Loading the diary…</p>;
  if (error) return <p className="notice notice-warn">Could not load the diary: {error}</p>;
  const entries = data ?? [];

  return (
    <div>
      {editable && (
        <form onSubmit={add} className="space-y-4 border-y border-rule py-4">
          <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
            <div>
              <label className="label" htmlFor="entry_date">
                Date
              </label>
              <input id="entry_date" name="entry_date" type="date" className="input" defaultValue={today()} max={today()} required />
            </div>
            <fieldset>
              <legend className="label">How do you feel overall?</legend>
              <div className="grid grid-cols-5 border border-rule">
                {FEELINGS.map((label, i) => (
                  <label key={label} className="cursor-pointer border-r border-rule text-center text-sm last:border-r-0 has-checked:bg-ink has-checked:text-paper">
                    <input type="radio" name="feeling" value={i + 1} defaultChecked={i === 2} className="sr-only" />
                    <span className="block px-1 py-2">{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div>
            <label className="label" htmlFor="pain">
              Pain: <span className="figures">{pain}</span> out of 10
            </label>
            <input id="pain" type="range" min={0} max={10} value={pain} onChange={(e) => setPain(Number(e.target.value))} className="w-full max-w-md accent-(--accent)" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="symptoms">
                Symptoms
              </label>
              <textarea id="symptoms" name="symptoms" rows={2} maxLength={2000} className="input" placeholder="e.g. dizzy in the morning, swollen feet" />
            </div>
            <div>
              <label className="label" htmlFor="side_effects">
                Side effects of medicine
              </label>
              <textarea id="side_effects" name="side_effects" rows={2} maxLength={2000} className="input" placeholder="Optional" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="diary-note">
              Anything else your doctor should know
            </label>
            <input id="diary-note" name="note" maxLength={2000} className="input" placeholder="Optional" />
          </div>
          {formError && <p className="notice notice-warn">{formError}</p>}
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save diary entry"}
          </button>
        </form>
      )}

      {entries.length === 0 ? (
        <p className="mt-6 text-ink-2">{editable ? "No diary entries yet." : "No diary entries have been shared yet."}</p>
      ) : (
        <ul className="mt-2">
          {entries.map((d) => (
            <li key={d.id} className="grid gap-x-6 gap-y-1 border-b border-rule py-3 sm:grid-cols-[9rem_1fr_auto]">
              <div>
                <p className="font-medium">{formatDate(d.entry_date)}</p>
                <p className="text-sm text-ink-2">
                  {FEELINGS[d.feeling - 1]}
                  {d.pain != null && (
                    <>
                      {" · pain "}
                      <span className="figures">{d.pain}/10</span>
                    </>
                  )}
                </p>
              </div>
              <div className="space-y-0.5 text-[0.9375rem]">
                {d.symptoms && <p>{d.symptoms}</p>}
                {d.side_effects && (
                  <p>
                    <span className="text-ink-3">Side effects: </span>
                    {d.side_effects}
                  </p>
                )}
                {d.note && <p className="text-ink-2">{d.note}</p>}
              </div>
              {editable && (
                <button className="cursor-pointer self-start text-sm text-ink-3 hover:text-warn hover:underline" onClick={() => remove(d.id)}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
