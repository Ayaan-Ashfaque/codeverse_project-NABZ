"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE, SPECIALIZATIONS } from "@/lib/site";
import { LiveDemo } from "./LiveDemo";
import { FloatingModel } from "./FloatingModel";
import { MODEL_CREDITS, MODELS } from "./organs";

export type Audience = "patient" | "doctor";

const COPY = {
  patient: {
    eyebrow: `For long-term care across ${SITE.country}`,
    title: (
      <>
        Your doctor should know how the last month went, <em className="text-accent">before</em> you walk in.
      </>
    ),
    lead: `Diabetes, blood pressure, thyroid, kidney or heart trouble: conditions that need watching for years. ${SITE.name} keeps you and your doctor in touch between visits.`,
    points: ["Send readings from home", "Tick off every dose", "Message your doctor"],
  },
  doctor: {
    eyebrow: "For doctors and hospitals",
    title: (
      <>
        See how your patients are doing <em className="text-accent">between</em> visits, not just on the day.
      </>
    ),
    lead: "Your long-term patients send readings, symptoms, reports and doses from home. You get charts, a chat, and a written summary with a timeline before each follow-up. Listing is free.",
    points: ["Confirm requests in one tap", "Charts, not paper slips", "A summary before every visit"],
  },
};

const STEPS = {
  patient: [
    ["Find your doctor", `Search doctors and hospitals across ${SITE.country} by name, speciality or city, with timings and phone numbers.`],
    ["Ask for an appointment", "Doctors who have joined take requests here. For everyone else, we show you how to reach the clinic directly."],
    ["Keep them updated", "Send readings, a symptom diary, reports and medicine records from home, and message your doctor between visits."],
    ["See the whole story", "Months of messages and readings become a short written account and a timeline you can both read."],
  ],
  doctor: [
    ["Join for free", "Create your listing with your registration number, speciality, clinic and timings."],
    ["Confirm requests", "Patients ask for an appointment. You confirm or decline. Only then can they share their records with you."],
    ["Follow between visits", "Readings as charts, a dated symptom diary, uploaded reports, and which doses were taken. Prescribe from the same page."],
    ["Read before they arrive", "A plain summary and timeline of the months since the last visit, with points to raise. It describes; it never diagnoses."],
  ],
};

const TRUST = [
  ["Only the doctors you choose", "A doctor sees your records only after you ask for an appointment and they confirm it."],
  ["Locked in the database", "Who can see what is enforced by the database itself, not just hidden on the screen."],
  ["AI that only describes", "The summary retells what you shared. It gives no diagnosis and no medicine advice."],
  ["Not for emergencies", "In an emergency, call 108. This is for staying in touch between visits."],
];

export function Landing() {
  const [audience, setAudience] = useState<Audience>("patient");
  const copy = COPY[audience];
  const root = useReveal();

  const audienceSwitch = (
    <div className="switch" role="group" aria-label="Show the page for">
      {(["patient", "doctor"] as const).map((a) => (
        <button key={a} type="button" aria-pressed={audience === a} onClick={() => setAudience(a)}>
          {a === "patient" ? "I’m a patient" : "I’m a doctor"}
        </button>
      ))}
    </div>
  );

  return (
    <div ref={root}>
      {/* Hero */}
      <section className="border-b border-rule">
        <div className="wrap grid gap-10 py-12 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            {audienceSwitch}
            <p className="eyebrow mt-8">{copy.eyebrow}</p>
            <h1 className="mt-3 text-4xl sm:text-5xl lg:text-[3.6rem]">{copy.title}</h1>
            <PulseLine />
            <p className="max-w-xl text-lg text-ink-2">{copy.lead}</p>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[0.9375rem]">
              {copy.points.map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-jade" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>

            {audience === "patient" ? (
              <div className="mt-8 max-w-xl">
                <form action="/doctors" className="flex flex-col gap-2 sm:flex-row">
                  <label htmlFor="q" className="sr-only">
                    Search doctors
                  </label>
                  <input id="q" name="q" className="input" placeholder="Doctor, hospital, speciality or city" />
                  <button className="btn btn-primary shrink-0">Find a doctor</button>
                </form>
                <p className="mt-3 text-sm text-ink-2">
                  New here?{" "}
                  <Link href="/login?as=patient&mode=join" className="text-accent underline underline-offset-2">
                    Create a free patient account
                  </Link>
                </p>
              </div>
            ) : (
              <div className="mt-8 flex flex-wrap gap-2">
                <Link href="/login?as=doctor&mode=join" className="btn btn-primary">
                  Join as a doctor
                </Link>
                <Link href="/login?as=doctor" className="btn btn-quiet">
                  Doctor sign in
                </Link>
              </div>
            )}
          </div>

          {/* Decorative heart, with two example readings floating beside it */}
          <div className="relative mx-auto aspect-square w-full max-w-[300px] sm:max-w-[420px] lg:max-w-[480px]">
            <span className="absolute inset-[9%] rounded-full border border-rule" aria-hidden />
            <span className="absolute inset-[24%] rounded-full border border-dashed border-rule" aria-hidden />
            <FloatingModel model={MODELS.heart} eager orbit="25deg 80deg 112%" speed="14deg" className="absolute inset-0" />
            <FloatCard className="left-0 top-[14%]" label="Blood pressure" value="128/82" />
            <FloatCard className="bottom-[16%] right-0" label="Pulse" value="72" delay />
          </div>
        </div>
      </section>

      {/* Live demo */}
      <section className="border-b border-rule" data-reveal>
        <div className="wrap py-14 md:py-20">
          <div className="flex items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow">Try it</p>
              <h2 className="mt-2 text-3xl sm:text-4xl">One reading, two screens</h2>
              <p className="mt-3 text-ink-2">
                {audience === "patient"
                  ? "Type today’s sugar reading on the phone and press Send. Watch it reach your doctor’s screen."
                  : "This is what you see. Type a reading on the patient’s phone and press Send to watch it arrive."}{" "}
                <span className="text-ink-3">Example data; nothing here is saved.</span>
              </p>
            </div>
            <FloatingModel
              model={MODELS.kidneys}
              orbit="-20deg 75deg auto"
              speed="-12deg"
              className="hidden h-44 w-60 shrink-0 md:block lg:h-52 lg:w-72"
            />
          </div>
          <div className="mt-10">
            <LiveDemo audience={audience} />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="wrap py-14 md:py-20" data-reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl sm:text-4xl">How it works {audience === "patient" ? "for patients" : "for doctors"}</h2>
          {audienceSwitch}
        </div>
        <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS[audience].map(([title, text], i) => (
            <li key={title} className="border-t border-rule pt-5">
              <span className="figures flex h-8 w-8 items-center justify-center rounded-full border border-jade text-sm text-accent">{i + 1}</span>
              <h3 className="mt-4 text-xl">{title}</h3>
              <p className="mt-2 text-[0.9375rem] text-ink-2">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section className="border-y border-rule" data-reveal>
        <div className="wrap grid gap-8 py-14 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map(([title, text]) => (
            <div key={title} className="panel p-5 transition-colors hover:border-ink-3">
              <span className="block h-0.5 w-8 bg-jade" aria-hidden />
              <h3 className="mt-4 text-lg">{title}</h3>
              <p className="mt-1.5 text-sm text-ink-2">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Specialities */}
      <section className="wrap py-14 md:py-20" data-reveal>
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Directory</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">Browse by speciality</h2>
          </div>
          <FloatingModel model={MODELS.brain} orbit="-30deg 80deg auto" speed="12deg" className="-mb-2 h-28 w-32 shrink-0 sm:-mb-4 sm:h-40 sm:w-56 lg:h-48 lg:w-64" />
        </div>
        <ul className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg border-l border-t border-rule bg-surface sm:grid-cols-3 lg:grid-cols-4">
          {SPECIALIZATIONS.map((s) => (
            <li key={s} className="border-b border-r border-rule">
              <Link
                href={`/doctors?speciality=${encodeURIComponent(s)}`}
                className="group flex items-center justify-between px-4 py-3.5 text-[0.9375rem] transition-colors hover:bg-accent-soft hover:text-accent"
              >
                {s}
                <span aria-hidden className="text-ink-3 opacity-0 transition-opacity group-hover:opacity-100">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing call to action */}
      <section className="wrap pb-6 md:pt-24" data-reveal>
        <div className="relative flex flex-col gap-6 rounded-lg bg-band px-6 py-10 text-on-band sm:px-10 md:min-h-56 md:justify-center md:pr-72">
          <FloatingModel model={MODELS.skeleton} orbit="35deg 85deg auto" speed="10deg" className="absolute bottom-0 right-6 hidden h-[360px] w-56 md:block" />
          <div className="max-w-xl">
            <h2 className="text-3xl">
              {audience === "patient" ? "Keep your doctor in the loop." : "Bring your long-term patients closer."}
            </h2>
            <p className="mt-2 opacity-75">
              {audience === "patient"
                ? "Free for patients. Takes two minutes to sign up."
                : "Free to list. Take requests on the site, or just be listed with your contact details."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={audience === "patient" ? "/login?as=patient&mode=join" : "/login?as=doctor&mode=join"}
              className="btn border-jade bg-jade text-on-jade hover:border-on-band hover:bg-on-band hover:text-band"
            >
              {audience === "patient" ? "Create an account" : "Join as a doctor"}
            </Link>
            <button
              type="button"
              className="btn border-on-band/40 text-on-band hover:border-on-band hover:bg-on-band hover:text-band"
              onClick={() => {
                setAudience(audience === "patient" ? "doctor" : "patient");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              {audience === "patient" ? "I’m a doctor" : "I’m a patient"}
            </button>
          </div>
        </div>
        <p className="mt-6 text-xs text-ink-3">{MODEL_CREDITS}</p>
      </section>
    </div>
  );
}

/** A heartbeat line ("nabz" means pulse) that draws itself under the heading. */
function PulseLine() {
  return (
    <svg viewBox="0 0 320 36" className="my-5 h-9 w-full max-w-md" aria-hidden>
      <path
        className="pulse-line"
        d="M0 20 H80 q7 -7 14 0 H112 l6 -17 l8 30 l7 -21 l5 8 H170 q10 -11 20 0 H312"
        fill="none"
        stroke="var(--jade)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle className="pulse-dot" cx="314" cy="20" r="3.5" fill="var(--jade)" />
    </svg>
  );
}

/** Fades sections in as they scroll into view. Sections already on screen are never hidden. */
function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.reveal = "shown";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of items) {
      el.dataset.reveal = "pending";
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return ref;
}

/** A small reading card that floats beside the heart (decoration only). */
function FloatCard({ label, value, className, delay = false }: { label: string; value: string; className: string; delay?: boolean }) {
  return (
    <div className={`float-card panel absolute rounded-lg px-3 py-2 ${delay ? "float-card-late" : ""} ${className}`} aria-hidden>
      <p className="flex items-center gap-1.5 text-[0.6875rem] uppercase tracking-wider text-ink-3">
        <span className="h-1.5 w-1.5 rounded-full bg-jade" />
        {label}
      </p>
      <p className="figures text-lg">{value}</p>
    </div>
  );
}
