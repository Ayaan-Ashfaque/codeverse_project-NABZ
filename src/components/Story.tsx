"use client";

import { useState } from "react";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { formatDate, formatTime } from "@/lib/site";
import type { Summary, TimelineEvent } from "@/lib/types";

const KIND_LABEL: Record<TimelineEvent["kind"], string> = {
  visit: "Visit",
  reading: "Reading",
  symptom: "Symptom",
  medicine: "Medicine",
  report: "Report",
  message: "Message",
  milestone: "Milestone",
};

/** The written account and timeline of one patient's care with one doctor. */
export function Story({ patientId, doctorId }: { patientId: string; doctorId: string }) {
  const { data, error, loading, reload } = useLoad(`story-${patientId}-${doctorId}`, async () =>
    must(
      await db()
        .from("summaries")
        .select("*")
        .eq("patient_id", patientId)
        .eq("doctor_id", doctorId)
        .order("created_at", { ascending: false })
        .limit(1)
        .returns<Summary[]>(),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);

  async function write() {
    setBusy(true);
    setWriteError(null);
    try {
      const { data: s } = await db().auth.getSession();
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ patientId, doctorId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setWriteError(json.error ?? "The story could not be written just now.");
      else await reload();
    } catch {
      setWriteError("The story could not be written just now. Check your connection and try again.");
    }
    setBusy(false);
  }

  if (loading) return <p className="text-ink-3">Loading the story…</p>;
  if (error) return <p className="notice notice-warn">Could not load the story: {error}</p>;
  const latest = data?.[0];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-rule py-3">
        <button className="btn btn-primary" onClick={write} disabled={busy}>
          {busy ? "Writing, about 20 seconds…" : latest ? "Update the story" : "Write the story so far"}
        </button>
        <p className="text-sm text-ink-3">
          {latest
            ? `Last written ${formatDate(latest.created_at)}, ${formatTime(latest.created_at)}.`
            : "Turns the messages, readings, diary and medicines into a short account and a timeline."}
        </p>
      </div>
      {writeError && <p className="notice notice-warn mt-3">{writeError}</p>}

      {latest && (
        <>
          <article className="mx-auto mt-8 max-w-2xl">
            <p className="eyebrow">The story so far</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">{latest.content.headline}</h2>
            <div className="mt-5 space-y-4 font-serif text-[1.1875rem] leading-relaxed">
              {latest.content.essay.map((para, i) => (
                <p key={i} className={i === 0 ? "first-letter:float-left first-letter:pr-2 first-letter:text-6xl first-letter:leading-[0.85]" : ""}>
                  {para}
                </p>
              ))}
            </div>
          </article>

          {latest.content.timeline.length > 0 && (
            <section className="mx-auto mt-12 max-w-2xl">
              <h3 className="text-2xl">Timeline</h3>
              <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-ink-3">
                <span className="flex items-center gap-1.5">
                  <Dot tone="good" /> Improvement
                </span>
                <span className="flex items-center gap-1.5">
                  <Dot tone="neutral" /> Event
                </span>
                <span className="flex items-center gap-1.5">
                  <Dot tone="concern" /> Worth a look
                </span>
              </p>
              <Timeline events={latest.content.timeline} />
            </section>
          )}

          {latest.content.to_discuss.length > 0 && (
            <section className="mx-auto mt-10 max-w-2xl border-t-2 border-ink pt-4">
              <h3 className="text-2xl">To raise at the next visit</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                {latest.content.to_discuss.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </section>
          )}

          <p className="mx-auto mt-10 max-w-2xl text-sm text-ink-3">
            Written by an AI model (Google Gemini) from the record on this site. It can miss things or get details wrong, has not read the uploaded files, and is not medical advice. Always check against the actual readings and messages.
          </p>
        </>
      )}
    </div>
  );
}

function Dot({ tone }: { tone: TimelineEvent["tone"] }) {
  const cls =
    tone === "good"
      ? "bg-accent border-accent"
      : tone === "concern"
        ? "bg-warn border-warn rotate-45 rounded-none"
        : "bg-surface border-ink-3";
  return <span className={`inline-block h-3 w-3 shrink-0 rounded-full border-2 ${cls}`} aria-hidden="true" />;
}

function Timeline({ events }: { events: TimelineEvent[] }) {
  const monthOf = (e: TimelineEvent) => new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return (
    <ol className="relative mt-5 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-0.5 before:bg-rule">
      {events.map((e, i) => {
        const month = monthOf(e);
        const showMonth = i === 0 || monthOf(events[i - 1]) !== month;
        return (
          <li key={i} className="relative pb-6 pl-8 last:pb-0">
            {showMonth && <p className="eyebrow relative -ml-8 mb-3 bg-paper py-1 pl-8">{month}</p>}
            <span className="absolute left-0 mt-1.5">
              <Dot tone={e.tone} />
            </span>
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink-3">
              <time dateTime={e.date} className="figures">
                {formatDate(e.date, false)}
              </time>
              <span className="tag">{KIND_LABEL[e.kind]}</span>
              {e.tone === "concern" && <span className="tag tag-warn">Worth a look</span>}
              {e.tone === "good" && <span className="tag tag-accent">Improvement</span>}
            </p>
            <h4 className="mt-1 font-serif text-xl">{e.title}</h4>
            <p className="mt-0.5 text-[0.9375rem] text-ink-2">{e.detail}</p>
          </li>
        );
      })}
    </ol>
  );
}
