import type { Outcome, Touch } from "./types.ts";

type Dated = Pick<Touch, "outcome" | "channel" | "at" | "createdAt" | "collected">;

/** When a touch was written; a row read before the column existed says when it happened. */
const writtenAt = (t: Dated): number => (t.createdAt ?? t.at).getTime();
const day = (t: Dated): string => t.at.toISOString().slice(0, 10);

/** Outcomes that end what was planned whatever the channel and the day: a decision about the person, or a request closed. */
const ENDS: ReadonlySet<Outcome> = new Set(["let_be", "skipped", "declined", "resolved", "decided"]);

/**
 * THE rule that closes a reminder: a thing done fulfils it when it is on the reminder's channel, or happened on its day
 * or later, or ends the matter (`let_be`, `skipped`, `declined`, `resolved`). Anything else leaves it set: a call logged
 * today does not eat an e-mail planned for next month.
 */
const fulfils = (done: Dated, planned: Dated): boolean => ENDS.has(done.outcome) || done.channel === planned.channel || day(done) >= day(planned);

/**
 * What comes next with a person: the planned action written last, unless something done after it was written fulfils it.
 * A line the collector read (`collected`) is a fact, not a decision: the plan stands through it, a reply included (they
 * show as having answered; what to do next is decided by a person or by the run that plans).
 * So a plan moved to an EARLIER day replaces the older plan, and a plan made after today's call, due today, stands.
 * A planned touch read before `createdAt` existed has only its due day: what was done after that day closes it.
 * `touches` in any order.
 */
export function nextActionOf<T extends Dated>(touches: readonly T[]): T | null {
  let next: T | null = null;
  for (const t of touches) if (!t.collected && t.outcome === "planned" && (!next || writtenAt(t) > writtenAt(next))) next = t;
  if (!next) return null;
  const plan = next;
  const after = (t: Dated) => (plan.createdAt ? writtenAt(t) > plan.createdAt.getTime() : t.at.getTime() >= plan.at.getTime());
  return touches.some((t) => !t.collected && t.outcome !== "planned" && after(t) && fulfils(t, plan)) ? null : plan;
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
