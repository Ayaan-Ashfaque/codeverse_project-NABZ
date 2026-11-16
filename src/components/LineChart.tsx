"use client";

import { useState } from "react";
import { formatDate, formatTime } from "@/lib/site";

export type Series = { name: string; color: string; points: { t: number; v: number }[] };

const W = 640;
const H = 220;
const PAD = { top: 14, right: 16, bottom: 26, left: 44 };

/** A small line chart of readings over time. One y-axis; hover or tap for exact values. */
export function LineChart({ series, unit, label }: { series: Series[]; unit: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const times = [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort((a, b) => a - b);
  const values = series.flatMap((s) => s.points.map((p) => p.v));
  if (times.length < 2) return <p className="py-6 text-sm text-ink-3">Add at least two readings to see the trend.</p>;

  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.12;
  const y0 = lo - pad;
  const y1 = hi + pad;
  const t0 = times[0];
  const t1 = times[times.length - 1];
  const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0 || 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - (v - y0) / (y1 - y0)) * (H - PAD.top - PAD.bottom);
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
  const round = (v: number) => (hi - lo < 10 ? v.toFixed(1) : Math.round(v).toString());

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    times.forEach((t, i) => {
      if (Math.abs(x(t) - px) < Math.abs(x(times[best]) - px)) best = i;
    });
    setHover(best);
  }

  const ht = hover === null ? null : times[hover];

  return (
    <figure className="relative">
      {series.length > 1 && (
        <figcaption className="mb-1 flex gap-4 text-xs text-ink-2">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={`${label} over time, in ${unit}. The readings are listed in the table below.`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--rule)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--ink-3)" className="figures">
              {round(v)}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={H - 6} fontSize="11" fill="var(--ink-3)">
          {formatDate(new Date(t0).toISOString())}
        </text>
        <text x={W - PAD.right} y={H - 6} fontSize="11" fill="var(--ink-3)" textAnchor="end">
          {formatDate(new Date(t1).toISOString())}
        </text>

        {ht !== null && <line x1={x(ht)} x2={x(ht)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--ink-3)" strokeWidth="1" />}

        {series.map((s) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={s.points.map((p) => `${x(p.t)},${y(p.v)}`).join(" ")}
            />
            {s.points.map((p) => (
              <circle
                key={p.t}
                cx={x(p.t)}
                cy={y(p.v)}
                r={p.t === ht ? 5 : s.points.length > 40 ? 0 : 4}
                fill={s.color}
                stroke="var(--surface)"
                strokeWidth="2"
              />
            ))}
          </g>
        ))}
      </svg>

      {ht !== null && (
        <div
          className="panel pointer-events-none absolute top-0 z-10 px-2.5 py-1.5 text-xs shadow-sm"
          style={x(ht) > W / 2 ? { right: `${100 - (x(ht) / W) * 100 + 2}%` } : { left: `${(x(ht) / W) * 100 + 2}%` }}
        >
          <p className="text-ink-3">
            {formatDate(new Date(ht).toISOString())}, {formatTime(new Date(ht).toISOString())}
          </p>
          {series.map((s) => {
            const p = s.points.find((q) => q.t === ht);
            return p ? (
              <p key={s.name} className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                {series.length > 1 && <span className="text-ink-2">{s.name}</span>}
                <span className="figures font-medium">
                  {p.v} {unit}
                </span>
              </p>
            ) : null;
          })}
        </div>
      )}
    </figure>
  );
}
