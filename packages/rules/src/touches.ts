import type { Outcome, Touch } from "./types.ts";

type Dated = Pick<Touch, "outcome" | "at" | "createdAt" | "collected">;

/** When a touch was written; a row read before the column existed says when it happened. */
const writtenAt = (t: Dated): number => (t.createdAt ?? t.at).getTime();

/**
 * What comes next with a person: the planned action written last, unless something was done after it was written.
 * A line the collector read (`collected`) is a fact, not a decision: the plan stands through it, a reply included (they
 * show as having answered; what to do next is decided by a person or by the run that plans).
 * So a plan moved to an EARLIER day replaces the older plan, and a plan made after today's call, due today, stands.
 * A planned touch read before `createdAt` existed has only its due day: it stands while nothing was done after that day.
 * `touches` in any order.
 */
export function nextActionOf<T extends Dated>(touches: readonly T[]): T | null {
  let next: T | null = null;
  let done = 0;
  let doneWritten = 0;
  for (const t of touches) {
    if (t.collected) continue;
    if (t.outcome !== "planned") {
      done = Math.max(done, t.at.getTime());
      doneWritten = Math.max(doneWritten, writtenAt(t));
    } else if (!next || writtenAt(t) > writtenAt(next)) next = t;
  }
  if (!next) return null;
  return (next.createdAt ? next.createdAt.getTime() >= doneWritten : next.at.getTime() > done) ? next : null;
}

/** A founder closing a person: left as it is, skipped, declined. */
const CLOSES: ReadonlySet<Outcome> = new Set(["let_be", "skipped", "declined"]);
/** Their own words: an answer, a talk, a booking. */
const THEIRS: ReadonlySet<Outcome> = new Set(["replied", "talked", "booked"]);

/**
 * CLOSED: somebody who wrote to us, whose newest close (`let_be`, `skipped`, `declined`) came after every word of theirs.
 * Nothing is sent and nothing is owed them until they write again: a line of theirs after the close reopens them.
 * Their sales and support lines together, in any order.
 */
export function closedOf(lines: readonly Pick<Touch, "outcome" | "at">[]): boolean {
  let theirs = -Infinity;
  let closed = -Infinity;
  for (const t of lines) {
    if (THEIRS.has(t.outcome)) theirs = Math.max(theirs, t.at.getTime());
    else if (CLOSES.has(t.outcome)) closed = Math.max(closed, t.at.getTime());
  }
  return theirs > -Infinity && closed > theirs;
}
