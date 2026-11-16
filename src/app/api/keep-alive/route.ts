import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

/** Called once a day (see vercel.json) so the free database is not paused for being idle. */
export async function GET() {
  await connection();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ ok: true, connected: false });

  const { error } = await createClient(url, key, { auth: { persistSession: false } })
    .from("doctors")
    .select("id", { count: "exact", head: true });
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true, connected: true });
}
