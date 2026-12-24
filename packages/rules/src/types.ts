/**
 * The pipeline's one vocabulary. Pure: no store, no network, no clock (every rule takes `now`). A PERSON is anybody
 * a founder may write to: somebody with an account in the product (`accountId` set) or somebody who never signed up.
 * What is specific to one product (its signals, its usage ladder, its plays' wording, who fits) is DATA, declared in
 * a rulebook (`rulebook.ts`) the product's feed supplies. No rule here names a product.
 */

/** The stages every product has; a rulebook adds its own activation steps between `signed_up` and `trial`. */
const CORE_STAGES = ["signed_up", "trial", "trial_ended", "card_failed", "paying", "churned", "cold"] as const;
export type Stage = (typeof CORE_STAGES)[number] | (string & {});

export type Fit = "A" | "B" | "C";
export type Intent = "hot" | "warm" | "none";
/** Whether a founder action is due: P1 the same day, P2 within 48 hours, P3 left to the automatic emails, parked never. The ORDER is the score. */
export type Priority = "P1" | "P2" | "P3" | "parked";

export type EmailKind = "business" | "personal" | "throwaway";

/** One act that says "this person wants something now" or "money is about to move". Its kind is a key of the rulebook's catalogue. */
export type Signal = {
  kind: string;
  /** Where it was seen: the connector's or the feed's name. */
  source: string;
  at: Date;
  /** How many times in the window, when the source counts repeats. */
  count?: number;
  /** One short human line: the post's subject, the campaign's name. Never customer free text unmarked. */
  detail?: string;
  /** Money that came with it (a payment), in the currency's main unit, with the currency's code. */
  amount?: number;
  currency?: string;
};

/** The next amount the billing system will take, when one is coming. */
export type Charge = {
  /** In EUR; another currency converted at the source's flat rate. */
  amountEur: number;
  /** What will really be taken, when it is not billed in EUR. */
  own?: { amount: number; currency: string };
  at: Date;
  /** The plan and its period, as a founder says it ("Pro monthly"); null when it could not be read. */
  plan: string | null;
};

/** The subscription as it is billed: its own period and its own currency, nothing brought to a month or to EUR. */
export type Plan = {
  name: string | null;
  /** The billing period in months (1, 3, 12); null when it is not a number of months. */
  months: number | null;
  /** What one period costs after the discounts running now, and at list price, in `currency`. */
  amount: number;
  listAmount: number;
  /** Upper-case ISO: EUR, USD. */
  currency: string;
  /** The end of the period paid for: the renewal day, or the last day of access when a cancel is scheduled. */
  periodEnd: Date | null;
  /** The last charge above zero, when the invoices read reach it. */
  lastPaid: { amount: number; at: Date } | null;
  /** Who pays, when it is somebody else: this person is on an account whose plan another member pays for. */
  paidBy: string | null;
};

/** Credits bought one time (pay as you go), or the money of one given back. Never in `mrrEur`. */
export type TopUp = { kind: "paid" | "returned"; amount: number; currency: string; at: Date };

export type Money = {
  /** The plan as billed; null when not subscribed, or when billing was not read. */
  plan: Plan | null;
  /** Every top-up paid and every one given back, newest first. */
  topUps: TopUp[];
  /** List monthly revenue in EUR; 0 when not paying. */
  mrrEur: number;
  /** What they would pay a month once the first charge passes (a trial, a free period, a first charge failing); 0 otherwise. */
  wouldPayEur: number;
  /** The coming charge; null when none is coming (not subscribed, set to cancel) or its amount is unknown. */
  nextCharge: Charge | null;
  /** The subscription is live on a coupon that makes it free and never took money: read as a trial, said as a free period. */
  freePeriod: boolean;
  /** When the scheduled cancel was asked for, when we know. */
  cancelAskedAt: Date | null;
  /** When they took the offer made to keep them, if they did. */
  stayOfferTakenAt: Date | null;
  trialEndsAt: Date | null;
  cardFailedAt: Date | null;
  /** Access ends at this date because a cancel is scheduled. */
  cancelAt: Date | null;
  /** Trial set to cancel before its first charge. */
  trialCancelling: boolean;
};

/** What they did with the product: counts under the names the rulebook's usage ladder reads (a yes/no is 1 or 0). */
export type Usage = { lastActiveAt: Date | null; metrics: Record<string, number> };

export type Identity = {
  name: string | null;
  email: string | null;
  emailKind: EmailKind | null;
  /** ISO alpha-2, lowercase. */
  country: string | null;
  city: string | null;
  language: string | null;
  linkedinUrl: string | null;
  role: string | null;
  company: string | null;
  companySite: string | null;
  /** Persona card id, once a label was run; "none": read, no buyer; null: not read. */
  persona: string | null;
};

export type PersonFacts = {
  /** The one key of a person across the book. */
  key: string;
  /** Their account in the product; null for somebody who never signed up (stage `cold`). */
  accountId: string | null;
  identity: Identity;
  /** Yes/no answers the product holds about them, by the names the rulebook's fit reads. */
  flags: string[];
  signedUpAt: Date | null;
  /** Stage inputs the rules cannot derive from `usage`/`money` alone. */
  everTrial: boolean;
  everPaid: boolean;
  paying: boolean;
  inTrial: boolean;
  usage: Usage;
  money: Money;
  /** Newest first; only the last 90 days are loaded. */
  signals: Signal[];
  /** Newest first. */
  touches: Touch[];
  /** When they last wrote, by a signal too old for `signals`; and when a support line last answered them. */
  wroteAt?: Date;
  helpedAt?: Date;
};

export const CHANNELS = ["email", "linkedin", "call", "meeting", "whatsapp", "chat", "event"] as const;
export type Channel = (typeof CHANNELS)[number];
/**
 * `planned` is the next action, not yet done: its `at` is the day it is due. Every other outcome is a thing done.
 * `proposed`: a commercial proposal was sent; its note holds the reference, the amount and the scope (`deal.ts`).
 * `resolved`: a customer's support request was closed (`support.ts`); never the outcome of a sales line.
 * `let_be`: left as it is, on the founder's judgment: a quiet customer's old request is closed WITHOUT being called
 * resolved, or a next action resting on old history is dropped. Nothing is sent; the person's next message reopens it.
 * `decided`: a member's decision on a money claim (`support.ts`); it moves no request and is never a thing sent.
 */
export const OUTCOMES = ["sent", "talked", "no_answer", "replied", "booked", "proposed", "declined", "accepted", "skipped", "planned", "resolved", "let_be", "decided"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** One thing a founder did, and what came back. Written once; a correction supersedes it. */
export type Touch = {
  /** The stored line's id: what a correction of it names. Missing on a touch not read from the store. */
  id?: string;
  playId: string;
  channel: Channel;
  outcome: Outcome;
  note: string | null;
  /** Whose line it is: the owner's key (`config.owners`). */
  by: string;
  at: Date;
  /** When the line was written. Missing on a line imported from a system that did not keep it. */
  createdAt?: Date;
  /** The outside event a thing done was logged from (`gmail:<messageId>`): a person holds an id on one line only. */
  externalId?: string | null;
  /** Read on a channel by the collector, not logged by whoever did it: a fact about what was exchanged. It never closes or changes the next action. */
  collected?: true;
};

type BriefDepth = "full" | "profile" | "stored";

/** One type of action. Plays are data: the core ones in `plays.ts`, a product's own in its rulebook. */
export type Play = {
  id: string;
  label: string;
  group: "hand_raise" | "rescue" | "money" | "grow" | "cold";
  /** What a founder asks for, one line. */
  ask: string;
  channel: Channel;
  briefDepth: BriefDepth;
  /** When to stop: one line a founder reads. */
  stop: string;
  /** Only somebody who does not pay, or is about to stop, gets it: paying with no cancel after one is a win. */
  wins?: boolean;
  /** Only a trial or a customer gets it: neither any more after one is a loss. */
  keeps?: boolean;
};

/** One named reason of the score, as a founder reads it on a card. */
export type ScorePart = { label: string; points: number };
/** 0 to 100: the sum of its parts, the biggest first. */
export type Score = { total: number; parts: ScorePart[] };

/** Why a person is on the short list: an action is planned, a conversation is open, or they are among the day's new people. */
export type Focus = "planned" | "talking" | "new";

/** What the rules say about one person, at `now`. */
export type Ranked = {
  key: string;
  stage: Stage;
  fit: Fit;
  fitWhy: string[];
  intent: Intent;
  /** The strongest recent signal, when there is one. */
  lead: Signal | null;
  priority: Priority;
  /** The play to run, or null when no founder action is due. */
  playId: string | null;
  /** The date that makes it urgent (a charge, an access end), when there is one. */
  deadline: Date | null;
  /** One line a founder reads: why this person, why now. */
  why: string;
  /** The order of the work: who is worth a founder's hour first (`score.ts`). */
  score: Score;
};
