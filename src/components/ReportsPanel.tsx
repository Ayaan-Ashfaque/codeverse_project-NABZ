"use client";

import { useState } from "react";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate, today } from "@/lib/site";
import type { Report } from "@/lib/types";

const KINDS = ["Lab report", "Prescription", "Scan or X-ray", "Photo", "Discharge summary", "Other"];
const MAX_BYTES = 10 * 1024 * 1024;

/** Uploaded reports and photos. `editable` is true for the patient. */
export function ReportsPanel({ patientId, editable }: { patientId: string; editable: boolean }) {
  const { data, error, loading, reload } = useLoad(`reports-${patientId}`, async () =>
    must(await db().from("reports").select("*").eq("patient_id", patientId).order("report_date", { ascending: false }).order("id", { ascending: false }).returns<Report[]>()),
  );
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) return setFormError("Choose a file first.");
    if (file.size > MAX_BYTES) return setFormError("That file is larger than 10 MB. Please choose a smaller one.");
    setBusy(true);
    setFormError(null);

    const ext = (file.name.split(".").pop() || "file").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
    const path = `${patientId}/${crypto.randomUUID()}.${ext}`;
    const upload = await db().storage.from("reports").upload(path, file, { contentType: file.type || undefined });
    if (upload.error) {
      setBusy(false);
      return setFormError(upload.error.message);
    }
    const { error } = await db()
      .from("reports")
      .insert({
        patient_id: patientId,
        title: String(f.get("title")).trim(),
        kind: String(f.get("kind")),
        report_date: String(f.get("report_date")),
        note: String(f.get("note") || "").trim() || null,
        storage_path: path,
      });
    setBusy(false);
    if (error) {
      await db().storage.from("reports").remove([path]);
      return setFormError(error.message);
    }
    form.reset();
    reload();
  }

  async function open(r: Report) {
    // A private link that stops working after two minutes.
    const { data, error } = await db().storage.from("reports").createSignedUrl(r.storage_path, 120);
    if (error || !data) return alert("Could not open the file. Please try again.");
    window.open(data.signedUrl, "_blank", "noopener");
  }

  async function remove(r: Report) {
    if (!confirm(`Delete “${r.title}”? This cannot be undone.`)) return;
    await db().storage.from("reports").remove([r.storage_path]);
    await db().from("reports").delete().eq("id", r.id);
    reload();
  }

  if (loading) return <p className="text-ink-3">Loading reports…</p>;
  if (error) return <p className="notice notice-warn">Could not load reports: {error}</p>;
  const reports = data ?? [];

  return (
    <div>
      {editable && (
        <form onSubmit={add} className="grid gap-3 border-y border-rule py-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="label" htmlFor="rep-title">
              Title
            </label>
            <input id="rep-title" name="title" className="input" required maxLength={200} placeholder="e.g. HbA1c test, March" />
          </div>
          <div>
            <label className="label" htmlFor="rep-kind">
              Type
            </label>
            <select id="rep-kind" name="kind" className="input">
              {KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="rep-date">
              Date of report
            </label>
            <input id="rep-date" name="report_date" type="date" className="input" defaultValue={today()} max={today()} required />
          </div>
          <div className="lg:col-span-2">
            <label className="label" htmlFor="rep-file">
              File (photo or PDF, up to 10 MB)
            </label>
            <input id="rep-file" name="file" type="file" accept="image/*,application/pdf" className="input" required />
          </div>
          <div className="lg:col-span-2">
            <label className="label" htmlFor="rep-note">
              Note
            </label>
            <input id="rep-note" name="note" className="input" maxLength={1000} placeholder="Optional" />
          </div>
          {formError && <p className="notice notice-warn sm:col-span-2 lg:col-span-4">{formError}</p>}
          <div>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Uploading…" : "Upload"}
            </button>
          </div>
        </form>
      )}

      {reports.length === 0 ? (
        <p className="mt-6 text-ink-2">{editable ? "Nothing uploaded yet." : "No reports have been shared yet."}</p>
      ) : (
        <ul className="mt-2">
          {reports.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.title}</p>
                <p className="text-sm text-ink-2">
                  {r.kind} · {formatDate(r.report_date)}
                  {r.note ? ` · ${r.note}` : ""}
                </p>
              </div>
              <button className="btn btn-sm" onClick={() => open(r)}>
                Open
              </button>
              {editable && (
                <button className="cursor-pointer text-sm text-ink-3 hover:text-warn hover:underline" onClick={() => remove(r)}>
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
