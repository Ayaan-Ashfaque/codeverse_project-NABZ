import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { SETTINGS, adminClient, hello, recipient, remindersReady, sendOnce, siteUrl, when } from "@/lib/server/admin";
import { formatDate } from "@/lib/site";

/**
 * Runs once a day (see vercel.json, 08:00 India time):
 * 1. touches the database so the free Supabase project is not paused for being idle;
 * 2. emails each patient the day before a confirmed appointment or check-up;
 * 3. emails each doctor tomorrow's list, plus how many requests are waiting.
 * Each email is sent once (see email_log), so running it twice is harmless.
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Not allowed." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return Response.json({ ok: true, connected: false });
  const { error } = await createClient(url, anon, { auth: { persistSession: false } }).from("doctors").select("id", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 500 });

  const admin = adminClient();
  if (!admin || !remindersReady()) return Response.json({ ok: true, reminders: "not set up" });

  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + 86_400_000));
  const base = siteUrl(new URL(request.url).origin);
  let patients = 0;
  let doctors = 0;
  const failures: string[] = [];

  const { data: appts } = await admin
    .from("appointments")
    .select("id, patient_id, doctor_id, kind, preferred_date, preferred_slot, confirmed_time, doctor:doctors(id, user_id, name, clinic_name, address, area, state)")
    .eq("status", "confirmed")
    .eq("preferred_date", tomorrow);
  type Row = {
    id: string;
    patient_id: string;
    doctor_id: string;
    kind: string;
    preferred_date: string;
    preferred_slot: string;
    confirmed_time: string | null;
    doctor: { id: string; user_id: string | null; name: string; clinic_name: string | null; address: string | null; area: string | null; state: string | null } | null;
  };
  const rows = (appts ?? []) as unknown as Row[];

  const names = new Map<string, string>();
  if (rows.length) {
    const { data: ps } = await admin.from("profiles").select("id, full_name").in("id", [...new Set(rows.map((r) => r.patient_id))]);
    for (const p of ps ?? []) names.set(p.id, p.full_name || "A patient");
  }

  // 1. Patients: reminder for tomorrow.
  for (const r of rows) {
    if (!r.doctor) continue;
    try {
      const to = await recipient(admin, r.patient_id);
      if (!to) continue;
      const where = [r.doctor.clinic_name, r.doctor.address, r.doctor.area, r.doctor.state].filter(Boolean).join(", ");
      const what = r.kind === "checkup" ? "check-up" : "appointment";
      const sent = await sendOnce(admin, "reminder", r.id, {
        to: to.email,
        subject: `Reminder: your ${what} with ${r.doctor.name} is tomorrow`,
        heading: `Your ${what} is tomorrow`,
        lines: [
          hello(to.name),
          `This is a reminder of your ${what} with ${r.doctor.name} on ${when(r.preferred_date, r.confirmed_time, r.preferred_slot)}.`,
          where ? `Where: ${where}.` : "",
          "Take your latest reports and your medicines (or their strips) with you. If you cannot go, please cancel from your account so the doctor knows.",
        ].filter(Boolean),
        action: { label: "Open my care", url: `${base}/patient` },
        settingsUrl: base + SETTINGS.patient,
      });
      if (sent) patients++;
    } catch {
      failures.push(`reminder ${r.id}`);
    }
  }

  // 2. Doctors: tomorrow's list and waiting requests.
  const { data: pending } = await admin.from("appointments").select("doctor_id").eq("status", "pending");
  const waiting = new Map<string, number>();
  for (const p of pending ?? []) waiting.set(p.doctor_id, (waiting.get(p.doctor_id) ?? 0) + 1);

  const byDoctor = new Map<string, Row[]>();
  for (const r of rows) byDoctor.set(r.doctor_id, [...(byDoctor.get(r.doctor_id) ?? []), r]);
  const doctorIds = new Set([...byDoctor.keys(), ...waiting.keys()]);
  if (doctorIds.size) {
    const { data: ds } = await admin.from("doctors").select("id, user_id, name").in("id", [...doctorIds]);
    for (const d of ds ?? []) {
      const list = byDoctor.get(d.id) ?? [];
      const open = waiting.get(d.id) ?? 0;
      try {
        const to = await recipient(admin, d.user_id);
        if (!to) continue;
        const lines = [hello(to.name)];
        if (list.length) {
          lines.push(`Tomorrow, ${formatDate(tomorrow)}, you have ${list.length} ${list.length === 1 ? "patient" : "patients"} booked:`);
          for (const r of list) lines.push(`• ${names.get(r.patient_id) ?? "A patient"}: ${r.confirmed_time || r.preferred_slot.toLowerCase()}${r.kind === "checkup" ? " (check-up)" : ""}`);
        }
        if (open) lines.push(`${open} appointment ${open === 1 ? "request is" : "requests are"} waiting for your answer.`);
        const sent = await sendOnce(admin, "agenda", `${d.id}:${tomorrow}`, {
          to: to.email,
          subject: list.length ? `Tomorrow: ${list.length} ${list.length === 1 ? "patient" : "patients"}` : `${open} appointment ${open === 1 ? "request" : "requests"} waiting`,
          heading: list.length ? "Your list for tomorrow" : "Requests waiting for you",
          lines,
          action: { label: "Open my practice", url: `${base}/doctor` },
          settingsUrl: base + SETTINGS.doctor,
        });
        if (sent) doctors++;
      } catch {
        failures.push(`agenda ${d.id}`);
      }
    }
  }

  return Response.json({ ok: true, date: tomorrow, patientReminders: patients, doctorEmails: doctors, failures });
}
