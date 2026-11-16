import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="wrap max-w-3xl py-12">
      <p className="eyebrow">Privacy</p>
      <h1 className="mt-2 text-4xl">What {SITE.name} does with your information</h1>
      <p className="mt-3 text-ink-2">Written in plain language. Last updated November 2026.</p>

      <div className="mt-8 space-y-8 [&_h2]:text-2xl [&_li]:mt-1.5 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <section>
          <h2>What we store</h2>
          <ul>
            <li>
              <strong className="font-medium">Patients:</strong> your name, email, phone number and, if you choose to give them, your date of birth, gender, blood group, ongoing condition and emergency contact.
            </li>
            <li>
              <strong className="font-medium">Your health record:</strong> the readings, diary entries, medicines, dose ticks, reports and photos you add, your appointment requests, and your messages with your doctors.
            </li>
            <li>
              <strong className="font-medium">Doctors and hospitals:</strong> the details you enter for your listing, including your registration number. These are shown publicly in the directory.
            </li>
          </ul>
        </section>

        <section>
          <h2>Who can see a patient&rsquo;s record</h2>
          <ul>
            <li>You.</li>
            <li>Every doctor on {SITE.name} who has confirmed an appointment with you. They can see your whole record, not only what you added after meeting them.</li>
            <li>A doctor you have asked for an appointment, before they confirm, sees only your name, phone number and condition, and what you wrote in the request.</li>
            <li>Nobody else: not other patients, not other doctors, not visitors. These limits are enforced in the database itself.</li>
            <li>The people who run {SITE.name} can technically reach the database to keep the service working. They do not read records as a matter of routine.</li>
          </ul>
        </section>

        <section>
          <h2>The AI-written story</h2>
          <p>
            When you or your doctor press &ldquo;Write the story&rdquo;, your condition, age, gender, readings, diary, medicines, report titles, appointment notes and messages with that doctor are sent to Google&rsquo;s Gemini service, which writes the summary and timeline. Your name, phone number and email are not sent, and uploaded files are not sent.
          </p>
          <p>Nothing is sent to Gemini unless that button is pressed. Google handles what it receives under its own terms for the Gemini API.</p>
        </section>

        <section>
          <h2>Doctors listed from public sources</h2>
          <p>
            Some listings are collected from publicly available sources and are marked as such. If a listing about you is wrong, or you want it removed, tell us and we will correct or remove it. You can also{" "}
            <Link href="/login?as=doctor&mode=join" className="underline">
              join
            </Link>{" "}
            and manage your own listing.
          </p>
        </section>

        <section>
          <h2>Your choices</h2>
          <ul>
            <li>You can delete any reading, diary entry or report you added, and edit your details, at any time.</li>
            <li>You can ask us to delete your account and everything in it.</li>
            <li>We do not sell your information or show you advertising based on it.</li>
          </ul>
        </section>

        <section>
          <h2>Where it is kept</h2>
          <p>The database and files are hosted with Supabase and the website with Vercel. Uploaded files are private and are opened through links that expire after two minutes.</p>
        </section>
      </div>
    </article>
  );
}
