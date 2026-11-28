# Nabz

A website for Bhopal that connects patients with long-term illnesses to their doctors, and doubles as a directory of doctors in the city.

- **Patients** find a doctor, request an appointment, and then keep their doctor updated between visits: readings (sugar, blood pressure, weight…), a symptom diary, reports and photos, and medicine doses taken. They can message their doctor.
- **Doctors and hospitals** who join take appointment requests, follow their patients' records, prescribe medicines, and reply to messages.
- **Doctors who have not joined** are still listed with their public contact details, so patients can call the clinic directly.
- **Gemini** turns a patient's record and messages into a short written account and a visual timeline.

## Files to read

| File | What it is |
|---|---|
| `CLAUDE.md` | Instructions for Claude when working in this repo |
| `supabase/schema.sql` | The whole database, including who can see what |

## Run it on your computer

```
npm install
npm run dev
```

Then open http://localhost:3000. Without keys in `.env.local` (see `.env.example`) the site opens but sign-in and the directory are switched off.

Stack: Next.js 16, TypeScript, Tailwind CSS 4, Supabase, Gemini API, Vercel.
