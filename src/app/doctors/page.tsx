"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { db, isConfigured } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import { SITE } from "@/lib/site";
import type { Doctor } from "@/lib/types";

export default function DirectoryPage() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [speciality, setSpeciality] = useState(params.get("speciality") ?? "");
  const [area, setArea] = useState("");
  const [bookableOnly, setBookableOnly] = useState(false);

  const { data, error, loading } = useLoad(isConfigured ? "doctors" : null, async () =>
    must(
      await db()
        .from("doctors")
        .select("*")
        .order("accepts_bookings", { ascending: false })
        .order("name")
        .limit(2000)
        .returns<Doctor[]>(),
    ),
  );
  const all = useMemo(() => data ?? [], [data]);

  const specialities = useMemo(() => [...new Set(all.map((d) => d.specialization))].sort(), [all]);
  const areas = useMemo(() => [...new Set(all.map((d) => d.area).filter(Boolean) as string[])].sort(), [all]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((d) => {
      if (speciality && d.specialization !== speciality && !d.specialities.includes(speciality)) return false;
      if (area && d.area !== area) return false;
      if (bookableOnly && !canBook(d)) return false;
      if (!words.length) return true;
      const hay = [d.name, d.specialization, d.specialities.join(" "), d.clinic_name, d.area, d.address, d.qualification]
        .join(" ")
        .toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [all, q, speciality, area, bookableOnly]);

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Directory</p>
      <h1 className="mt-2 text-4xl">Doctors and hospitals in {SITE.city}</h1>

      <div className="mt-6 grid gap-3 border-y border-rule py-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="q">
            Search
          </label>
          <input id="q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, clinic, speciality" />
        </div>
        <div>
          <label className="label" htmlFor="sp">
            Speciality
          </label>
          <select id="sp" className="input" value={speciality} onChange={(e) => setSpeciality(e.target.value)}>
            <option value="">All specialities</option>
            {speciality && !specialities.includes(speciality) && <option>{speciality}</option>}
            {specialities.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ar">
            Area
          </label>
          <select id="ar" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">All of {SITE.city}</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={bookableOnly} onChange={(e) => setBookableOnly(e.target.checked)} />
          Books on {SITE.name}
        </label>
      </div>

      {!isConfigured ? (
        <p className="mt-8 text-ink-2">The directory will appear here once the database is connected.</p>
      ) : loading ? (
        <p className="mt-8 text-ink-3">Loading the directory…</p>
      ) : error ? (
        <p className="notice notice-warn mt-8">Could not load the directory: {error}</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-3">
            <span className="figures">{shown.length}</span> of <span className="figures">{all.length}</span> listed
          </p>
          {shown.length === 0 ? (
            <p className="mt-8 text-ink-2">
              {all.length === 0
                ? "No doctors are listed yet. Doctors can add themselves from “For doctors” below."
                : "Nobody matches that search. Try fewer words or clear a filter."}
            </p>
          ) : (
            <ul className="mt-2">
              {shown.map((d) => (
                <li key={d.id} className="border-b border-rule">
                  <Link href={`/doctors/${d.id}`} className="grid gap-x-6 gap-y-1 py-4 hover:bg-accent-soft sm:grid-cols-[2fr_1.2fr_auto] sm:px-2">
                    <div>
                      <h2 className="text-xl">{d.name}</h2>
                      <p className="text-sm text-ink-2">
                        {d.specialization}
                        {d.qualification ? ` · ${d.qualification}` : ""}
                      </p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {canBook(d) ? <span className="tag tag-accent">Books on {SITE.name}</span> : <span className="tag">Contact directly</span>}
                        {d.verified && <span className="tag">Verified</span>}
                        {d.kind === "hospital" && <span className="tag">Hospital</span>}
                      </p>
                    </div>
                    <div className="text-sm text-ink-2">
                      <p>{[d.clinic_name, d.area].filter(Boolean).join(", ") || "Location not given"}</p>
                      <p>{[d.days, d.timings].filter(Boolean).join(", ") || "Timings not given"}</p>
                    </div>
                    <p className="figures text-sm sm:text-right">{d.fee != null ? `₹${d.fee}` : "Fee not given"}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function canBook(d: Doctor) {
  return d.accepts_bookings && d.user_id !== null;
}
