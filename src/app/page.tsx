import Link from "next/link";
import { SITE, SPECIALIZATIONS } from "@/lib/site";

const STEPS = [
  {
    n: "1",
    title: "Find your doctor",
    text: `Search doctors and hospitals across ${SITE.country} by name, speciality or city, with fees, timings and phone numbers.`,
  },
  {
    n: "2",
    title: "Ask for an appointment",
    text: "Doctors who have joined take requests here. For everyone else, we show you how to reach the clinic directly.",
  },
  {
    n: "3",
    title: "Keep them updated",
    text: "Send readings, a symptom diary, reports and medicine records from home, and message your doctor between visits.",
  },
  {
    n: "4",
    title: "See the whole story",
    text: "Months of messages and readings are turned into a short written account and a timeline you can both read.",
  },
];

export default function Home() {
  return (
    <>
      <section className="border-b border-rule">
        <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr] md:py-20">
          <div>
            <p className="eyebrow">For long-term care across {SITE.country}</p>
            <h1 className="mt-3 text-4xl sm:text-5xl md:text-6xl">
              Your doctor should know how the last month went, <em>before</em> you walk in.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              Diabetes, blood pressure, thyroid, asthma, kidney or heart trouble: conditions that need watching for
              years. {SITE.name} keeps you and your doctor in touch between visits.
            </p>

            <form action="/doctors" className="mt-8 flex max-w-xl flex-col gap-2 sm:flex-row">
              <label htmlFor="q" className="sr-only">
                Search doctors
              </label>
              <input id="q" name="q" className="input" placeholder="Doctor, hospital, speciality or city" />
              <button className="btn btn-primary shrink-0">Search directory</button>
            </form>
          </div>

          <aside className="panel self-start p-5">
            <p className="eyebrow">Are you a doctor or hospital?</p>
            <p className="mt-2 text-ink-2">
              Join to take appointment requests and follow your long-term patients between visits. Listing is free.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/login?as=doctor&mode=join" className="btn">
                Join as a doctor
              </Link>
              <Link href="/login?as=doctor" className="btn btn-quiet">
                Doctor sign in
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="wrap py-14">
        <h2 className="text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="border-t-2 border-ink pt-4">
              <span className="figures text-sm text-ink-3">{s.n}</span>
              <h3 className="mt-1 text-xl">{s.title}</h3>
              <p className="mt-2 text-[0.9375rem] text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap pb-6">
        <h2 className="text-3xl">Browse by speciality</h2>
        <ul className="mt-6 grid grid-cols-2 border-l border-t border-rule sm:grid-cols-3 lg:grid-cols-4">
          {SPECIALIZATIONS.map((s) => (
            <li key={s} className="border-b border-r border-rule">
              <Link
                href={`/doctors?speciality=${encodeURIComponent(s)}`}
                className="block px-4 py-3 text-[0.9375rem] hover:bg-accent-soft"
              >
                {s}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
