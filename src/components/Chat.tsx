"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "@/lib/supabase";
import { notify } from "@/lib/notify";
import { formatDate, formatTime } from "@/lib/site";
import type { Message, Role } from "@/lib/types";

/** The conversation between one patient and one doctor. `me` is which side is typing. */
export function Chat({ patientId, doctorId, me, otherName }: { patientId: string; doctorId: string; me: Role; otherName: string }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data, error } = await db()
      .from("messages")
      .select("*")
      .eq("patient_id", patientId)
      .eq("doctor_id", doctorId)
      .order("created_at", { ascending: false })
      .limit(300)
      .returns<Message[]>();
    if (error) return setError(error.message);
    setMessages((data ?? []).reverse());
  }, [patientId, doctorId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // New messages arrive live; the timer is a safety net if the live link drops.
    const channel = db()
      .channel(`chat-${patientId}-${doctorId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `patient_id=eq.${patientId}` }, (payload) => {
        const m = payload.new as Message;
        if (m.doctor_id !== doctorId) return;
        setMessages((prev) => (prev && !prev.some((p) => p.id === m.id) ? [...prev, m] : prev));
      })
      .subscribe();
    const timer = setInterval(load, 20000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      db().removeChannel(channel);
    };
  }, [load, patientId, doctorId]);

  const count = messages?.length ?? 0;
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    const { data, error } = await db()
      .from("messages")
      .insert({ patient_id: patientId, doctor_id: doctorId, sender: me, body })
      .select()
      .single<Message>();
    setSending(false);
    if (error) return setError("The message could not be sent. " + error.message);
    if (data) notify("message", data.id);
    setDraft("");
    setMessages((prev) => (prev && data && !prev.some((p) => p.id === data.id) ? [...prev, data] : prev));
  }

  return (
    <div className="panel flex h-[32rem] max-h-[75vh] flex-col">
      <div ref={scroller} className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
        {messages === null ? (
          <p className="text-ink-3">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="text-ink-2">No messages yet. Write the first one to {otherName}.</p>
        ) : (
          messages.map((m, i) => {
            const day = formatDate(m.created_at);
            const showDay = i === 0 || formatDate(messages[i - 1].created_at) !== day;
            const own = m.sender === me;
            return (
              <div key={m.id}>
                {showDay && <p className="eyebrow my-3 text-center">{day}</p>}
                <div className={`flex ${own ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] border px-3 py-2 ${own ? "border-accent bg-accent-soft" : "border-rule bg-paper"}`}>
                    <p className="whitespace-pre-wrap break-words text-[0.9375rem]">{m.body}</p>
                    <p className="mt-0.5 text-right text-[0.6875rem] text-ink-3">
                      {own ? "You" : otherName} · {formatTime(m.created_at)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {error && <p className="notice notice-warn">{error}</p>}
      <form onSubmit={send} className="flex gap-2 border-t border-rule p-3">
        <label htmlFor="chat-draft" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-draft"
          className="input resize-none"
          rows={2}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={`Message ${otherName}`}
        />
        <button className="btn btn-primary self-end" disabled={sending || !draft.trim()}>
          Send
        </button>
      </form>
      {me === "patient" && (
        <p className="border-t border-rule px-3 py-2 text-xs text-ink-3">
          Your doctor may not see this straight away. In an emergency call <span className="figures">108</span> or go to the nearest hospital.
        </p>
      )}
    </div>
  );
}
