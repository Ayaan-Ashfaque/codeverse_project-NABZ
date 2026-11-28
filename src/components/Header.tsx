"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { SITE } from "@/lib/site";
import { isConfigured } from "@/lib/supabase";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  const { loading, profile, signOut } = useAuth();
  const router = useRouter();
  const home = profile?.role === "doctor" ? "/doctor" : "/patient";

  return (
    <header className="border-b border-rule bg-surface">
      {!isConfigured && (
        <p className="notice notice-warn text-center">
          Setup is not finished: the database is not connected yet, so sign-in and the directory are switched off.
        </p>
      )}
      <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
        <Link href="/" className="flex items-baseline gap-2 no-underline">
          <span className="font-serif text-2xl font-semibold tracking-tight">{SITE.name}</span>
          <span className="eyebrow hidden sm:inline">{SITE.country}</span>
        </Link>

        <nav className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem]">
          <Link href="/doctors" className="hover:underline">
            Find a doctor
          </Link>
          {loading ? null : profile ? (
            <>
              <Link href={home} className="hover:underline">
                {profile.role === "doctor" ? "My practice" : "My care"}
              </Link>
              <button
                type="button"
                className="cursor-pointer text-ink-2 hover:underline"
                onClick={async () => {
                  await signOut();
                  router.push("/");
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link href="/login" className="btn btn-sm btn-primary">
              Sign in
            </Link>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
