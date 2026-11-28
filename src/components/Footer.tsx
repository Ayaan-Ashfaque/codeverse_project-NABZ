import Link from "next/link";
import { SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-rule">
      <div className="wrap flex flex-col gap-3 py-8 text-sm text-ink-2 sm:flex-row sm:justify-between">
        <p className="max-w-xl">
          {SITE.name} helps patients and doctors in {SITE.country} stay in touch. It is not an emergency service and does
          not replace a visit to your doctor. In an emergency call <span className="figures">108</span>.
        </p>
        <nav className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/doctors" className="hover:underline">
            Directory
          </Link>
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
          <Link href="/terms" className="hover:underline">
            Terms
          </Link>
          <Link href="/login?as=doctor&mode=join" className="hover:underline">
            For doctors
          </Link>
        </nav>
      </div>
    </footer>
  );
}
