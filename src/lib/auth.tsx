"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { db, isConfigured } from "./supabase";
import type { Doctor, Profile } from "./types";

type AuthState = {
  loading: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  /** The directory entry, for doctor and hospital accounts. */
  doctor: Doctor | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState>({
  loading: true,
  userId: null,
  email: null,
  profile: null,
  doctor: null,
  refresh: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<AuthState, "refresh" | "signOut">>({
    loading: isConfigured,
    userId: null,
    email: null,
    profile: null,
    doctor: null,
  });

  const load = useCallback(async () => {
    if (!isConfigured) return;
    const supabase = db();
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      setState({ loading: false, userId: null, email: null, profile: null, doctor: null });
      return;
    }
    const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;

    let { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
    if (!profile) {
      // The database normally creates this at sign-up. This is the fallback.
      await supabase.from("profiles").insert({
        id: user.id,
        role: meta.role === "doctor" ? "doctor" : "patient",
        full_name: meta.full_name ?? "",
        phone: meta.phone ?? null,
        condition: meta.condition ?? null,
      });
      profile = (await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>()).data;
    }

    let doctor: Doctor | null = null;
    if (profile?.role === "doctor") {
      doctor = (await supabase.from("doctors").select("*").eq("user_id", user.id).maybeSingle<Doctor>()).data;
      if (!doctor) {
        await supabase.from("doctors").insert({
          user_id: user.id,
          kind: meta.kind === "hospital" ? "hospital" : "doctor",
          name: meta.full_name || "Unnamed",
          registration_no: meta.registration_no ?? null,
          specialization: meta.specialization || "General Physician",
          clinic_name: meta.clinic_name ?? null,
          phone: meta.phone ?? null,
          area: meta.area ?? null,
          state: meta.state ?? null,
          address: meta.address ?? null,
          accepts_bookings: true,
        });
        doctor = (await supabase.from("doctors").select("*").eq("user_id", user.id).maybeSingle<Doctor>()).data;
      }
    }

    setState({ loading: false, userId: user.id, email: user.email ?? null, profile: profile ?? null, doctor });
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    // Deferred so the first render is not blocked by the session lookup.
    const first = setTimeout(load, 0);
    const { data } = db().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(load, 0);
    });
    return () => {
      clearTimeout(first);
      data.subscription.unsubscribe();
    };
  }, [load]);

  const signOut = useCallback(async () => {
    if (isConfigured) await db().auth.signOut();
  }, []);

  return <Ctx.Provider value={{ ...state, refresh: load, signOut }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
