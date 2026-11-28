import { db } from "./supabase";

export type NotifyEvent = "request" | "decision" | "cancel" | "checkup" | "prescription" | "message";

/**
 * Asks the server to email the other person about something that just happened.
 * Fire and forget: the page never waits for it, and a failed email never blocks the action.
 */
export function notify(event: NotifyEvent, id: string | number) {
  void (async () => {
    try {
      const { data } = await db().auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch("/api/notify", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ event, id: String(id) }),
        keepalive: true,
      });
    } catch {
      // Email is a nice-to-have; the action itself has already succeeded.
    }
  })();
}
