import { createClient } from "@supabase/supabase-js";
import { SETTINGS, SITE, adminClient, hello, recipient, remindersReady, sendOnce, siteUrl, when } from "@/lib/server/admin";

/**
 * Called by the browser right after something happens (a request, a confirmation, a new check-up,
 * a prescription, a message). The server checks that the signed-in person really did it, then emails
 * the other person once. Emails never contain medical details: only who, when, and a link to sign in.
 */
const EVENTS = ["request", "decision", "cancel", "checkup", "prescription", "message"] as const;
type Event = (typeof EVENTS)[number];

type Appt = {
  id: string;
  patient_id: string;
  doctor_id: string;
  status: string;
  kind: string;
  preferred_date: string;
  preferred_slot: string;
  confirmed_time: string | null;
  doctor_note: string | null;
};
type Doc = { id: string; user_id: string | null; name: string; clinic_name: string | null; address: string | null; area: string | null; state: string | null; phone: string | null };

const skip = (reason: string) => Response.json({ sent: false, reason });

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const admin = adminClient();
  if (!url || !anon || !admin || !remindersReady()) return skip("email is not set up");

  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const { data: who } = await createClient(url, anon, { auth: { persistSession: false } }).auth.getUser(token);
  const me = who.user?.id;
  if (!me) return Response.json({ error: "Please sign in again." }, { status: 401 });

  let body: { event?: unknown; id?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  const event = body.event as Event;
  const id = String(body.id ?? "");
  if (!EVENTS.includes(event) || !/^[\w-]{1,40}$/.test(id)) return Response.json({ error: "Bad request." }, { status: 400 });

  const base = siteUrl(new URL(request.url).origin);
  const settings = (role: keyof typeof SETTINGS) => base + SETTINGS[role];

  const doctorOf = async (doctorId: string) =>
    (await admin.from("doctors").select("id, user_id, name, clinic_name, address, area, state, phone").eq("id", doctorId).maybeSingle<Doc>()).data;
  const nameOf = async (userId: string) =>
    ((await admin.from("profiles").select("full_name").eq("id", userId).maybeSingle()).data?.full_name as string) || "A patient";
  const place = (d: Doc) => [d.clinic_name, d.address, d.area, d.state].filter(Boolean).join(", ");

  try {
    if (event === "message") {
      const { data: m } = await admin.from("messages").select("patient_id, doctor_id, sender").eq("id", id).maybeSingle();
      if (!m) return skip("not found");
      const d = await doctorOf(m.doctor_id);
      if (!d) return skip("not found");
      const fromPatient = m.sender === "patient";
      if (fromPatient ? m.patient_id !== me : d.user_id !== me) return skip("not yours");
      const to = await recipient(admin, fromPatient ? d.user_id : m.patient_id);
      if (!to) return skip("reminders off");
      const from = fromPatient ? await nameOf(m.patient_id) : d.name;
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
      // At most one message email per conversation, per person, per day.
      const sent = await sendOnce(admin, "message", `${m.patient_id}:${m.doctor_id}:${fromPatient ? "doctor" : "patient"}:${day}`, {
        to: to.email,
        subject: `New message from ${from}`,
        heading: `${from} sent you a message`,
        lines: [hello(to.name), `You have a new message on ${SITE.name}. Sign in to read it and reply.`],
        action: { label: "Read the message", url: fromPatient ? `${base}/doctor/patients/${m.patient_id}` : `${base}/patient/doctors/${m.doctor_id}` },
        settingsUrl: settings(fromPatient ? "doctor" : "patient"),
      });
      return Response.json({ sent });
    }

    if (event === "prescription") {
      const { data: med } = await admin.from("medications").select("id, patient_id, prescribed_by").eq("id", id).maybeSingle();
      if (!med?.prescribed_by) return skip("not found");
      const d = await doctorOf(med.prescribed_by);
      if (!d || d.user_id !== me) return skip("not yours");
      const to = await recipient(admin, med.patient_id);
      if (!to) return skip("reminders off");
      const sent = await sendOnce(admin, "prescription", id, {
        to: to.email,
        subject: `${d.name} added a medicine to your list`,
        heading: "A new medicine was added",
        lines: [hello(to.name), `${d.name} added a medicine to your list on ${SITE.name}. Sign in to see the dose and when to take it, and tick off each dose as you take it.`],
        action: { label: "See my medicines", url: `${base}/patient` },
        settingsUrl: settings("patient"),
      });
      return Response.json({ sent });
    }

    // The rest are about one appointment.
    const { data: a } = await admin.from("appointments").select("*").eq("id", id).maybeSingle<Appt>();
    if (!a) return skip("not found");
    const d = await doctorOf(a.doctor_id);
    if (!d) return skip("not found");
    const byPatient = a.patient_id === me;
    const byDoctor = d.user_id === me;

    if (event === "request" && byPatient && a.kind === "request" && a.status === "pending") {
      const to = await recipient(admin, d.user_id);
      if (!to) return skip("reminders off");
      const patient = await nameOf(a.patient_id);
      const sent = await sendOnce(admin, "request", a.id, {
        to: to.email,
        subject: `New appointment request from ${patient}`,
        heading: "New appointment request",
        lines: [hello(to.name), `${patient} asked for an appointment on ${when(a.preferred_date, null, a.preferred_slot)}.`, "Sign in to confirm a time or decline."],
        action: { label: "Open requests", url: `${base}/doctor` },
        settingsUrl: settings("doctor"),
      });
      return Response.json({ sent });
    }

    if (event === "decision" && byDoctor && a.kind === "request" && (a.status === "confirmed" || a.status === "declined")) {
      const to = await recipient(admin, a.patient_id);
      if (!to) return skip("reminders off");
      const yes = a.status === "confirmed";
      const sent = await sendOnce(admin, "decision", `${a.id}:${a.status}`, {
        to: to.email,
        subject: yes ? `Appointment confirmed with ${d.name}` : `${d.name} could not take your appointment`,
        heading: yes ? "Your appointment is confirmed" : "Your request was declined",
        lines: yes
          ? [
              hello(to.name),
              `${d.name} confirmed your appointment on ${when(a.preferred_date, a.confirmed_time, a.preferred_slot)}.`,
              place(d) ? `Where: ${place(d)}.` : "",
              a.doctor_note ? "Your doctor left you a note. Sign in to read it." : "",
              `You can now message ${d.name} and share your readings between visits.`,
            ].filter(Boolean)
          : [hello(to.name), `${d.name} could not take your appointment request for ${when(a.preferred_date, null, a.preferred_slot)}.`, "You can ask for another date, or find another doctor in the directory."],
        action: yes ? { label: "Open my care", url: `${base}/patient` } : { label: "Find a doctor", url: `${base}/doctors` },
        settingsUrl: settings("patient"),
      });
      return Response.json({ sent });
    }

    if (event === "checkup" && byDoctor && a.kind === "checkup" && a.status === "confirmed") {
      const to = await recipient(admin, a.patient_id);
      if (!to) return skip("reminders off");
      const sent = await sendOnce(admin, "checkup", a.id, {
        to: to.email,
        subject: `Your next check-up with ${d.name}: ${when(a.preferred_date, a.confirmed_time, a.preferred_slot)}`,
        heading: "Your next check-up is booked",
        lines: [
          hello(to.name),
          `${d.name} has set your next check-up for ${when(a.preferred_date, a.confirmed_time, a.preferred_slot)}.`,
          place(d) ? `Where: ${place(d)}.` : "",
          a.doctor_note ? "Your doctor left you a note. Sign in to read it." : "",
          "We will email you a reminder the day before.",
        ].filter(Boolean),
        action: { label: "Open my care", url: `${base}/patient` },
        settingsUrl: settings("patient"),
      });
      return Response.json({ sent });
    }

    if (event === "cancel" && a.status === "cancelled" && (byPatient || byDoctor)) {
      const toUser = byPatient ? d.user_id : a.patient_id;
      const to = await recipient(admin, toUser);
      if (!to) return skip("reminders off");
      const who = byPatient ? await nameOf(a.patient_id) : d.name;
      const sent = await sendOnce(admin, "cancel", a.id, {
        to: to.email,
        subject: `Appointment on ${when(a.preferred_date, null, "")} cancelled`,
        heading: "An appointment was cancelled",
        lines: [hello(to.name), `${who} cancelled the appointment on ${when(a.preferred_date, a.confirmed_time, a.preferred_slot)}.`],
        action: { label: "Open my account", url: byPatient ? `${base}/doctor` : `${base}/patient` },
        settingsUrl: settings(byPatient ? "doctor" : "patient"),
      });
      return Response.json({ sent });
    }

    return skip("nothing to send");
  } catch (e) {
    console.error("Email failed", event, id, e);
    return Response.json({ sent: false, reason: "the email could not be sent" }, { status: 502 });
  }
}
