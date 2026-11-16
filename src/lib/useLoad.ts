"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Runs an async loader when the component appears and whenever `key` changes.
 * Pass `null` as the key to wait (for example until the user is known).
 */
export function useLoad<T>(key: string | null, loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(loader);
  useEffect(() => {
    latest.current = loader;
  });

  const reload = useCallback(async () => {
    try {
      const result = await latest.current();
      setData(result);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (key === null) return;
    const t = setTimeout(reload, 0);
    return () => clearTimeout(t);
  }, [key, reload]);

  return { data, error, loading, reload };
}

/** Unwraps a Supabase result, throwing a readable error. */
export function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}
