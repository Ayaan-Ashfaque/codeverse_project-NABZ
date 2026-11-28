// Checks that the keys in .env.local work and that the whole patient-doctor flow runs on the real database.
// Run with:  npm run check          (quick: connection, tables, storage, Gemini key)
//            npm run check -- --full (also creates a test patient and doctor and walks through everything)
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const gemini = process.env.GEMINI_API_KEY;
const full = process.argv.includes("--full");

let failed = 0;
const ok = (m) => console.log("  OK    " + m);
const bad = (m, hint) => {
  failed++;
  console.log("  FAIL  " + m + (hint ? "\n        -> " + hint : ""));
};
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
  await step("doctor confirms", async () => must(await D.from("appointments").update({ status: "confirmed", confirmed_time: "10 am" }).eq("id", appt.id).select().single()));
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
