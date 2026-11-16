import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False until the Supabase keys are added to .env.local (see PROJECT_STATUS.md). */
export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** The one browser connection to the database. Throws if the keys are missing. */
export function db(): SupabaseClient {
  if (!url || !key) throw new Error("The database is not connected yet.");
  if (!client) client = createClient(url, key);
  return client;
}
