import { signalDef } from "./rulebook.ts";
import type { Rulebook } from "./rulebook.ts";
import type { Intent, PersonFacts, Signal } from "./types.ts";

export const HOT_DAYS = 14;
const WARM_DAYS = 30;
const DAY_MS = 86_400_000;

/** Whole or fractional days from `then` to `now`; negative when `then` is ahead. */
export function daysAgo(then: Date, now: Date): number {
  return (now.getTime() - then.getTime()) / DAY_MS;
}

/** A hand-raise: a signal that counts, seen in the last `days`. */
function raisedWithin(book: Rulebook, s: Signal, now: Date, days: number): boolean {
  const age = daysAgo(s.at, now);
  return signalDef(book, s.kind).strength !== "never" && age >= 0 && age <= days;
}

/** How many times this kind fired in the hot window, and since when. One person, one line: 17 checkouts are one hand-raise. */
export function repeatsOf(book: Rulebook, facts: PersonFacts, kind: string, now: Date): { count: number; since: Date | null } {
  let count = 0;
  let since: Date | null = null;
  for (const s of facts.signals) {
    if (s.kind !== kind || !raisedWithin(book, s, now, HOT_DAYS)) continue;
    count += s.count ?? 1;
    if (!since || s.at < since) since = s.at;
  }
  return { count, since };
}

/**
 * What they did lately. Hot: a hand-raise in the last 14 days. Warm: active in
 * the app, or a hand-raise, in the last 30. `lead` is the hand-raise a founder
 * answers: the strongest of the hot window, the newest among equals.
 */
export function intentOf(book: Rulebook, facts: PersonFacts, now: Date): { intent: Intent; lead: Signal | null } {
  let lead: Signal | null = null;
  for (const s of facts.signals) {
    if (!raisedWithin(book, s, now, HOT_DAYS)) continue;
    const better =
      !lead ||
      (signalDef(book, s.kind).strength === "strong" && signalDef(book, lead.kind).strength !== "strong") ||
      (signalDef(book, s.kind).strength === signalDef(book, lead.kind).strength && s.at > lead.at);
    if (better) lead = s;
  }
  if (lead) return { intent: "hot", lead };
  const active = facts.usage.lastActiveAt;
  const warm = (active && daysAgo(active, now) <= WARM_DAYS) || facts.signals.some((s) => raisedWithin(book, s, now, WARM_DAYS));
  return { intent: warm ? "warm" : "none", lead: null };
}
