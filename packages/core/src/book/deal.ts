import { z } from "zod";
import type { FactRow, Store } from "@gtmsync/db";
import { strict } from "./strict.ts";

/**
 * WHO DECIDES, WHAT WAS QUOTED, WHAT THE OWNER LETS BE SAID. Kept as `fact` rows of the person, like `persona`: the
 * newest row of a field stands, every row is kept.
 *   stance       decides | uses | champion (uses it, carries it to the one who decides) | unknown
 *   decider      `{name, role}`: who decides when it is not them
 *   quote        the deal's quote: reference, currency, amounts, the options after it, valid until
 *   offer:<name> one smaller step the voice or a founder may offer, with its floor and the objections it answers;
 *                `approvedBy` and `approvedAt` only from a member signed in with Google on `/approve` (`http/approve.ts`):
 *                the tools refuse them, whoever calls. An offer nobody approved is never said.
 * A call brief says no amount that is not in the quote or in an approved offer (the kit's `call.cjs`).
 */
export const STANCES = ["decides", "uses", "champion", "unknown"] as const;
export const OFFER_FIELD = "offer:";
/** The offer row an owner writes to say no smaller step is allowed: the brief offers time with him, no amount. */
export const NO_OFFER = "none";

const text = z.string().trim().min(1);
/** A day, listed with its `format` only: zod would also list its 200-character leap-year pattern, which tells an assistant nothing more. */
export const day = z.iso.date().meta({ pattern: undefined });
const money = z.number().nonnegative();
const currency = z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217.");
const per = text.max(40).describe("What the amount buys: `once`, `month`, `meeting`, `3 months`…");
const amount = strict({ what: text.max(200).describe("As the quote writes it, in their language."), amount: money, per });

export const deciderShape = strict({ name: text.max(120), role: text.max(120) }).describe("Who decides, when it is not them: their name and role.");
export const quoteShape = strict({
    reference: z.string().trim().regex(/^\S+$/).describe("The document's own reference, without spaces."),
    currency,
    total: money.optional().describe("What the first step costs in all, when the quote says it."),
    amounts: z.array(amount).min(1).max(12).describe("Each priced part of the quote, as it is written."),
    options: z
      .array(strict({ name: text.max(40), what: text.max(300), amounts: z.array(amount).max(6).optional() }))
      .max(6)
      .optional()
      .describe("The choices the quote offers after the first step, each with its own amounts (none: nothing to pay)."),
    proofs: z
      .array(strict({ kind: z.string().regex(/^[a-z_]+$/).describe("What kind of proof, as the personas' objections name them (`proofKinds`): `market_study`, `price_benchmark`, `scope`, `limit`, `case`…"), says: text.max(400).describe("One sentence the voice may say, in their language, figures included.") }))
      .max(12)
      .optional()
      .describe("What was sent with the quote or is true of the deal, one sentence each: the call brief's proofs. Their figures may be said."),
    validUntil: day,
    source: text.max(300).describe("Where it was read: the mail or the document that carries it."),
  })
  .describe("The deal's quote, as sent. A new one replaces it.");
export const offerShape = strict({
    name: text.max(80).describe(`What it is called (\`small audit\`). \`${NO_OFFER}\`: no smaller step, time with the owner only.`),
    amount: money.optional(),
    currency: currency.optional(),
    floor: money.optional().describe("The lowest amount that may be said."),
    validUntil: day.optional(),
    forObjections: z.array(text.max(40)).max(10).optional().describe("The objection ids of the person's persona it answers (`price`, `timing`…)."),
    approvedBy: text.optional().describe("Never through this tool: the owner approves on the board (`/approve`), signed in with Google."),
  })
  .describe("A smaller step to offer: written here as a draft, said only once the owner approved it on the board.");
export type Quote = z.infer<typeof quoteShape>;
export type Offer = z.infer<typeof offerShape> & { approvedAt?: string };

/** An offer as it may be written: a named step with its amount, floor and currency together, or `none`. */
export function offerFault(o: z.infer<typeof offerShape>): string | null {
  if (o.name === NO_OFFER) return o.amount === undefined && o.floor === undefined ? null : `\`${NO_OFFER}\` carries no amount.`;
  if (o.amount === undefined || !o.currency || o.floor === undefined) return "An offer says its `amount`, `currency` and `floor`.";
  if (o.floor > o.amount) return "`floor` is above `amount`.";
  if (!o.forObjections?.length) return "An offer names the objections it answers (`forObjections`).";
  return null;
}

/** The rows `log` writes for a quote and an offer (the offer as a draft: never approved here). */
export function dealFacts(quote: Quote | undefined, offer: z.infer<typeof offerShape> | undefined): { field: string; value: string; source: string | null }[] {
  const { approvedBy: _a, ...draft } = offer ?? ({} as z.infer<typeof offerShape>);
  return [
    ...(quote ? [{ field: "quote", value: JSON.stringify(quote), source: quote.source }] : []),
    ...(offer ? [{ field: `${OFFER_FIELD}${offer.name}`, value: JSON.stringify(draft), source: null }] : []),
  ];
}

const parsed = <T>(v: string | null): T | null => {
  try {
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};
const said = (r: FactRow | undefined) => (r ? { value: r.value, source: r.source, by: r.by, at: r.at } : null);

/** One person's buyer facts and deal, each with where it came from: what `ask` shows and the call brief reads. */
export async function dealOf(store: Store, person: string, now: Date) {
  const rows = await store.facts(person);
  const get = (f: string) => rows.find((r) => r.field === f);
  const decider = get("decider");
  const quote = get("quote");
  const quoted = quote ? parsed<Quote>(quote.value) : null;
  const today = now.toISOString().slice(0, 10);
  const offers = rows
    .filter((r) => r.field.startsWith(OFFER_FIELD))
    .map((r) => ({ ...parsed<Offer>(r.value)!, by: r.by, writtenAt: r.at }))
    .filter((o) => o.name)
    .map((o) => ({ ...o, approved: Boolean(o.approvedBy && o.approvedAt) && (!o.validUntil || o.validUntil >= today) }));
  return {
    buyer: {
      persona: said(get("persona")),
      stance: said(get("stance")),
      decider: decider ? { ...said(decider)!, value: parsed<{ name: string; role: string }>(decider.value) } : null,
    },
    quote: quoted && quote ? { ...quoted, expired: quoted.validUntil < today, at: quote.at } : null,
    offers,
  };
}
