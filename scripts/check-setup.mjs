// Checks that the keys in .env.local work and that the whole patient-doctor flow runs on the real database.
// Run with:  npm run check                    (quick: connection, tables, Gemini key, email set-up)
//            npm run check -- --send-test-email (also emails a test message to your own SMTP_USER address)
//            npm run check -- --full          (also creates a test patient and doctor and walks through everything)
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const gemini = process.env.GEMINI_API_KEY;
const full = process.argv.includes("--full");
const sendTest = process.argv.includes("--send-test-email");
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;

let failed = 0;
const ok = (m) => console.log("  OK    " + m);
const bad = (m, hint) => {
  failed++;
  console.log("  FAIL  " + m + (hint ? "\n        -> " + hint : ""));
};
const warn = (m, hint) => console.log("  WAIT  " + m + (hint ? "\n        -> " + hint : ""));
const step = async (name, fn, hint) => {
  try {
    const r = await fn();
    ok(name);
    return r;
  } catch (e) {
    bad(`${name}: ${e.message ?? e}`, hint);
    return null;
  }
};
const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

console.log("\nKeys in .env.local");
if (!url || !url.startsWith("https://")) bad("NEXT_PUBLIC_SUPABASE_URL is missing", "Paste the Project URL from Supabase.");
else ok("Supabase URL is set");
if (!anon) bad("NEXT_PUBLIC_SUPABASE_ANON_KEY is missing", "Paste the anon / publishable key from Supabase.");
else ok("Supabase key is set");
if (!gemini) bad("GEMINI_API_KEY is missing", "Paste the key from Google AI Studio.");
else ok("Gemini key is set");
if (!url || !anon) process.exit(1);

const client = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });

console.log("\nDatabase");
const pub = client();
await step("directory table can be read", async () => must(await pub.from("doctors").select("id").limit(1)), "Run supabase/schema.sql in the Supabase SQL Editor.");
await step(
  "private tables are closed to visitors",
  async () => {
    const { data, error } = await pub.from("vitals").select("id").limit(1);
    if (!error && data) throw new Error("visitors were allowed to query readings");
  },
  "Re-run supabase/schema.sql.",
);

console.log("\nGemini");
if (gemini) {
  // Same order as src/app/api/summary/route.ts: passes if any model answers.
  const models = [...new Set([process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-3-flash-preview", "gemini-flash-lite-latest"].filter(Boolean))];
  await step(
    `a Gemini model answers (tries ${models.join(", ")})`,
    async () => {
      const errors = [];
      for (const m of models) {
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": gemini },
            body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }] }),
            signal: AbortSignal.timeout(30000),
          });
          if (res.ok) return console.log(`        (answered by ${m})`);
          errors.push(`${m}: HTTP ${res.status}`);
        } catch {
          errors.push(`${m}: no answer in 30 s`);
        }
      }
      throw new Error(errors.join("; "));
    },
    "Check the key, or set GEMINI_MODEL in .env.local to a model listed in Google AI Studio.",
  );
}

console.log("\nEmail reminders (optional: the site works without them)");
if (!service) warn("SUPABASE_SERVICE_ROLE_KEY is not set, so no emails are sent", "Supabase → Project Settings → API Keys → the secret (service_role) key. Server only: never share it.");
else
  await step(
    "the server key works and the email log table exists",
    async () => must(await createClient(url, service, { auth: { persistSession: false } }).from("email_log").select("id").limit(1)),
    "Check the key, and re-run supabase/schema.sql (it adds the email_log table).",
  );
if (!smtpUser || !smtpPass) warn("SMTP_USER / SMTP_PASS are not set, so no emails are sent", "Use a Gmail address and a Gmail app password.");
else {
  const nodemailer = (await import("nodemailer")).default;
  const port = Number(process.env.SMTP_PORT || 465);
  const mailer = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port, secure: port === 465, auth: { user: smtpUser, pass: smtpPass } });
  await step("the email account accepts the login", async () => mailer.verify(), "For Gmail, SMTP_PASS must be an app password (16 letters), not your normal password.");
  if (sendTest)
    await step(`a test email was sent to ${smtpUser}`, async () =>
      mailer.sendMail({ from: process.env.EMAIL_FROM || `Nabz <${smtpUser}>`, to: smtpUser, subject: "Nabz test email", text: "If you can read this, email reminders are working." }),
    );
}

if (full) {
  console.log("\nFull walk-through with a test patient and a test doctor");
  const stamp = Date.now();
  const password = "Test-" + crypto.randomUUID();
  const P = client();
  const D = client();
  const X = client();

  const signUp = async (c, email, data) => {
    const r = must(await c.auth.signUp({ email, password, options: { data } }));
    if (!r.session) throw new Error('no session returned. Turn off "Confirm email" in Supabase → Authentication → Sign In / Providers → Email');
    return r.user.id;
  };
  const pid = await step("patient signs up", () => signUp(P, `nabz-test-patient-${stamp}@example.com`, { role: "patient", full_name: "Test Patient (delete me)", condition: "Test condition" }));
  const duid = await step("doctor signs up", () =>
    signUp(D, `nabz-test-doctor-${stamp}@example.com`, { role: "doctor", full_name: "ZZ Test Doctor (delete me)", specialization: "General Physician", registration_no: "TEST", phone: "0000000000", area: "Test", state: "Madhya Pradesh", address: "Test" }),
  );
  await step("a second patient signs up (the outsider)", () => signUp(X, `nabz-test-outsider-${stamp}@example.com`, { role: "patient", full_name: "Test Outsider (delete me)" }));
  if (!pid || !duid) {
    console.log("\nStopped: sign-up did not work, so the rest cannot run.\n");
    process.exit(1);
  }
  // The test addresses are not real, so switch their emails off.
  await P.from("profiles").update({ email_reminders: false }).eq("id", pid);
  await D.from("profiles").update({ email_reminders: false }).eq("id", duid);

  await step("patient profile was created automatically", async () => {
    if (!must(await P.from("profiles").select("role").eq("id", pid).maybeSingle())) throw new Error("no profile row");
  });
  const doc = await step("doctor listing was created automatically", async () => {
    const d = must(await D.from("doctors").select("id").eq("user_id", duid).maybeSingle());
    if (!d) throw new Error("no listing row");
    return d;
  });
  if (!doc) process.exit(1);
  const did = doc.id;

  const appt = await step("patient requests an appointment", async () =>
    must(await P.from("appointments").insert({ patient_id: pid, doctor_id: did, preferred_date: new Date().toISOString().slice(0, 10), reason: "Test request" }).select().single()),
  );
  await step("chat is closed before the doctor confirms", async () => {
    const { error } = await P.from("messages").insert({ patient_id: pid, doctor_id: did, sender: "patient", body: "too early" });
    if (!error) throw new Error("message was allowed");
  });
  await step("doctor sees the request with the patient's name", async () => {
    const rows = must(await D.from("appointments").select("*, patient:profiles(full_name)").eq("doctor_id", did));
    if (!rows[0]?.patient?.full_name) throw new Error("patient name not visible");
  });
  await step("a patient cannot confirm their own request", async () => {
    const { error } = await P.from("appointments").insert({ patient_id: pid, doctor_id: did, preferred_date: new Date().toISOString().slice(0, 10), status: "confirmed" });
    if (!error) throw new Error("a self-confirmed appointment was allowed");
  });
  await step("doctor confirms", async () => must(await D.from("appointments").update({ status: "confirmed", confirmed_time: "10 am" }).eq("id", appt.id).select().single()));
  const checkup = await step("doctor sets the next check-up", async () =>
    must(
      await D.from("appointments")
        .insert({ patient_id: pid, doctor_id: did, kind: "checkup", status: "confirmed", preferred_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), confirmed_time: "11 am", reason: "Follow-up check-up" })
        .select()
        .single(),
    ),
  );
  await step("patient sees the check-up", async () => {
    const rows = must(await P.from("appointments").select("kind").eq("patient_id", pid).eq("kind", "checkup"));
    if (rows.length !== 1) throw new Error("check-up not visible to the patient");
  });
  await step("patient sends a message", async () => must(await P.from("messages").insert({ patient_id: pid, doctor_id: did, sender: "patient", body: "My sugar was high this week." }).select().single()));
  await step("doctor replies", async () => must(await D.from("messages").insert({ patient_id: pid, doctor_id: did, sender: "doctor", body: "Keep logging it daily and we will review." }).select().single()));
  await step("patient adds readings", async () =>
    must(
      await P.from("vitals").insert(
        [182, 171, 160, 149].map((value, i) => ({ patient_id: pid, kind: "sugar_fasting", value, recorded_at: new Date(Date.now() - (4 - i) * 86400000).toISOString() })),
      ),
    ),
  );
  await step("patient writes a diary entry", async () => must(await P.from("diary_entries").insert({ patient_id: pid, feeling: 3, pain: 1, symptoms: "Tired in the afternoon" })));
  const med = await step("doctor prescribes a medicine", async () => must(await D.from("medications").insert({ patient_id: pid, prescribed_by: did, name: "Test medicine", times_per_day: 2 }).select().single()));
  if (med) await step("patient ticks off a dose", async () => must(await P.from("med_logs").insert({ medication_id: med.id, patient_id: pid, slot: 1 })));
  const path = `${pid}/test-${stamp}.txt`;
  await step("patient uploads a file", async () => {
    must(await P.storage.from("reports").upload(path, new Blob(["test file"], { type: "text/plain" })));
    must(await P.from("reports").insert({ patient_id: pid, title: "Test report", storage_path: path }));
  });
  await step("doctor can open the file", async () => must(await D.storage.from("reports").createSignedUrl(path, 60)));
  await step("doctor can read the readings", async () => {
    if (must(await D.from("vitals").select("id").eq("patient_id", pid)).length !== 4) throw new Error("expected 4 readings");
  });
  await step("an outsider sees none of it", async () => {
    const seen = [
      must(await X.from("vitals").select("id").eq("patient_id", pid)).length,
      must(await X.from("messages").select("id").eq("patient_id", pid)).length,
      must(await X.from("reports").select("id").eq("patient_id", pid)).length,
      must(await X.from("appointments").select("id").eq("patient_id", pid)).length,
    ];
    if (seen.some((n) => n > 0)) throw new Error("outsider could read: " + seen.join(","));
    const { data } = await X.storage.from("reports").createSignedUrl(path, 60);
    if (data?.signedUrl) throw new Error("outsider could open the file");
  });

  const site = process.env.CHECK_SITE_URL || "http://localhost:3000";
  await step(
    `the AI story is written (needs the site running at ${site})`,
    async () => {
      const token = (await D.auth.getSession()).data.session.access_token;
      const res = await fetch(`${site}/api/summary`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ patientId: pid, doctorId: did }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      console.log(`        headline: ${json.summary.content.headline}`);
      console.log(`        timeline moments: ${json.summary.content.timeline.length}`);
    },
    "Start the site first with: npm run dev",
  );

  if (checkup)
    await step(`the email route answers (needs the site running at ${site})`, async () => {
      const token = (await D.auth.getSession()).data.session.access_token;
      const res = await fetch(`${site}/api/notify`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ event: "checkup", id: checkup.id }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? json.reason ?? `HTTP ${res.status}`);
      console.log(`        ${json.sent ? "sent" : "not sent: " + json.reason} (test accounts have emails switched off)`);
    });
  await step(`the daily reminder job runs (needs the site running at ${site})`, async () => {
    const res = await fetch(`${site}/api/daily`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    console.log(`        ${json.reminders === "not set up" ? "reminders not set up yet" : `${json.patientReminders} patient reminders, ${json.doctorEmails} doctor emails sent`}`);
  });

  // Tidy up what can be removed from here. The three test accounts themselves must be deleted in the dashboard.
  await P.storage.from("reports").remove([path]);
  await P.from("reports").delete().eq("patient_id", pid);
  await P.from("vitals").delete().eq("patient_id", pid);
  await P.from("diary_entries").delete().eq("patient_id", pid);
  await D.from("doctors").update({ accepts_bookings: false }).eq("id", did);
  console.log('\n  Now delete the 3 test accounts: Supabase → Authentication → Users → tick the "nabz-test-..." rows → Delete.');
  console.log('  Then Table Editor → doctors → delete the "ZZ Test Doctor (delete me)" row if it is still there.');
}

console.log(failed ? `\n${failed} check(s) failed.\n` : "\nEverything passed.\n");
process.exit(failed ? 1 : 0);
