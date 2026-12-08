import { daysAgo } from "./intent.ts";
import type { Touch } from "./types.ts";

/**
 * A DEAL A FOUNDER SELLS BY HAND: a meeting held, then a commercial proposal sent. Both are touches, so they are
 * dated lines of the person's story like everything else done with them:
 *   meeting held    channel `meeting`, outcome `talked`
 *   proposal sent   outcome `proposed`; its note is written by `proposalNote` and read back by `proposalOf`
 * The proposal's document is never stored: only its reference, its amount and its scope. [owner, 2026-12-03]
 */

/** What the amount buys: once, each month, or the first month of something that goes on. */
export const PROPOSAL_PERS = ["once", "month", "first_month"] as const;
export type ProposalPer = (typeof PROPOSAL_PERS)[number];

export type Proposal = {
  /** The document's own reference ("BR-D-2026-001"), when it has one. */
  reference: string | null;
  amount: number;
  /** ISO 4217, upper case: the currency it was quoted in, never converted. */
  currency: string;
  per: ProposalPer;
  /** What it covers, one line. */
  scope: string;
};

/** A proposal with the day it was sent. */
export type SentProposal = Proposal & { at: Date };

/** A proposal with no answer is worked this long, then it is closed by a last message, not left open. */
export const PROPOSAL_OPEN_DAYS = 60;

const PER_WORDS: Record<ProposalPer, string> = { once: "", month: " a month", first_month: " for the first month" };
const NOTE = /^Proposal(?: (\S+))?: ([A-Z]{3}) (\d+(?:\.\d+)?)( a month| for the first month)?\. ([\s\S]+)$/;

/** "CHF 900 for the first month", "EUR 500 a month". */
export function proposalAmount(p: Pick<Proposal, "amount" | "currency" | "per">): string {
  return `${p.currency} ${p.amount.toLocaleString("en-GB")}${PER_WORDS[p.per]}`;
}

/** The note of a `proposed` touch: the one written form of a proposal ("Proposal BR-D-2026-001: CHF 900 for the first month. <scope>"). */
export function proposalNote(p: Proposal): string {
  return `Proposal${p.reference ? ` ${p.reference}` : ""}: ${p.currency} ${p.amount}${PER_WORDS[p.per]}. ${p.scope.trim()}`;
}

/** The proposal a touch reports; null for any other touch, or a `proposed` one whose note is not in the written form. */
export function proposalOf(touch: Pick<Touch, "outcome" | "note" | "at">): SentProposal | null {
  const m = touch.outcome === "proposed" ? NOTE.exec(touch.note ?? "") : null;
  if (!m) return null;
  const per = (Object.keys(PER_WORDS) as ProposalPer[]).find((k) => PER_WORDS[k] === (m[4] ?? ""))!;
  return { reference: m[1] ?? null, currency: m[2]!, amount: Number(m[3]), per, scope: m[5]!, at: touch.at };
}

/**
 * The proposal still waiting for its answer: the newest one sent in the last 60 days with no "no" and no "yes" after it. Their
 * reply or a call after it keeps it open (they are discussing it); a newer proposal replaces it. `touches` in any order.
 */
export function openProposalOf(touches: readonly Pick<Touch, "outcome" | "note" | "at">[], now: Date): SentProposal | null {
  let open: SentProposal | null = null;
  for (const t of touches) {
    const p = proposalOf(t);
    if (p && (!open || p.at > open.at)) open = p;
  }
  if (!open || daysAgo(open.at, now) > PROPOSAL_OPEN_DAYS) return null;
  const sent = open.at;
  return touches.some((t) => (t.outcome === "declined" || t.outcome === "accepted") && t.at > sent) ? null : open;
}

/** The proposal they said yes to: the newest one sent before their newest "yes"; null when they never said it, or said it to no written proposal. */
export function acceptedProposalOf(touches: readonly Pick<Touch, "outcome" | "note" | "at">[]): SentProposal | null {
  let yes: Date | null = null;
  for (const t of touches) if (t.outcome === "accepted" && (!yes || t.at > yes)) yes = t.at;
  let said: SentProposal | null = null;
  for (const t of touches) {
    const p = proposalOf(t);
    if (p && yes && p.at <= yes && (!said || p.at > said.at)) said = p;
  }
  return said;
}

/** A proposal waiting for its answer, with how many whole days they have said nothing. */
export type OpenDeal = SentProposal & { silentDays: number };

const THEIR_WORD: ReadonlySet<Touch["outcome"]> = new Set(["replied", "talked", "booked"]);

/**
 * The open proposal (`openProposalOf`) with their silence: whole days since they last answered after it was sent,
 * else since it was sent. What we wrote since does not break their silence. `touches` in any order.
 */
export function openDealOf(touches: readonly Pick<Touch, "outcome" | "note" | "at">[], now: Date): OpenDeal | null {
  const open = openProposalOf(touches, now);
  if (!open) return null;
  let heard = open.at;
  for (const t of touches) if (THEIR_WORD.has(t.outcome) && t.at > heard) heard = t.at;
  return { ...open, silentDays: Math.max(0, Math.floor(daysAgo(heard, now))) };
}

/** When they last talked with a founder in a meeting, if they did. `touches` in any order. */
export function meetingHeldAt(touches: readonly Pick<Touch, "channel" | "outcome" | "at">[]): Date | null {
  let at: Date | null = null;
  for (const t of touches) if (t.channel === "meeting" && t.outcome === "talked" && (!at || t.at > at)) at = t.at;
  return at;
}
