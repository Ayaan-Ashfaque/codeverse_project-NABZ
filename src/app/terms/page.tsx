import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <article className="wrap max-w-3xl py-12">
      <p className="eyebrow">Terms of use</p>
      <h1 className="mt-2 text-4xl">The rules for using {SITE.name}</h1>
      <p className="mt-3 text-ink-2">Written in plain language. Last updated November 2026.</p>

      <div className="mt-8 space-y-8 [&_h2]:text-2xl [&_li]:mt-1.5 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <section>
          <h2>What {SITE.name} is</h2>
          <p>
            {SITE.name} is a directory of doctors in {SITE.country} and a way for patients and doctors to stay in touch between visits. It is a communication tool. It does not provide medical care, diagnosis or treatment itself.
          </p>
        </section>

        <section>
          <h2>Not for emergencies</h2>
          <p>
            Doctors may not see messages or readings straight away. If you are seriously unwell, call <span className="figures">108</span> or go to the nearest hospital. Do not wait for a reply here.
          </p>
        </section>

        <section>
          <h2>Directory details</h2>
          <ul>
            <li>Fees, timings and phone numbers can change. Listings not marked &ldquo;Verified&rdquo; have not been checked by us. Confirm with the clinic before you travel.</li>
            <li>A listing is not a recommendation. Choosing a doctor is your decision.</li>
          </ul>
        </section>

        <section>
          <h2>For patients</h2>
          <ul>
            <li>Enter your own information, as accurately as you can. Your doctor may rely on it.</li>
            <li>An appointment request is only a request until the doctor confirms it. Fees are paid to the clinic, not through this site.</li>
            <li>Do not change or stop a medicine because of something you read here. Ask your doctor.</li>
          </ul>
        </section>

        <section>
          <h2>For doctors and hospitals</h2>
          <ul>
            <li>You must be a registered medical practitioner, or represent a real clinic or hospital, and the details you enter must be true. We may ask for proof and may remove listings that we cannot verify.</li>
            <li>What you tell a patient through this site is your professional responsibility, exactly as it would be in your clinic.</li>
            <li>Patient information you see here is confidential. Use it only to care for that patient.</li>
          </ul>
        </section>

        <section>
          <h2>The AI-written story</h2>
          <p>
            The story and timeline are written by an AI model from the record. They can leave things out or get details wrong, and they are not medical advice. Always check them against the actual readings and messages.
          </p>
        </section>

        <section>
          <h2>Misuse</h2>
          <p>Accounts used to impersonate someone, harass others, advertise, or collect other people&rsquo;s information will be removed.</p>
        </section>
      </div>
    </article>
  );
}
