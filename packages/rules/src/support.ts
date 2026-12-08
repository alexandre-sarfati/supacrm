/**
 * SUPPORT IS NOT SALES. Somebody who is owed an answer (a question, a bug, a how-to, a call to book again, a cancel
 * or a refund) is not somebody to sell to: while their request is open they have NO card on the sales board, however
 * long it has waited, and stand in their own tab, "Support", who waits on us first. The board ranks sales work only.
 *
 *   a customer      two proofs, both needed: BILLING says they pay now (a plan with a charge taken and a period still
 *                   running, or credit paid for and not given back) and THE PRODUCT says they are on a paid offer
 *                   (`paying`, and not a trial: a trial is not a customer) or hold credit not spent (the feed's
 *                   metric `creditsLeft`). One missing: their open request stands in the Support tab's second
 *                   group, "customer unverified", with the proof that is missing named; not on the board either.
 *   a request       lines of the play `support` in the ledger: a request logged (`log` `support`), and a NEXT ACTION
 *                   whose reason is support (`log` `next` with `reason: "support"`: answering, fixing or booking
 *                   again something they asked, not selling). The newest line that is not a plan says where it
 *                   stands: `replied` = they wait on us, `resolved` = closed, `let_be` = closed without being
 *                   resolved (left as it is: a quiet customer's old request, on the founder's judgment), anything
 *                   else we did = we wait on them; a plan alone is an answer owed: they wait on us. The request
 *                   began with the oldest line since the last close. A `let_be` never counts as late, nor as a
 *                   debt left: it is a decision, and the person's next message opens a new request.
 *   a working day   24 hours not counting Saturday and Sunday (UTC): a request of Friday 17:00 is a day old on Monday 17:00.
 *
 *   churn risk      what may make a customer leave after a case: a request that waited or took too long, a cancel or
 *                   refund ask, a debt of ours (a refund owed, a promise made), a call of ours they booked and we
 *                   missed, a complaint, usage dropping after the case, and a charge or renewal coming soon after
 *                   any of those. Which signals and how long is catalogue data (`Rulebook.churn`). ONE PERSON, ONE
 *                   PLACE: while the request is OPEN it is a tag on their line of the Support tab (`openRiskOf`:
 *                   waited more than `lateWorkingDays` (5) on us, a cancel, a case a member decides, or a debt) and nothing on the board;
 *                   only once it is CLOSED, when a signal remains, are they a card on the board, "Churn risk",
 *                   with a keeping play (`churnRiskOf`).
 *   a debt          a refund owed or a promise made (`owed` on the request). It is closed by `resolved` said
 *                   `settled` (paid, kept, or the founder told them it will not be); a `resolved` without it leaves
 *                   the debt standing (`unsettledDebtOf`), which the repair list names.
 *   a kind          what the request is, from a closed list (`KINDS`). The kinds in `NEEDS_HUMAN` (a money claim, a
 *                   legal or data request, security, a complaint, a contract, a partner, our fault on their account,
 *                   the press, an exception to policy) are cases, not answers: until a member's `decided` line
 *                   stands (approved what, or declined, and who decided) the request heads the Support tab, "Needs
 *                   your decision", and no next action is written for that person. A money claim is THEIRS to raise:
 *                   a next action that proposes or decides money (`proposesMoney`) is refused unless a money request
 *                   of theirs is open and decided. A cancel is not a money claim: the cancel and one confirmation.
 *                   Our standing answer to a price objection (the instance's ways to pay less) is a sales offer.
 *
 * Pure. These lines are kept out of the facts the sales rules read (`book/people.ts`): a customer's bug report is
 * not a reply to a pitch, moves no stage and earns no point.
 */
import { playById } from "./plays.ts";
import { nextActionOf } from "./touches.ts";
import { signalDef } from "./rulebook.ts";
import type { Rulebook } from "./rulebook.ts";
import type { Channel, PersonFacts, Touch } from "./types.ts";

export const SUPPORT_PLAY = "support";
export const SEVERITIES = ["blocked", "degraded", "question"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const WORKING_DAY_HOURS = 24;

export type SupportRequest = {
  /** What they asked, one line. */
  asked: string;
  channel: Channel;
  severity: Severity;
  /** What the request is, when it was said (`KINDS`); a kind of `NEEDS_HUMAN` waits on a member's decision. */
  kind: Kind | null;
  /** We owe them something: a refund, or a promise we made. */
  owed: boolean;
  /** When they first asked. */
  since: Date;
  waitingOn: "us" | "them";
  /** Since when it stands as it does (the newest line). */
  movedAt: Date;
  /** Who logged the newest line. */
  by: string;
  /** The answer planned, when one stands: the day it is due and what to do. */
  next: { due: Date; what: string } | null;
  /** A member's decision on the case, the newest since it was asked; null while none stands. */
  decision: Decision | null;
};

/** The kinds a member decides before anybody acts or answers: one path for all of them. */
export const NEEDS_HUMAN = ["money", "legal", "security", "complaint", "contract", "partner", "our_fault", "press", "exception"] as const;
/** What a request is: the ordinary kinds, answered like any request, then those a member decides first. */
export const KINDS = ["bug", "how_to", "account", "billing", "cancel", "feature", ...NEEDS_HUMAN] as const;
export type Kind = (typeof KINDS)[number];
export const VERDICTS = ["approved", "declined"] as const;
export type Verdict = (typeof VERDICTS)[number];
/** Who decided (a member's key), approved or declined, what exactly ("refund 118.80 EUR"), and when. */
type Decision = { verdict: Verdict; what: string; by: string; at: Date };

type CustomerProof = {
  billing: boolean;
  product: boolean;
  verified: boolean;
  /** The proofs that are missing, in words a founder reads; empty when verified. */
  missing: string[];
};

export type SupportCase = {
  key: string;
  request: SupportRequest;
  proof: CustomerProof;
  /** Working hours they have waited on us; 0 when we wait on them. */
  hoursWaiting: number;
  /** Waiting on us for more than a working day. */
  late: boolean;
  /** Why they may leave while it is open, the tag "Churn risk" on their line of the Support tab; null when nothing says so. */
  churnRisk: string[] | null;
};

/** Why a customer may leave, as a founder reads it, and the play they get when the rules give no keeping play of their own. */
export type ChurnRisk = { reasons: string[]; playId: string };

const HEAD = /^Support \((blocked|degraded|question)(?:, (?!owed\))([a-z_]+))?(, owed)?\): /;
const SETTLED = "Settled: ";
const DECISION = /^Decision \((approved|declined)\) by ([^:]+): /;

/** The note of a support line: the severity, the kind and the debt mark, then what they asked. */
export const supportNote = (severity: Severity, kind: Kind | null, asked: string, owed = false) => `Support (${severity}${kind ? `, ${kind}` : ""}${owed ? ", owed" : ""}): ${asked}`;
/** The note of a member's decision on a case. */
export const decisionNote = (verdict: Verdict, by: string, what: string) => `Decision (${verdict}) by ${by}: ${what}`;
/** A case of a kind a member decides, with no decision yet: nobody acts on it before. */
export const needsDecision = (r: Pick<SupportRequest, "kind" | "decision">) => r.kind !== null && (NEEDS_HUMAN as readonly string[]).includes(r.kind) && r.decision === null;

/**
 * Words that propose or decide money, in English and French: a refund, a credit given back, a free month, a gesture,
 * a payout, a dispute, a pro-rata, "we owe". Not the standing ways to pay less (pay as you go, half price on the first
 * months), which are a sales offer.
 */
const MONEY = /\b(refund\w*|reimburs\w*|money back|repaid|pay (it|them|him|her) back|credit note|credit(ed)? (it )?(back|them|him|her)|free (month|months|credits?|year)|(second|extra) year|gesture|goodwill|compensat\w*|pay ?out\w*|commission\w*|chargeback\w*|disputes?|pro-?rata\w*|rembours\w*|avoir|geste|mois (offerts?|gratuits?)|dédommag\w*|ristourne|we owe|owed)\b/i;
export const proposesMoney = (text: string) => MONEY.test(text);
/** The note of the `resolved` that also settles the request's debt. */
export const settledNote = (note: string | null) => `${SETTLED}${note ?? "paid or kept"}`;

export const isSupport = (t: Pick<Touch, "playId">) => t.playId === SUPPORT_PLAY;

const isPlan = (t: Pick<Touch, "outcome">) => t.outcome === "planned";
/** When a line was said: a plan when it was written (its `at` is the day it is due), anything else when it happened. */
const saidAt = (t: Touch) => (isPlan(t) ? (t.createdAt ?? t.at) : t.at);
const newestFirst = (a: Touch, b: Touch) => saidAt(b).getTime() - saidAt(a).getTime() || Number(b.id ?? 0) - Number(a.id ?? 0);
/** The two lines that close a request: `resolved`, and `let_be` (left as it is, not resolved). */
export const closesRequest = (t: Pick<Touch, "outcome">) => t.outcome === "resolved" || t.outcome === "let_be";

/** The open request among a person's support lines (any order); null when there is none or the newest thing done closed it. */
export function openRequestOf(lines: readonly Touch[]): SupportRequest | null {
  const sorted = lines.filter(isSupport).sort(newestFirst);
  const closed = sorted.findIndex(closesRequest);
  const all = closed < 0 ? sorted : sorted.slice(0, closed);
  // A decision moves nothing: who waits, since when and the answer planned are read without it.
  const run = all.filter((t) => t.outcome !== "decided");
  const moved = run.find((t) => !isPlan(t));
  const plan = nextActionOf(run);
  if (!moved && !plan) return null;
  const newest = moved ?? plan!;
  // The wait runs from the first line of the newest streak on one side: writing to us again does not restart it.
  let start = newest;
  if (moved) for (const t of run.filter((t) => !isPlan(t))) if ((t.outcome === "replied") === (moved.outcome === "replied")) start = t; else break;
  // The newest line that says what was asked: a line that only moves the request keeps the words of the one before.
  const said = run.map((t) => ({ t, m: HEAD.exec(t.note ?? "") })).find((x) => x.m);
  const decided = all.map((t) => ({ t, m: t.outcome === "decided" ? DECISION.exec(t.note ?? "") : null })).find((x) => x.m);
  return {
    asked: said ? said.t.note!.slice(said.m![0].length) : (newest.note ?? ""),
    channel: newest.channel,
    severity: (said?.m![1] as Severity | undefined) ?? "question",
    kind: (said?.m![2] as Kind | undefined) ?? null,
    owed: Boolean(said?.m![3]),
    since: saidAt(run[run.length - 1]!),
    // A plan alone is an answer owed.
    waitingOn: !moved || moved.outcome === "replied" ? "us" : "them",
    movedAt: saidAt(start),
    by: newest.by,
    next: plan ? { due: plan.at, what: plan.note ?? "" } : null,
    decision: decided ? { verdict: decided.m![1] as Verdict, by: decided.m![2]!, what: decided.t.note!.slice(decided.m![0].length), at: decided.t.at } : null,
  };
}

/** The two proofs that somebody is a customer now. Unknown is not yes: billing not read is a proof missing. */
export function customerProofOf(p: Pick<PersonFacts, "paying" | "inTrial" | "money" | "usage">, now: Date): CustomerProof {
  const { plan, topUps, freePeriod } = p.money;
  const charged = plan !== null && plan.paidBy === null && plan.lastPaid !== null && !freePeriod && (plan.periodEnd === null || plan.periodEnd.getTime() > now.getTime());
  // Pay as you go: billing says credit was paid for (and not given back); the product says how much of it is left.
  const bought = topUps.reduce((sum, t) => sum + (t.kind === "paid" ? t.amount : -t.amount), 0) > 0;
  const left = p.usage.metrics.creditsLeft;
  const billing = charged || bought;
  const product = (p.paying && !p.inTrial) || (left !== undefined && left > 0);
  const missing: string[] = [];
  if (!billing) missing.push(plan?.paidBy ? `billing: the plan is paid by ${plan.paidBy}` : plan && plan.lastPaid === null ? "billing: a plan with no charge taken yet (a trial is not a customer)" : "billing: no plan paid now, no credit bought");
  if (!product) missing.push(p.inTrial ? "product: on a trial" : bought && left === undefined ? "product: not on a paid offer, and the credit left is not known (the feed gives no `creditsLeft`)" : bought ? "product: not on a paid offer, no credit left" : "product: not on a paid offer");
  return { billing, product, verified: billing && product, missing };
}

/** Hours between two instants, Saturdays and Sundays (UTC) not counted. */
export function workingHours(from: Date, to: Date): number {
  let ms = 0;
  for (let t = from.getTime(); t < to.getTime(); ) {
    const day = new Date(t);
    const next = Math.min(to.getTime(), Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1));
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) ms += next - t;
    t = next;
  }
  return Math.floor(ms / 3_600_000);
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Each request, oldest first: its lines that are not plans, from the first ask to the `resolved` that closed it (the last may be open). */
function runsOf(lines: readonly Touch[]): Touch[][] {
  const runs: Touch[][] = [];
  for (const t of lines.filter((t) => isSupport(t) && !isPlan(t) && t.outcome !== "decided").sort((x, y) => -newestFirst(x, y))) {
    const last = runs[runs.length - 1];
    if (!last || closesRequest(last[last.length - 1]!)) runs.push([t]);
    else last.push(t);
  }
  return runs;
}

/**
 * The debt left standing: the newest closed request that carried one (`owed`), when it was resolved without
 * `settled`. Null when there is none, or when that one was settled: a debt found unsettled is put right by logging
 * the request again with `owed` and closing it `settled` once paid or kept.
 */
export function unsettledDebtOf(lines: readonly Touch[]): { asked: string; since: Date; closedAt: Date } | null {
  for (const run of runsOf(lines).reverse()) {
    const end = run[run.length - 1]!;
    const said = [...run].reverse().map((t) => ({ t, m: HEAD.exec(t.note ?? "") })).find((x) => x.m?.[3]);
    // Left as it is: the founder decided to let that debt be, as he decided for the request.
    if (end.outcome === "let_be" && said) return null;
    if (end.outcome === "resolved" && said) return (end.note ?? "").startsWith(SETTLED) ? null : { asked: said.t.note!.slice(said.m![0].length), since: run[0]!.at, closedAt: end.at };
  }
  return null;
}

/** The churn reason a request's kind carries: a cancel, or a case a member decides; null for the ordinary kinds. */
function riskOfKind(kind: Kind | null): string | null {
  if (kind === "cancel") return "asked to cancel";
  return kind && (NEEDS_HUMAN as readonly string[]).includes(kind) ? `a ${kind.replace("_", " ")} case` : null;
}

/** Why somebody with an OPEN request may leave: the tag on their line of the Support tab. Never a card on the board. */
export function openRiskOf(book: Rulebook, request: SupportRequest, now: Date): string[] | null {
  const reasons: string[] = [];
  const waited = request.waitingOn === "us" ? workingHours(request.movedAt, now) : 0;
  if (waited > book.churn.lateWorkingDays * WORKING_DAY_HOURS) reasons.push(`their request of ${day(request.since)} has waited on us ${Math.floor(waited / WORKING_DAY_HOURS)} working days`);
  const risky = riskOfKind(request.kind);
  if (risky) reasons.push(risky);
  if (request.owed) reasons.push("we owe them a refund or a promise");
  return reasons.length ? reasons : null;
}

/**
 * Why this customer may leave, as a card on the sales board; null when nothing says so, when they are not a customer
 * (the product says who is: `paying`), and ALWAYS while a request of theirs is open (the Support tab has them: one
 * person, one place). A closed request counts if it took more than `lateWorkingDays`, was a cancel or a case a member decides, or left a debt.
 * Nothing older than their last `let_be` or `declined` counts: a customer left as they are, or who said no (Lost on
 * the board), is no card until something new happens.
 */
export function churnRiskOf(book: Rulebook, p: PersonFacts, lines: readonly Touch[], now: Date): ChurnRisk | null {
  if (!p.paying || openRequestOf(lines)) return null;
  const c = book.churn;
  const leftAt = Math.max(-Infinity, ...[...lines, ...p.touches].filter((t) => t.outcome === "let_be" || t.outcome === "declined").map((t) => t.at.getTime()));
  const since = Math.max(now.getTime() - c.days * 86_400_000, leftAt + 1);
  const lateHours = c.lateWorkingDays * WORKING_DAY_HOURS;
  const reasons: string[] = [];
  for (const run of runsOf(lines).reverse()) {
    const [first, end] = [run[0]!, run[run.length - 1]!];
    if (end.outcome !== "resolved" || end.at.getTime() < since) continue;
    const took = workingHours(first.at, end.at);
    if (took > lateHours) reasons.push(`their request of ${day(first.at)} took ${Math.floor(took / WORKING_DAY_HOURS)} working days to close`);
    const risky = run.map((t) => riskOfKind((HEAD.exec(t.note ?? "")?.[2] as Kind | undefined) ?? null)).find(Boolean);
    if (risky) reasons.push(risky);
  }
  if (unsettledDebtOf(lines.filter((t) => t.at.getTime() > leftAt))) reasons.push("a refund or a promise of ours is not settled");
  for (const kind of c.signals) {
    const seen = p.signals.find((s) => s.kind === kind && s.at.getTime() >= since);
    if (seen) reasons.push(`${signalDef(book, kind).line ?? signalDef(book, kind).did} on ${day(seen.at)}`);
  }
  if (!reasons.length) return null;
  const charge = p.money.nextCharge?.at ?? p.money.plan?.periodEnd ?? null;
  if (charge && charge.getTime() > now.getTime() && charge.getTime() - now.getTime() <= c.chargeWithinDays * 86_400_000) reasons.push(`${p.money.nextCharge ? "next charge" : "their period ends"} on ${day(charge)}`);
  return { reasons, playId: c.play };
}

/** Whether the rules already give this person a play that keeps them (a rescue, a money deadline). */
export const hasSalesPlay = (book: Rulebook, playId: string | null) => ["rescue", "money"].includes((playId ? playById(book, playId) : undefined)?.group ?? "");

/** One person's case: their open request, the two proofs, how long they wait, why they may leave. */
export function supportCaseOf(book: Rulebook, p: PersonFacts, lines: readonly Touch[], now: Date): SupportCase | null {
  const request = openRequestOf(lines);
  if (!request) return null;
  const proof = customerProofOf(p, now);
  const hoursWaiting = request.waitingOn === "us" ? workingHours(request.movedAt, now) : 0;
  return { key: p.key, request, proof, hoursWaiting, late: hoursWaiting >= WORKING_DAY_HOURS, churnRisk: openRiskOf(book, request, now) };
}

/** The Support tab's order, nobody of it on the board: who waits on us first, the longest wait on top; then who we wait on, the oldest request first. */
export const supportLane = (cases: Iterable<SupportCase>): SupportCase[] =>
  [...cases].sort((a, b) => Number(b.request.waitingOn === "us") - Number(a.request.waitingOn === "us") || a.request.movedAt.getTime() - b.request.movedAt.getTime() || (a.key < b.key ? -1 : 1));
