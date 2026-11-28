"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { db, isConfigured } from "@/lib/supabase";
import { SITE, SPECIALIZATIONS, STATES } from "@/lib/site";
import type { Role } from "@/lib/types";

export default function LoginPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { profile, refresh } = useAuth();

  const [as, setAs] = useState<Role>(params.get("as") === "doctor" ? "doctor" : "patient");
  const [joining, setJoining] = useState(params.get("mode") === "join");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  // Only follow "next" links that stay on this site.
  const nextParam = params.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;

  useEffect(() => {
    if (profile) router.replace(profile.role === "doctor" ? "/doctor" : (next ?? "/patient"));
  }, [profile, next, router]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isConfigured) return;
    const f = new FormData(e.currentTarget);
    const text = (name: string) => String(f.get(name) ?? "").trim();
    setBusy(true);
    setError(null);

    if (forgot) {
      const { error } = await db().auth.resetPasswordForEmail(text("email"), { redirectTo: `${window.location.origin}/reset` });
      if (error) setError(error.message);
      else setResetSent(true);
      setBusy(false);
      return;
    }

    if (!joining) {
      const { error } = await db().auth.signInWithPassword({ email: text("email"), password: text("password") });
      if (error) setError(error.message === "Invalid login credentials" ? "That email and password do not match." : error.message);
      else await refresh();
      setBusy(false);
      return;
    }

    const data: Record<string, string> =
      as === "patient"
        ? { role: "patient", full_name: text("full_name"), phone: text("phone"), condition: text("condition") }
        : {
            role: "doctor",
            kind: text("kind"),
            full_name: text("full_name"),
            phone: text("phone"),
            registration_no: text("registration_no"),
            specialization: text("specialization"),
            clinic_name: text("clinic_name"),
            area: text("area"),
            state: text("state"),
            address: text("address"),
          };
    const { data: result, error } = await db().auth.signUp({
      email: text("email"),
      password: text("password"),
      options: { data },
    });
    if (error) setError(error.message);
    else if (result.session) await refresh();
    else setCheckEmail(true);
    setBusy(false);
  }

  if (checkEmail)
    return (
      <div className="wrap max-w-xl py-16">
        <h1 className="text-3xl">Check your email</h1>
        <p className="mt-3 text-ink-2">We sent you a link to confirm your address. Open it, then come back and sign in.</p>
        <button
          className="btn mt-6"
          onClick={() => {
            setCheckEmail(false);
            setJoining(false);
          }}
        >
          Back to sign in
        </button>
      </div>
    );

  const isDoctor = as === "doctor";

  if (forgot)
    return (
      <div className="wrap max-w-xl py-12">
        <h1 className="text-4xl">Forgot your password?</h1>
        {resetSent ? (
          <p className="notice mt-6">If that email has an account, a link to choose a new password is on its way. It can take a few minutes; check your spam folder too.</p>
        ) : (
          <form onSubmit={submit} className="panel mt-6 space-y-4 p-5 sm:p-6">
            <Field name="email" label="The email you signed up with" type="email" required autoComplete="email" />
            {error && <p className="notice notice-warn">{error}</p>}
            <button className="btn btn-primary w-full" disabled={busy || !isConfigured}>
              {busy ? "Please wait…" : "Email me a reset link"}
            </button>
          </form>
        )}
        <button
          type="button"
          className="mt-4 cursor-pointer text-[0.9375rem] text-ink-2 underline"
          onClick={() => {
            setForgot(false);
            setResetSent(false);
            setError(null);
          }}
        >
          Back to sign in
        </button>
      </div>
    );

  return (
    <div className="wrap max-w-2xl py-12">
      <h1 className="text-4xl">{joining ? "Create your account" : "Sign in"}</h1>

      <div role="tablist" aria-label="Account type" className="mt-6 grid grid-cols-2 gap-1 rounded-lg border border-rule bg-surface p-1">
        {(["patient", "doctor"] as Role[]).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={as === r}
            onClick={() => {
              setAs(r);
              setError(null);
            }}
            className={`cursor-pointer rounded-md px-4 py-3 text-left transition-colors ${as === r ? "bg-accent text-accent-ink" : "hover:bg-accent-soft"}`}
          >
            <span className="block font-serif text-xl">{r === "patient" ? "I am a patient" : "Doctor or hospital"}</span>
            <span className={`block text-sm ${as === r ? "opacity-80" : "text-ink-2"}`}>
              {r === "patient" ? "Book, message and share readings" : "Take requests and follow patients"}
            </span>
          </button>
        ))}
      </div>

      {/* The key resets the fields when the account type or mode changes. */}
      <form key={`${as}-${joining}`} onSubmit={submit} className="panel mt-6 space-y-4 p-5 sm:p-6">
        {joining && (
          <>
            {isDoctor && (
              <div>
                <span className="label">Registering as</span>
                <div className="flex gap-5 text-[0.9375rem]">
                  <label className="flex items-center gap-2">
                    <input type="radio" name="kind" value="doctor" defaultChecked /> An individual doctor
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="kind" value="hospital" /> A hospital or clinic
                  </label>
                </div>
              </div>
            )}
            <Field name="full_name" label={isDoctor ? "Name as it should appear (e.g. Dr. A. Sharma, or the hospital's name)" : "Full name"} required maxLength={120} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="phone" label={isDoctor ? "Clinic phone (shown to patients)" : "Mobile number"} type="tel" required pattern="[+0-9 \-]{8,16}" title="8 to 16 digits" />
              {isDoctor ? (
                <Field name="registration_no" label="Medical council registration no." required maxLength={60} />
              ) : (
                <Field name="condition" label="Ongoing condition, if any" placeholder="e.g. Type 2 diabetes" maxLength={200} />
              )}
            </div>
            {isDoctor && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="specialization">
                      Main speciality
                    </label>
                    <select id="specialization" name="specialization" className="input" required defaultValue="">
                      <option value="" disabled>
                        Choose one
                      </option>
                      {SPECIALIZATIONS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="state">
                      State
                    </label>
                    <select id="state" name="state" className="input" required defaultValue="">
                      <option value="" disabled>
                        Choose one
                      </option>
                      {STATES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <Field name="area" label="City and area" required maxLength={80} />
                <Field name="clinic_name" label="Clinic or hospital name" maxLength={160} />
                <Field name="address" label="Full address" required maxLength={300} />
                <p className="text-sm text-ink-3">
                  These details are kept on record and shown on your public listing. You can add timings and more after signing in.
                </p>
              </>
            )}
            <hr className="border-rule" />
          </>
        )}

        <Field name="email" label="Email" type="email" required autoComplete="email" />
        <Field
          name="password"
          label={joining ? "Choose a password (8 or more characters)" : "Password"}
          type="password"
          required
          minLength={joining ? 8 : undefined}
          autoComplete={joining ? "new-password" : "current-password"}
        />

        {joining && (
          <label className="flex items-start gap-2.5 text-sm text-ink-2">
            <input type="checkbox" required className="mt-1" />
            <span>
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="underline">
                terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="underline">
                privacy notice
              </Link>
              {isDoctor
                ? ", and confirm that these details are true."
                : ". I understand that doctors who confirm an appointment with me can see the health record I keep here, and that the AI-written story is produced by sending that record, without my name, to Google Gemini."}
            </span>
          </label>
        )}

        {error && <p className="notice notice-warn">{error}</p>}
        {!isConfigured && <p className="notice notice-warn">Sign-in is switched off until the database is connected.</p>}

        <button className="btn btn-primary w-full" disabled={busy || !isConfigured}>
          {busy ? "Please wait…" : joining ? (isDoctor ? "Create doctor account" : "Create patient account") : `Sign in as ${isDoctor ? "doctor or hospital" : "patient"}`}
        </button>
      </form>

      {!joining && (
        <p className="mt-4 text-[0.9375rem]">
          <button
            type="button"
            className="cursor-pointer text-ink-2 underline"
            onClick={() => {
              setForgot(true);
              setError(null);
            }}
          >
            Forgot your password?
          </button>
        </p>
      )}

      <p className="mt-2 text-[0.9375rem] text-ink-2">
        {joining ? "Already have an account?" : `New to ${SITE.name}?`}{" "}
        <button
          type="button"
          className="cursor-pointer underline"
          onClick={() => {
            setJoining(!joining);
            setError(null);
          }}
        >
          {joining ? "Sign in" : isDoctor ? "Join as a doctor or hospital" : "Create a patient account"}
        </button>
      </p>
    </div>
  );
}

function Field({ name, label, ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} className="input" {...rest} />
    </div>
  );
}
