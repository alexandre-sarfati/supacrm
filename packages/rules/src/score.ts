import { meetingHeldAt, openProposalOf, proposalAmount } from "./deal.ts";
import { daysAgo, HOT_DAYS } from "./intent.ts";
import { paysWords } from "./money.ts";
import { counted, metric, signalDef } from "./rulebook.ts";
import type { Rulebook } from "./rulebook.ts";
import type { Fit, PersonFacts, Score, ScorePart, Signal } from "./types.ts";

/**
 * THE SCORE: who is worth a founder's hour first, 0 to 100, as the sum of named parts a founder reads on the
 * card. Points, not a model: 10 people paid for the first time between 12 Oct and 11 Nov 2026, which trains nothing
 * (docs/rules.md, "The score"). 40 points say what the person is worth (who they are, what they did with the product,
 * the money), 60 say why now (what they did lately, what they wrote to us, a date): today's hand-raise passes a
 * good customer whose date is weeks away. A deal sold by hand (a meeting held, a proposal out) comes on top of
 * those: an open proposal is the hottest thing in the pipe, so it alone is worth 40. The total stops at 100.
 */
export const SCORE_MAX = { fit: 20, use: 10, money: 10, did: 25, wrote: 25, deadline: 10, deal: 40 } as const;

/** Days since the proposal was sent, and its share of the deal part: full for a month, then it is going cold. */
const PROPOSAL_OPEN: readonly (readonly [days: number, share: number])[] = [[30, 1], [60, 0.6]];
/** Days since a meeting with no proposal after it, and its share: the proposal is owed while they remember the call. */
const MET: readonly (readonly [days: number, share: number])[] = [[14, 0.5], [30, 0.25]];

/** A hand-raise loses its worth by the day: answered within the day or it is half a lead. */
const FRESH: readonly (readonly [days: number, share: number])[] = [[1, 1], [3, 0.8], [7, 0.5], [HOT_DAYS, 0.25]];
const WEAK_SHARE = 0.4;
/** Use counts in full when they were in the app this fortnight, less after. */
const USED_LATELY: readonly (readonly [days: number, share: number])[] = [[14, 1], [30, 0.6]];
const USED_LONG_AGO = 0.3;
/** EUR a month at stake, and the points it is worth. */
const MONEY: readonly (readonly [eur: number, points: number])[] = [[150, 10], [60, 8], [1, 5]];
/** Days to the date that matters (a charge, an access end), and the points. */
const DEADLINE: readonly (readonly [days: number, points: number])[] = [[1, 10], [3, 8], [7, 5], [14, 2]];
/** Days since a charge failed and is still owed, and the points: billing systems retry for about two weeks. */
const CARD_FAILED: readonly (readonly [days: number, points: number])[] = [[3, 10], [7, 8], [HOT_DAYS, 6]];

const stepOf = (steps: readonly (readonly [number, number])[], value: number, otherwise: number): number =>
  steps.find(([limit]) => value <= limit)?.[1] ?? otherwise;

function ago(days: number): string {
  const d = Math.floor(days);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

function inDays(days: number): string {
  const d = Math.ceil(days);
  return d <= 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
}

/** Heavy use: a step of the usage ladder marked so is reached. It makes a poor fit count as an average one. */
export function isHeavy(book: Rulebook, f: PersonFacts): boolean {
  return book.usage.ladder.some((step) => step.heavy && metric(f.usage, step.metric) >= step.atLeast);
}

/** Whether this signal still asks for a founder: in the hot window, and its state still true. */
function counts(book: Rulebook, f: PersonFacts, s: Signal, now: Date): boolean {
  const def = signalDef(book, s.kind);
  const age = daysAgo(s.at, now);
  if (def.strength === "never" || age < 0 || age > HOT_DAYS) return false;
  if (def.spoke) return true;
  // An unpaid charge is the deadline part's, once.
  if (def.role === "charge_failed") return false;
  // A cancel withdrawn since is no hand-raise.
  if (def.role === "cancel" || def.role === "cancel_reason") return f.money.cancelAt !== null || f.money.trialCancelling;
  // A trial or a subscription is the answer to a checkout: the act is no longer a question.
  return !(f.inTrial || f.paying);
}

/** The best of the signals that pass `keep`: the most points after the days took their share. */
function best(book: Rulebook, f: PersonFacts, now: Date, max: number, keep: (s: Signal) => boolean): { signal: Signal; points: number } | null {
  let out: { signal: Signal; points: number } | null = null;
  for (const s of f.signals) {
    if (!keep(s) || !counts(book, f, s, now)) continue;
    const strength = signalDef(book, s.kind).strength === "strong" ? 1 : WEAK_SHARE;
    const points = Math.round(max * strength * stepOf(FRESH, daysAgo(s.at, now), 0));
    if (!out || points > out.points) out = { signal: s, points };
  }
  return out;
}

function usePart(book: Rulebook, f: PersonFacts, now: Date): ScorePart | null {
  const step = book.usage.ladder.find((x) => metric(f.usage, x.metric) >= x.atLeast);
  if (!step || !step.share) return null;
  const idle = f.usage.lastActiveAt ? daysAgo(f.usage.lastActiveAt, now) : null;
  const lately = idle === null ? USED_LONG_AGO : stepOf(USED_LATELY, idle, USED_LONG_AGO);
  const seen = idle === null ? "never seen" : `seen ${ago(idle)}`;
  return { label: `${counted(step.label, metric(f.usage, step.metric))}, ${seen}`, points: Math.round(SCORE_MAX.use * step.share * lately) };
}

/** A fit reason as a person reads it: a persona's code without its underscore, a capital first. */
const plain = (why: string) => {
  const words = why.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * The score of one person. `fit` and its first reason come from `fitOf`, `deadline` from the rule that decided
 * (`priority.ts`). Parts worth nothing are left out; the rest come biggest first, so the first two are the reasons
 * a row shows.
 */
export function scoreOf(book: Rulebook, f: PersonFacts, read: { fit: Fit; fitWhy: string[] }, deadline: Date | null, now: Date): Score {
  const parts: ScorePart[] = [];
  const heavy = isHeavy(book, f);
  const fit = read.fit === "A" ? SCORE_MAX.fit : read.fit === "B" || heavy ? SCORE_MAX.fit / 2 : 0;
  // Plain words, one short line: the card shows the first reason on about 30 characters.
  if (fit) parts.push({ label: read.fit === "A" ? plain(read.fitWhy[0]!) : read.fit === "B" ? `Average fit: ${plain(read.fitWhy[0]!)}` : "Heavy use despite a poor fit", points: fit });

  const use = usePart(book, f, now);
  if (use) parts.push(use);

  const wrote = best(book, f, now, SCORE_MAX.wrote, (s) => signalDef(book, s.kind).spoke === true);
  if (wrote) parts.push({ label: `${signalDef(book, wrote.signal.kind).did} ${ago(daysAgo(wrote.signal.at, now))}`, points: wrote.points });

  const did = best(book, f, now, SCORE_MAX.did, (s) => !signalDef(book, s.kind).spoke);
  if (did) parts.push({ label: `${signalDef(book, did.signal.kind).did} ${ago(daysAgo(did.signal.at, now))}`, points: did.points });

  const proposal = openProposalOf(f.touches, now);
  const met = meetingHeldAt(f.touches);
  if (proposal) {
    const age = daysAgo(proposal.at, now);
    parts.push({ label: `Proposal of ${proposalAmount(proposal)} open, sent ${ago(age)}`, points: Math.round(SCORE_MAX.deal * stepOf(PROPOSAL_OPEN, age, 0)) });
  } else if (met) {
    parts.push({ label: `Meeting held ${ago(daysAgo(met, now))}`, points: Math.round(SCORE_MAX.deal * stepOf(MET, daysAgo(met, now), 0)) });
  }

  const atStake = Math.max(f.money.mrrEur, f.money.wouldPayEur);
  const money = MONEY.find(([eur]) => atStake >= eur)?.[1] ?? 0;
  if (money) parts.push({ label: f.money.mrrEur >= f.money.wouldPayEur ? `Pays ${paysWords(f.money) ?? `${Math.round(atStake)} EUR a month`}` : `${Math.round(atStake)} EUR a month once charged`, points: money });

  const failed = f.money.cardFailedAt;
  const left = deadline ? -daysAgo(deadline, now) : null;
  if (failed) {
    const points = stepOf(CARD_FAILED, daysAgo(failed, now), 0);
    if (points) parts.push({ label: `Card failed ${ago(daysAgo(failed, now))}, unpaid`, points });
  }
  else if (left !== null && left >= 0) {
    const points = stepOf(DEADLINE, left, 0);
    if (points) parts.push({ label: `${f.money.cancelAt || f.money.trialCancelling ? "Access ends" : "Charge"} ${inDays(left)}`, points });
  }

  parts.sort((a, b) => b.points - a.points);
  return { total: Math.min(100, parts.reduce((sum, p) => sum + p.points, 0)), parts: parts.filter((p) => p.points > 0) };
}
