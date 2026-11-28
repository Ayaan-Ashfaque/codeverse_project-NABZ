"use client";

import { useState, useSyncExternalStore } from "react";
import { LineChart } from "@/components/LineChart";
import type { Audience } from "./Landing";

const DAY = 86_400_000;
const START = [172, 168, 165, 158, 161, 149]; // fasting sugar for the 6 days before today (example data)
const DOSES_START = [[true, true], [true, false], [true, true], [true, true], [false, true], [true, true]];

type Reading = { daysAgo: number; v: number };

function midnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
const noop = () => () => {};

/**
 * "One reading, two screens": type a number on the patient's phone and watch it land on the doctor's
 * screen. Example data only; nothing is saved or sent.
 */
export function LiveDemo({ audience }: { audience: Audience }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [readings, setReadings] = useState<Reading[]>(START.map((v, i) => ({ daysAgo: START.length - i, v })));
  const [doses, setDoses] = useState<boolean[][]>([...DOSES_START, [false, false]]);
  const [value, setValue] = useState("");
  const [pulse, setPulse] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const sorted = [...readings].sort((a, b) => b.daysAgo - a.daysAgo);
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const taken = doses.flat().filter(Boolean).length;
  const total = doses.length * 2;
  const outOfRange = latest.v >= 250 || latest.v < 70;

  function send(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(value);
    if (!value || Number.isNaN(v) || v < 20 || v > 700) {
      setError("Enter a number between 20 and 700.");
      return;
    }
    setError(null);
    setReadings((rs) => [...rs.filter((r) => r.daysAgo !== 0), { daysAgo: 0, v }]);
    setValue("");
    setPulse((p) => p + 1);
  }

  function toggleDose(slot: 0 | 1) {
    setDoses((ds) => ds.map((d, i) => (i === ds.length - 1 ? (slot === 0 ? [!d[0], d[1]] : [d[0], !d[1]]) : d)));
    setPulse((p) => p + 1);
  }

  const phone = (
    <div className="panel mx-auto w-full max-w-sm overflow-hidden rounded-lg">
      <div className="flex items-center justify-between border-b border-rule px-5 py-3">
        <p className="eyebrow">Patient&rsquo;s phone</p>
        <span className="h-1.5 w-10 rounded-full bg-sunken" aria-hidden />
      </div>
      <div className="space-y-5 p-5">
        <form onSubmit={send}>
          <label className="label" htmlFor="demo-sugar">
            Today&rsquo;s fasting sugar (mg/dL)
          </label>
          <div className="flex gap-2">
            <input
              id="demo-sugar"
              className="input figures"
              inputMode="numeric"
              placeholder="e.g. 138"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
            />
            <button className="btn btn-primary shrink-0">Send</button>
          </div>
          {error && <p className="mt-1.5 text-xs text-warn">{error}</p>}
        </form>

        <div>
          <p className="label">Today&rsquo;s medicine: Metformin 500 mg</p>
          <div className="flex gap-2">
            {(["Morning", "Evening"] as const).map((s, i) => {
              const on = doses[doses.length - 1][i];
              return (
                <button key={s} type="button" className="chip" aria-pressed={on} onClick={() => toggleDose(i as 0 | 1)}>
                  <span aria-hidden>{on ? "✓" : "○"}</span> {s}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="label">Sent this week</p>
          <ul className="divide-y divide-rule text-sm">
            {[...sorted].reverse().slice(0, 4).map((r) => (
              <li key={r.daysAgo} className="flex justify-between py-1.5">
                <span className="text-ink-2">{r.daysAgo === 0 ? "Today" : r.daysAgo === 1 ? "Yesterday" : `${r.daysAgo} days ago`}</span>
                <span className="figures">{r.v}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );

  const screen = (
    <div key={pulse} className={`panel w-full overflow-hidden rounded-lg ${pulse ? "flash" : ""}`}>
      <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
        <p className="eyebrow">Doctor&rsquo;s screen</p>
        <span className="flex items-center gap-1.5 text-xs text-ink-3">
          <span className="h-2 w-2 rounded-full bg-jade" aria-hidden /> Updated just now
        </span>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <h3 className="text-xl">Example patient, 54</h3>
          <p className="text-sm text-ink-2">Type 2 diabetes · on Metformin</p>
        </div>
        {mounted ? (
          <LineChart
            label="Fasting sugar"
            unit="mg/dL"
            series={[{ name: "Fasting sugar", color: "var(--accent)", points: sorted.map((r) => ({ t: midnight() - r.daysAgo * DAY + 8 * 3600_000, v: r.v })) }]}
          />
        ) : (
          <div className="h-40" />
        )}
        <div>
          <p className="label">Doses taken, last 7 days</p>
          <div className="flex items-center gap-3">
            <div className="flex gap-1" aria-hidden>
              {doses.flat().map((d, i) => (
                <span key={i} className={`h-3 w-3 rounded-[2px] ${d ? "bg-accent" : "bg-sunken"}`} />
              ))}
            </div>
            <span className="figures text-sm">
              {taken} of {total}
            </span>
          </div>
        </div>
        <div className="border-l-2 border-jade pl-3 text-[0.9375rem]">
          <p>
            Fasting sugar has gone from <span className="figures">{first.v}</span> to <span className="figures">{latest.v}</span> mg/dL over{" "}
            {first.daysAgo + 1 - latest.daysAgo} days, with {taken} of {total} doses taken.
          </p>
          {outOfRange && (
            <p className="mt-1 text-warn">
              To raise at the next visit: the latest reading, <span className="figures">{latest.v}</span>, is well outside the usual range.
            </p>
          )}
          <p className="mt-1.5 text-xs text-ink-3">In the real app, Gemini writes a fuller story with a timeline.</p>
        </div>
      </div>
    </div>
  );

  // Whoever is reading sees their own side first.
  const [left, right] = audience === "doctor" ? [screen, phone] : [phone, screen];
  return (
    <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-5">
      {left}
      <div className="hidden lg:flex lg:flex-col lg:items-center lg:gap-2" aria-hidden>
        <span className="text-jade">{audience === "doctor" ? "←" : "→"}</span>
        <span className="text-xs text-ink-3">instantly</span>
      </div>
      {right}
    </div>
  );
}
