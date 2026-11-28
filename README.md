# Nabz

**Stay in touch with your doctor between visits.**

Nabz (Hindi/Urdu for *pulse*) connects patients with long-term conditions (diabetes, blood pressure, thyroid, kidney and heart disease) to their doctors across India. Patients log readings, symptoms, medicines and reports from home; doctors follow them between visits; and an AI-written story and timeline sums up the months in between before each follow-up.

**Live:** https://nabz-snowy.vercel.app

---

## The problem

A patient with a chronic illness sees their doctor for ten minutes every few months. What happened in between (the high sugar readings, the missed doses, the bad week) is mostly forgotten by the time they walk in. Doctors decide on one clinic reading and a vague memory.

## What Nabz does

### For patients
- **Find a doctor** by name, speciality, city or state. Doctors who have joined take requests on the site; for everyone else the listing shows how to reach the clinic directly.
- **Request an appointment** and see it confirmed, with the time and a note from the doctor.
- **Keep the doctor updated**: blood sugar, blood pressure, pulse, weight, temperature and oxygen readings (with charts); a daily symptom diary with pain score; reports and photos; and a medicine list with a tick for every dose taken.
- **Message the doctor** once an appointment is confirmed (live chat).
- **See the last visit and the next check-up** for each doctor.

### For doctors
- **Confirm or decline requests**, add a time and a note.
- **Follow each patient between visits**: readings as charts, the dated diary, uploaded reports, and which doses were taken.
- **Prescribe** from the patient's page; the medicine appears in the patient's tracker.
- **Set the next check-up** (quick picks: 2 weeks, 1, 3 or 6 months). It becomes a confirmed appointment the patient sees straight away.
- **See every patient's last visit and next check-up** at a glance.

### The AI story
Gemini reads the last 180 days (readings, diary, medicines, report titles and messages) and writes a short, plain account, a visual timeline grouped by month, and a list of points to raise at the next visit. The patient's name is never sent, and the AI is told only to describe: no diagnosis, no medicine advice.

### Email reminders (optional)
When set up, the site emails people when something happens (a new request, a confirmation, a new check-up date, a new medicine, a message) and sends a reminder the day before each visit plus each doctor's list for tomorrow. Emails never contain medical details, and everyone can switch them off.

---

## Privacy and safety

- **A doctor sees a patient's records only after confirming an appointment with them.** Before that, only the name, phone number and condition are visible.
- These rules are **enforced inside the database** (Postgres row-level security), not just hidden in the interface. Another patient or an unconnected doctor cannot read someone's readings, messages or files even by calling the database directly.
- Uploaded files are private; links to open them expire after two minutes.
- Doctors cannot mark themselves as verified.
- Nabz is not an emergency service. In an emergency, call 108.

---

## Built with

| | |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Database, sign-in, file storage, live chat | Supabase (Postgres with row-level security, Auth, Storage, Realtime) |
| AI story | Google Gemini API (structured JSON output, automatic fallback between models) |
| 3D models on the home page | Google `<model-viewer>`, loaded only after the page appears |
| Email | Any SMTP account via Nodemailer (Gmail by default) |
| Hosting | Vercel (Mumbai region), with a daily scheduled job for reminders |

---

## Run it on your own computer

You need Node.js 24 and a free Supabase project.

1. Install: `npm install`
2. Copy `.env.example` to `.env.local` and fill in at least the Supabase URL, the Supabase anon (publishable) key, and a Gemini API key.
3. In Supabase → SQL Editor, paste and run [`supabase/schema.sql`](supabase/schema.sql). It creates every table, rule and storage bucket, and is safe to run again after updates.
4. Supabase → Authentication → Sign In / Providers → Email: switch off *Confirm email* while testing.
5. Start it: `npm run dev`, then open http://localhost:3000.

### Self-check

```
npm run check                      # keys, database, rules, Gemini, email set-up
npm run check -- --full            # with the site running: creates test accounts and walks through
                                   # booking, chat, readings, check-up, prescribing, uploads, the AI story
npm run check -- --send-test-email # sends a test email to your own SMTP address
```

The full check creates three `nabz-test-…` accounts; delete them afterwards in Supabase → Authentication → Users.

---

## Project layout

```
src/app/                 pages (home, directory, login, patient, doctor) and API routes
src/app/api/summary      writes the AI story with Gemini
src/app/api/notify       sends an email when something happens
src/app/api/daily        daily job: reminders, doctors' lists, keeps the database awake
src/components/          charts, chat, readings, diary, medicines, reports, story
src/components/landing/  the home page, the live demo and the 3D models
supabase/schema.sql      the whole database, including who may see what
scripts/check-setup.mjs  the self-check
```

---

## Credits

3D models: Heart, Kidneys and Brain by Poly by Google; Skeleton by VR art studio. Licensed CC-BY, via [Poly Pizza](https://poly.pizza).

Built by Ayaan Ashfaque and Aakriti.
