"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { isConfigured } from "@/lib/supabase";
import type { Role } from "@/lib/types";

/** Shows its children only to a signed-in person with the right kind of account. */
export function Gate({ role, children }: { role: Role; children: React.ReactNode }) {
  const { loading, profile } = useAuth();
  if (!isConfigured) return <p className="wrap py-16 text-ink-2">The database is not connected yet.</p>;
  if (loading) return <p className="wrap py-16 text-ink-3">Loading…</p>;
  if (!profile)
    return (
      <div className="wrap py-16">
        <h1 className="text-3xl">Please sign in</h1>
        <p className="mt-2 text-ink-2">This page is for {role === "doctor" ? "doctors and hospitals" : "patients"}.</p>
        <Link href={`/login?as=${role}`} className="btn btn-primary mt-5">
          Sign in
        </Link>
      </div>
    );
  if (profile.role !== role)
    return (
      <div className="wrap py-16">
        <h1 className="text-3xl">This page is for {role === "doctor" ? "doctor accounts" : "patient accounts"}</h1>
        <Link href={profile.role === "doctor" ? "/doctor" : "/patient"} className="btn mt-5">
          Go to my page
        </Link>
      </div>
    );
  return <>{children}</>;
}

/** A row of tabs. Only the chosen tab's content is on the page. */
export function Tabs({ tabs }: { tabs: { id: string; label: string; content: React.ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <div>
      <div role="tablist" className="flex gap-x-1 overflow-x-auto border-b border-ink">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={t.id === current.id}
            onClick={() => setActive(t.id)}
            className={`cursor-pointer whitespace-nowrap px-3.5 py-2 text-[0.9375rem] ${t.id === current.id ? "bg-ink text-paper" : "text-ink-2 hover:bg-accent-soft"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="pt-6">
        {current.content}
      </div>
    </div>
  );
}

export const STATUS_LABEL = {
  pending: "Waiting for the doctor",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  completed: "Completed",
} as const;
