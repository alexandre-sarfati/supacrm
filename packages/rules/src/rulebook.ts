/**
 * THE RULEBOOK: everything about ONE product the rules read, as data. The rules are the same for every product; the
 * rulebook says which signals exist and what each is worth, how use is counted, who fits, and how the plays are
 * worded. A product's feed supplies it (`docs/architecture.md`, "The feed"); `rulebookOf` lays it over the core one, which
 * holds what every product has (billing states, conversations, cold outreach). Pure.
 */
import { CORE_PLAYS } from "./plays.ts";
import type { Play } from "./types.ts";

type Strength = "strong" | "weak" | "never";

/**
 * What the rules need to know of a signal beyond its strength:
 *   purchase       they went to pay (a checkout): the line says whether they ever paid
 *   paywall        the product refused them for want of a plan: a churned customer's is a win-back
 *   cancel, cancel_reason, charge_failed   states the money rules own: no hand-raise by themselves
 *   trial_started  the day the trial plays count from
 *   reached_out    OUR act, not theirs: it only keeps a cold lead in the pipe
 */
type SignalRole = "purchase" | "paywall" | "cancel" | "cancel_reason" | "charge_failed" | "trial_started" | "reached_out";

type SignalDef = {
  /** strong: they asked for the product or for us, or money is moving. weak: they came closer. never: counts for nothing alone. */
  strength: Strength;
  /** On the card, before "today" or "3 days ago": "Opened the checkout". */
  did: string;
  /** In the line that says why now: "Refused at the paywall inside their AI". Defaults to `did`. */
  line?: string;
  /** They wrote or spoke to us: answered the same day whatever the fit, and always news after a touch. */
  spoke?: boolean;
  role?: SignalRole;
  /** The play a hand-raise of this kind gets, when it is not the stage's own. */
  play?: string;
};

/** A count as words: `[one, many]` with `{n}` for the number, or one text for both. */
type Counted = string | readonly [one: string, many: string];

type UsageBook = {
  /**
   * How far they went, the furthest first: the first step whose metric reaches `atLeast` gives the share of the
   * score's use part and its words. `heavy` steps make a poor fit count as an average one.
   */
  ladder: ReadonlyArray<{ metric: string; atLeast: number; share: number; label: Counted; heavy?: boolean }>;
  /** What they did, as half a line ("12 invitations sent"): the first metric above zero. */
  lines: ReadonlyArray<{ metric: string; line: Counted }>;
  nothing: string;
  /** The act the product exists for: a trial with none of it is the mid-point play, a customer with `happyAt` is a happy one. */
  core: { metric: string; recent: string; happyAt: number; noneYet: string };
  /** The activation stages between `signed_up` and `trial`, the furthest first: reached when the metric is above zero. */
  stages: ReadonlyArray<{ stage: string; metric: string }>;
  /** What the silent-payer line says of somebody never seen. */
  neverSeen: string;
};

type FitBook = {
  /** Countries where almost nobody buys: fit C. `why` follows the country in the reason. */
  low: { countries: readonly string[]; why: string };
  /** Countries where people buy most: fit A alone. */
  home: { countries: readonly string[]; label: string };
  /** Countries where a company address means a company that can pay: fit A with one. */
  business: { countries: readonly string[] };
  /** A flag of the person that makes them fit C, with the reason said. */
  against: Record<string, string>;
};

export type Rulebook = {
  signals: Record<string, SignalDef>;
  usage: UsageBook;
  fit: FitBook;
  plays: readonly Play[];
  /** An activation stage whose old signups are worked as cold people: `play` after `days` since signup. */
  oldBase?: { stage: string; days: number; play: string };
  /** What says a customer may leave after a support case (`support.ts`). */
  churn: ChurnBook;
};

type ChurnBook = {
  /** Signal kinds that say a customer may leave: read for `days`. */
  signals: readonly string[];
  days: number;
  /** A request that waited on us this many working days, open or closed since, is a bad case. */
  lateWorkingDays: number;
  /** A charge or a renewal this close after a bad case is a reason of its own. */
  chargeWithinDays: number;
  /** The keeping play they are given when the rules give them no rescue or money play of their own. */
  play: string;
};

const CORE_CHURN: ChurnBook = { signals: ["call_missed_by_us", "complaint", "usage_dropped_after_support", "refund_asked"], days: 90, lateWorkingDays: 5, chargeWithinDays: 30, play: "keep_after_support" };

/** The signals every product has: billing states, conversations, cold outreach, public posts. */
const CORE_SIGNALS: Record<string, SignalDef> = {
  checkout_opened: { strength: "strong", did: "Opened the checkout", role: "purchase", play: "checkout_left" },
  plan_chosen: { strength: "strong", did: "Chose a plan", role: "purchase", play: "checkout_left" },
  email_clicked: { strength: "weak", did: "Clicked our email" },
  email_replied: { strength: "strong", did: "Replied to our email", spoke: true, play: "cold_reply" },
  trial_started: { strength: "never", did: "Started a trial", role: "trial_started" },
  card_failed: { strength: "strong", did: "Card failed", role: "charge_failed" },
  cancel_scheduled: { strength: "strong", did: "Scheduled a cancel", role: "cancel" },
  cancel_reason_given: { strength: "weak", did: "Said why they cancel", line: "Gave a reason to cancel", role: "cancel_reason" },
  cold_email_opened: { strength: "never", did: "Opened the cold email" },
  cold_email_clicked: { strength: "weak", did: "Clicked the cold email", play: "cold_reply" },
  cold_email_replied: { strength: "strong", did: "Replied to the cold email", spoke: true, play: "cold_reply" },
  cold_interested: { strength: "strong", did: "Interested (cold campaign)", line: "Marked interested in the cold campaign", spoke: true, play: "cold_reply" },
  public_post: { strength: "weak", did: "Posted on our subject", line: "Wrote a post on our subject", play: "cold_market_post" },
  public_comment: { strength: "weak", did: "Commented in our market", line: "Commented in a market we map", play: "cold_market_comment" },
  call_booked: { strength: "strong", did: "Booked a call", spoke: true },
  talk_to_us: { strength: "strong", did: "Filled the talk-to-us form", spoke: true },
  wrote_to_us: { strength: "strong", did: "Wrote to us", spoke: true },
  invitation_accepted: { strength: "weak", did: "Accepted our LinkedIn invitation", line: "Accepted the founder's LinkedIn invitation" },
  // A deal above self-serve, asked in their own words (a quote, several seats, the work done for them): a founder's call.
  bigger_deal_asked: { strength: "strong", did: "Asked for a bigger deal", line: "Asked for a quote, several seats or the work done for them", spoke: true },
  // After a support case (`support.ts`, "Churn risk"): they count for no point, they bring a customer back on the board.
  call_missed_by_us: { strength: "never", did: "We missed their call", line: "We missed a call they booked" },
  complaint: { strength: "never", did: "Complained", line: "Complained in their own words" },
  usage_dropped_after_support: { strength: "never", did: "Uses it less since their request", line: "Uses the product less since their request" },
  refund_asked: { strength: "never", did: "Asked for a refund", line: "Asked for their money back" },
  we_reached_out: { strength: "never", did: "We reached out", line: "We reached out, no answer yet", role: "reached_out" },
};

/** A product nobody described: use is "seen or not", nobody fits better than anybody. */
const CORE_RULEBOOK: Rulebook = {
  signals: CORE_SIGNALS,
  usage: { ladder: [], lines: [], nothing: "nothing done in the product yet", core: { metric: "core", recent: "core30d", happyAt: Infinity, noneYet: "nothing done yet" }, stages: [], neverSeen: "never seen in the product" },
  fit: { low: { countries: [], why: "" }, home: { countries: [], label: "Home market" }, business: { countries: [] }, against: {} },
  plays: CORE_PLAYS,
  churn: CORE_CHURN,
};

/** What a feed's catalogue may say: any part of a rulebook. */
export type Catalogue = Partial<Omit<Rulebook, "plays" | "churn">> & { plays?: readonly Play[]; churn?: Partial<ChurnBook> };

/** A product's catalogue laid over the core: its signals and plays are added (the same id replaces), the rest is its own. */
export function rulebookOf(c: Catalogue): Rulebook {
  const plays = new Map(CORE_PLAYS.map((p) => [p.id, p]));
  for (const p of c.plays ?? []) plays.set(p.id, p);
  return {
    signals: { ...CORE_SIGNALS, ...c.signals },
    usage: c.usage ?? CORE_RULEBOOK.usage,
    fit: c.fit ?? CORE_RULEBOOK.fit,
    plays: [...plays.values()],
    ...(c.oldBase ? { oldBase: c.oldBase } : {}),
    churn: { ...CORE_CHURN, ...c.churn },
  };
}

/** A signal's definition; a kind the catalogue does not hold counts for nothing and is said as written. */
export function signalDef(book: Rulebook, kind: string): SignalDef {
  return book.signals[kind] ?? { strength: "never", did: kind.replace(/_/g, " ") };
}

export const metric = (usage: { metrics: Record<string, number> }, name: string): number => usage.metrics[name] ?? 0;

/** "1 invitation", "12 invitations". */
export function counted(words: Counted, n: number): string {
  const text = typeof words === "string" ? words : n === 1 ? words[0] : words[1];
  return text.replace("{n}", String(n));
}
