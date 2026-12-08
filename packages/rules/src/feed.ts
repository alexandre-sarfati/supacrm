// THE FEED: what a product hands the book about the people who have an account in it. One JSON document
// (docs/architecture.md, "The feed"). The product computes nothing about sales: it says who they are, what they did and where their
// money stands; the rules decide. Unknown is null, never 0 or "".
import type { Identity, Money, PersonFacts, Signal, Usage } from "./index.ts";

/** One account of the product, as its feed says it. Dates are ISO strings on the wire. */
export type FeedPerson = {
  /** The account's stable id in the product. */
  id: string;
  /** The key the book gives a person it did not know yet; left out, the book makes one. Lets old links keep working. */
  key?: string;
  identity: Identity;
  flags: string[];
  signedUpAt: string | null;
  everTrial: boolean;
  everPaid: boolean;
  paying: boolean;
  inTrial: boolean;
  usage: Wire<Usage>;
  money: Wire<Money>;
  /** What they did in the product in the last 90 days, by the kinds of the catalogue. */
  signals: Wire<Signal>[];
  /** Anything else worth showing, kept as given (a phone number, the page they came in by). No rule reads it. */
  extra?: Record<string, unknown>;
};

export type Feed = {
  source: string;
  readAt: string;
  people: FeedPerson[];
};

/** A type as JSON carries it: every Date is a string. */
type Wire<T> = T extends Date ? string : T extends (infer U)[] ? Wire<U>[] : T extends object ? { [K in keyof T]: Wire<T[K]> } : T;

const date = (v: string | null | undefined): Date | null => (v ? new Date(v) : null);

/** The feed's person as the rules read it, without what the book adds (key, outside signals, touches). */
export function factsOfFeed(p: FeedPerson): Omit<PersonFacts, "key" | "touches"> {
  const m = p.money;
  return {
    accountId: p.id,
    identity: p.identity,
    flags: p.flags ?? [],
    signedUpAt: date(p.signedUpAt),
    everTrial: p.everTrial,
    everPaid: p.everPaid,
    paying: p.paying,
    inTrial: p.inTrial,
    usage: { lastActiveAt: date(p.usage.lastActiveAt), metrics: p.usage.metrics ?? {} },
    money: {
      ...m,
      plan: m.plan ? { ...m.plan, periodEnd: date(m.plan.periodEnd), lastPaid: m.plan.lastPaid ? { amount: m.plan.lastPaid.amount, at: new Date(m.plan.lastPaid.at) } : null } : null,
      topUps: (m.topUps ?? []).map((t) => ({ ...t, at: new Date(t.at) })),
      nextCharge: m.nextCharge ? { ...m.nextCharge, at: new Date(m.nextCharge.at) } : null,
      cancelAskedAt: date(m.cancelAskedAt),
      stayOfferTakenAt: date(m.stayOfferTakenAt),
      trialEndsAt: date(m.trialEndsAt),
      cardFailedAt: date(m.cardFailedAt),
      cancelAt: date(m.cancelAt),
    },
    signals: (p.signals ?? []).map((s) => ({ ...s, at: new Date(s.at) })),
  };
}

export function assertFeed(v: unknown, name: string): Feed {
  const f = v as Partial<Feed> | null;
  if (!f || typeof f.source !== "string" || !Array.isArray(f.people)) throw new Error(`${name}: not a feed (source and people[] expected, docs/architecture.md, "The feed")`);
  return f as Feed;
}
