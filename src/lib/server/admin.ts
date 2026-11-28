import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SITE, formatDate } from "@/lib/site";
import { emailReady, sendMail, type Mail } from "./email";

/**
 * A database client with full access, used only on the server to look up who should get an email.
 * Needs SUPABASE_SERVICE_ROLE_KEY (Supabase → Project Settings → API Keys → secret / service_role key).
 * Never send this key to the browser.
 */
export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function remindersReady() {
  return emailReady() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** The address and name to email, or null if the person switched reminders off. */
export async function recipient(admin: SupabaseClient, userId: string | null) {
  if (!userId) return null;
  const { data: profile } = await admin.from("profiles").select("full_name, email_reminders").eq("id", userId).maybeSingle();
  if (profile && profile.email_reminders === false) return null;
  const { data } = await admin.auth.admin.getUserById(userId);
  const email = data.user?.email;
  return email ? { email, name: (profile?.full_name as string) || "" } : null;
}

/**
 * Sends an email at most once per (kind, ref). The log row is written first; if sending fails it is
 * removed again so a later attempt can retry.
 */
export async function sendOnce(admin: SupabaseClient, kind: string, ref: string, mail: Mail) {
  const { error } = await admin.from("email_log").insert({ kind, ref });
  if (error) return false; // already sent (unique kind + ref), or the log table is missing
  try {
    await sendMail(mail);
    return true;
  } catch (e) {
    await admin.from("email_log").delete().eq("kind", kind).eq("ref", ref);
    throw e;
  }
}

export function siteUrl(fallback?: string) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return fallback ?? "http://localhost:3000";
}

/** "12 Dec 2026, 10:30 am" or "12 Dec 2026, morning". */
export function when(date: string, time: string | null, slot: string) {
  const t = time || (slot && slot !== "Any time" ? slot.toLowerCase() : "");
  return t ? `${formatDate(date)}, ${t}` : formatDate(date);
}

export function hello(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return first ? `Hello ${first},` : "Hello,";
}

export const SETTINGS = { patient: "/patient", doctor: "/doctor" } as const;
export { SITE };
