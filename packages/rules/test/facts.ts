import type { PersonFacts, Signal, Touch } from "../src/types.ts";

export const NOW = new Date("2026-12-03T12:00:00Z");
export const daysBefore = (n: number): Date => new Date(NOW.getTime() - n * 86_400_000);

/** Use as the product counts it: the tests say it by name, the rules read it as metrics. */
type Use = { searches: number; saved: number; linkedinConnected: boolean; invitationsSent: number; invitationsSent30d: number; messagesSent: number; aiDays: number; lastActiveAt: Date | null };

type Over = Partial<Omit<PersonFacts, "identity" | "usage" | "money" | "flags">> & {
  identity?: Partial<PersonFacts["identity"]>;
  usage?: Partial<Use>;
  money?: Partial<PersonFacts["money"]>;
  /** Answered "I don't use AI at work" in onboarding. */
  aiNone?: boolean;
};

/** A French signup on a company address who saved people and did nothing else: fit A, no intent. */
export function signup(over: Over = {}): PersonFacts {
  const { aiNone, usage, ...rest } = over;
  const { lastActiveAt, ...counts }: Use = { searches: 3, saved: 12, linkedinConnected: false, invitationsSent: 0, invitationsSent30d: 0, messagesSent: 0, aiDays: 0, lastActiveAt: null, ...usage };
  return {
    key: "u:1",
    accountId: "1",
    flags: aiNone ? ["no_ai_at_work"] : [],
    signedUpAt: daysBefore(40),
    everTrial: false,
    everPaid: false,
    paying: false,
    inTrial: false,
    signals: [],
    touches: [],
    ...rest,
    identity: {
      name: "Antoine",
      email: "antoine@acme.fr",
      emailKind: null,
      country: "fr",
      city: null,
      language: null,
      linkedinUrl: null,
      role: null,
      company: null,
      companySite: null,
      persona: null,
      ...over.identity,
    },
    usage: { lastActiveAt, metrics: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])) },
    money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false, ...over.money },
  };
}

/** Somebody who never signed up. */
export function coldLead(over: Over = {}): PersonFacts {
  return signup({ key: "l:9", accountId: null, signedUpAt: null, ...over, usage: { searches: 0, saved: 0, ...over.usage } });
}

export function signal(kind: string, daysOld: number, more: Partial<Signal> = {}): Signal {
  const source = kind.startsWith("cold_") ? "instantly" : kind.startsWith("public_") ? "signal" : "product";
  return { kind, source, at: daysBefore(daysOld), ...more };
}

export function touch(daysOld: number, more: Partial<Touch> = {}): Touch {
  return { playId: "checkout_left", channel: "email", outcome: "sent", note: null, by: "founder", at: daysBefore(daysOld), ...more };
}
