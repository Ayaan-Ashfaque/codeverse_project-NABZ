"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { must, useLoad } from "@/lib/useLoad";
import type { Doctor } from "@/lib/types";
import { Gate, Tabs } from "@/components/Gate";
import { Chat } from "@/components/Chat";
import { Story } from "@/components/Story";

export default function Page() {
  return (
    <Gate role="patient">
      <WithDoctor />
    </Gate>
  );
}

function WithDoctor() {
  const { id } = useParams<{ id: string }>();
  const { userId } = useAuth();
  const { data, loading } = useLoad(`care-${id}`, async () => {
    const doctor = must(await db().from("doctors").select("*").eq("id", id).maybeSingle<Doctor>());
    const linked = must(await db().from("appointments").select("id").eq("patient_id", userId!).eq("doctor_id", id).in("status", ["confirmed", "completed"]).limit(1));
    return { doctor, linked: (linked ?? []).length > 0 };
  });

  if (loading) return <p className="wrap py-16 text-ink-3">Loading…</p>;
  if (!data?.doctor) return <p className="wrap py-16">This doctor was not found.</p>;
  const d = data.doctor;

  return (
    <div className="wrap py-10">
      <Link href="/patient" className="text-sm text-ink-2 hover:underline">
        ← My care
      </Link>
      <h1 className="mt-3 text-4xl">{d.name}</h1>
      <p className="mt-1 text-ink-2">
        {d.specialization}
        {d.phone && (
          <>
            {" · clinic "}
            <span className="figures">{d.phone}</span>
          </>
        )}
      </p>

      {!data.linked ? (
        <p className="notice mt-8 max-w-2xl">Messages and the story open up once {d.name} confirms an appointment with you.</p>
      ) : (
        <div className="mt-8">
          <Tabs
            tabs={[
              { id: "chat", label: "Messages", content: <div className="max-w-2xl"><Chat patientId={userId!} doctorId={d.id} me="patient" otherName={d.name} /></div> },
              { id: "story", label: "Story and timeline", content: <Story patientId={userId!} doctorId={d.id} /> },
            ]}
          />
        </div>
      )}
    </div>
  );
}
