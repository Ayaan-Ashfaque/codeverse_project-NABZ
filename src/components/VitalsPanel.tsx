"use client";

import { useMemo, useState } from "react";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { VITAL_KINDS, formatDate, formatTime, vitalKind } from "@/lib/site";
import type { Vital } from "@/lib/types";
import { LineChart, type Series } from "./LineChart";

/** Readings such as sugar, blood pressure and weight. `editable` is true for the patient. */
export function VitalsPanel({ patientId, editable }: { patientId: string; editable: boolean }) {
  const { data, error, loading, reload } = useLoad(`vitals-${patientId}`, async () =>
    must(
      await db().from("vitals").select("*").eq("patient_id", patientId).order("recorded_at", { ascending: false }).limit(500).returns<Vital[]>(),
    ),
  );
  const all = useMemo(() => data ?? [], [data]);
  const used = useMemo(() => [...new Set(all.map((v) => v.kind))], [all]);
  const [picked, setPicked] = useState<string | null>(null);
  const kind = vitalKind(picked ?? used[0] ?? VITAL_KINDS[0].key);
  const rows = all.filter((v) => v.kind === kind.key);

  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const series: Series[] = useMemo(() => {
    const asc = [...rows].reverse();
    const main = { name: kind.second ? "Upper" : kind.label, color: "var(--series-1)", points: asc.map((v) => ({ t: Date.parse(v.recorded_at), v: Number(v.value) })) };
    if (!kind.second) return [main];
    return [
      main,
      { name: "Lower", color: "var(--series-2)", points: asc.filter((v) => v.value2 != null).map((v) => ({ t: Date.parse(v.recorded_at), v: Number(v.value2) })) },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, kind.key]);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setFormError(null);
    const when = String(f.get("when") || "");
    const { error } = await db()
      .from("vitals")
      .insert({
        patient_id: patientId,
        kind: kind.key,
        value: Number(f.get("value")),
        value2: kind.second ? Number(f.get("value2")) : null,
        note: String(f.get("note") || "").trim() || null,
        ...(when ? { recorded_at: new Date(when).toISOString() } : {}),
      });
    setBusy(false);
    if (error) return setFormError(error.message);
    form.reset();
    reload();
  }

  async function remove(id: number) {
    if (!confirm("Delete this reading?")) return;
    await db().from("vitals").delete().eq("id", id);
    reload();
  }

  if (loading) return <p className="text-ink-3">Loading readings…</p>;
  if (error) return <p className="notice notice-warn">Could not load readings: {error}</p>;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="vital-kind">
            Reading
          </label>
          <select id="vital-kind" className="input" value={kind.key} onChange={(e) => setPicked(e.target.value)}>
            {VITAL_KINDS.filter((k) => editable || used.includes(k.key)).map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
                {used.includes(k.key) ? ` (${all.filter((v) => v.kind === k.key).length})` : ""}
              </option>
            ))}
            {!editable && used.length === 0 && <option>No readings yet</option>}
          </select>
        </div>
      </div>

      {editable && (
        <form onSubmit={add} key={kind.key} className="mt-4 grid gap-3 border-y border-rule py-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_1.6fr_auto] lg:items-end">
          <div>
            <label className="label" htmlFor="value">
              {kind.second ? "Upper number" : "Value"} ({kind.unit})
            </label>
            <input id="value" name="value" type="number" inputMode="decimal" className="input figures" min={kind.min} max={kind.max} step={kind.step} required />
          </div>
          {kind.second ? (
            <div>
              <label className="label" htmlFor="value2">
                {kind.second} ({kind.unit})
              </label>
              <input id="value2" name="value2" type="number" inputMode="decimal" className="input figures" min={20} max={200} step="1" required />
            </div>
          ) : (
            <div className="hidden lg:block" />
          )}
          <div>
            <label className="label" htmlFor="when">
              When (leave empty for now)
            </label>
            <input id="when" name="when" type="datetime-local" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="note">
              Note
            </label>
            <input id="note" name="note" className="input" maxLength={500} placeholder="Optional" />
          </div>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Add reading"}
          </button>
          {formError && <p className="notice notice-warn sm:col-span-2 lg:col-span-5">{formError}</p>}
        </form>
      )}

      {rows.length === 0 ? (
        <p className="mt-6 text-ink-2">{editable ? `No ${kind.label.toLowerCase()} readings yet. Add your first one above.` : "No readings have been shared yet."}</p>
      ) : (
        <>
          <div className="mt-5">
            <LineChart series={series} unit={kind.unit} label={kind.label} />
          </div>
          <table className="mt-4 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink text-ink-3">
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 font-medium">{kind.unit}</th>
                <th className="py-1.5 font-medium">Note</th>
                {editable && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 12).map((v) => (
                <tr key={v.id} className="border-b border-rule">
                  <td className="py-1.5 whitespace-nowrap">
                    {formatDate(v.recorded_at)}, {formatTime(v.recorded_at)}
                  </td>
                  <td className="figures py-1.5">
                    {v.value}
                    {v.value2 != null ? ` / ${v.value2}` : ""}
                  </td>
                  <td className="py-1.5 text-ink-2">{v.note}</td>
                  {editable && (
                    <td className="py-1.5 text-right">
                      <button className="cursor-pointer text-ink-3 hover:text-warn hover:underline" onClick={() => remove(v.id)}>
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 12 && <p className="mt-2 text-sm text-ink-3">Showing the latest 12 of {rows.length}. The chart shows all of them.</p>}
        </>
      )}
    </div>
  );
}
