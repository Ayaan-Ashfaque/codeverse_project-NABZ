import { today } from "./site";
import type { Appointment } from "./types";

type A = Pick<Appointment, "status" | "preferred_date">;

/** The most recent visit that happened: marked as done, or confirmed for a date that has passed. */
export function lastVisit<T extends A>(appts: T[]): T | null {
  const t = today();
  return (
    appts
      .filter((a) => a.status === "completed" || (a.status === "confirmed" && a.preferred_date < t))
      .sort((a, b) => b.preferred_date.localeCompare(a.preferred_date))[0] ?? null
  );
}

/** The next confirmed visit from today onwards (a request the doctor confirmed, or a check-up they set). */
export function nextVisit<T extends A>(appts: T[]): T | null {
  const t = today();
  return appts.filter((a) => a.status === "confirmed" && a.preferred_date >= t).sort((a, b) => a.preferred_date.localeCompare(b.preferred_date))[0] ?? null;
}
