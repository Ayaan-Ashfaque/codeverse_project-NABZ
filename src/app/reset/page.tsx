"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { db, isConfigured } from "@/lib/supabase";

/** Where the "reset your password" email link lands. */
export default function ResetPage() {
  const [ready, setReady] = useState(false);
  const [waited, setWaited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    // The email link signs the person in briefly; wait for that before showing the form.
    const { data } = db().auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });
    db()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) setReady(true);
      });
    const t = setTimeout(() => setWaited(true), 4000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== String(f.get("again"))) return setError("The two passwords do not match.");
    setBusy(true);
    setError(null);
    const { error } = await db().auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else setDone(true);
  }

  return (
    <div className="wrap max-w-xl py-12">
      <h1 className="text-4xl">Choose a new password</h1>
      {!isConfigured ? (
        <p className="mt-4 text-ink-2">The database is not connected yet.</p>
      ) : done ? (
        <>
          <p className="notice mt-6">Your password has been changed and you are signed in.</p>
          <Link href="/login" className="btn btn-primary mt-5">
            Continue
          </Link>
        </>
      ) : !ready ? (
        <p className="mt-4 text-ink-2">
          {waited ? (
            <>
              This link has expired or was already used.{" "}
              <Link href="/login" className="underline">
                Ask for a new one
              </Link>
              .
            </>
          ) : (
            "Checking your link…"
          )}
        </p>
      ) : (
        <form onSubmit={submit} className="panel mt-6 space-y-4 p-5 sm:p-6">
          <div>
            <label className="label" htmlFor="password">
              New password (8 or more characters)
            </label>
            <input id="password" name="password" type="password" className="input" required minLength={8} autoComplete="new-password" />
          </div>
          <div>
            <label className="label" htmlFor="again">
              Type it again
            </label>
            <input id="again" name="again" type="password" className="input" required minLength={8} autoComplete="new-password" />
          </div>
          {error && <p className="notice notice-warn">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      )}
    </div>
  );
}
