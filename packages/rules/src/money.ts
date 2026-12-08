/**
 * MONEY IN WORDS: the one place a plan, a charge and a top-up become what a founder reads. Always the amount Stripe
 * takes, in the currency it takes it in, for the period it takes it for, with the full date: a yearly plan in USD
 * never reads as euros a month.
 */
import type { Charge, Money, Plan, TopUp } from "./types.ts";

const dayOf = (d: Date): string => d.toISOString().slice(0, 10);
const amountOf = (amount: number, currency: string): string => `${Number.isInteger(amount) ? amount : amount.toFixed(2)} ${currency}`;

const PERIODS: Record<number, string> = { 1: "a month", 3: "every 3 months", 12: "a year" };
const periodOf = (months: number | null): string => (months === null ? "a period" : (PERIODS[months] ?? `every ${months} months`));

/** "564 USD a year", "99 EUR a month". The amount after the discounts running now. */
export const planPrice = (p: Plan): string => `${amountOf(p.amount, p.currency)} ${periodOf(p.months)}`;

/** What a coming charge takes: "564 USD", else the EUR figure. */
export const chargeAmount = (c: Pick<Charge, "amountEur" | "own">): string => (c.own ? amountOf(c.own.amount, c.own.currency) : `${Math.round(c.amountEur)} EUR`);

/** What a payer pays: the plan as billed when Stripe gave it, else the monthly EUR figure. */
export function paysWords(m: Pick<Money, "plan" | "mrrEur">): string | null {
  if (m.plan && !m.plan.paidBy && m.plan.amount > 0) return planPrice(m.plan);
  return m.mrrEur > 0 ? `${Math.round(m.mrrEur)} EUR a month` : null;
}

/**
 * The plan in one sentence: name, price and period, what is taken now when a discount runs, the last charge, and
 * what comes next (the renewal, the first charge after a free period, or the end of access). Null with no plan.
 */
export function planWords(m: Pick<Money, "plan" | "nextCharge" | "cancelAt" | "trialEndsAt" | "trialCancelling" | "freePeriod">): string | null {
  const p = m.plan;
  if (!p) return null;
  const list = `${amountOf(p.listAmount, p.currency)} ${periodOf(p.months)}`;
  const head = `${p.name ?? "Plan"}: ${list}`;
  if (p.paidBy) return `${head}, paid by ${p.paidBy}, the Stripe customer: this person is on that workspace and pays nothing`;
  const parts = [head];
  if (p.amount !== p.listAmount) parts.push(p.amount === 0 ? "nothing charged now (a coupon)" : `${amountOf(p.amount, p.currency)} now (a discount)`);
  parts.push(p.lastPaid ? `last paid ${amountOf(p.lastPaid.amount, p.currency)} on ${dayOf(p.lastPaid.at)}` : m.freePeriod ? "never charged" : "last charge not in the invoices read");
  const ends = m.cancelAt ?? (m.trialCancelling ? m.trialEndsAt : null);
  if (ends) parts.push(`cancel scheduled: access ends ${dayOf(ends)}, no renewal`);
  else if (m.nextCharge) parts.push(`${p.lastPaid ? "renews" : "first charge"} ${dayOf(m.nextCharge.at)} for ${chargeAmount(m.nextCharge)}`);
  else if (p.periodEnd) parts.push(`period ends ${dayOf(p.periodEnd)}`);
  return parts.join(", ");
}

/** "10 EUR of credits paid 2026-11-29", "10 EUR of credits given back 2026-12-01". */
export const topUpWords = (t: TopUp): string => `${amountOf(t.amount, t.currency)} of credits ${t.kind === "paid" ? "paid" : "given back"} ${dayOf(t.at)}`;
