import { describe, expect, it } from "./expect.ts";
import { chargeAmount, paysWords, planWords, topUpWords } from "../src/money.ts";
import type { Money, Plan } from "../src/types.ts";
import { signup } from "./facts.ts";

const plan = (over: Partial<Plan> = {}): Plan => ({ name: "Pro monthly", months: 1, amount: 99, listAmount: 99, currency: "EUR", periodEnd: new Date("2026-12-25T10:00:00Z"), lastPaid: null, paidBy: null, ...over });
const money = (over: Partial<Money> = {}): Money => ({ ...signup().money, ...over });

describe("money in words", () => {
  it("says a plan as it is billed: its own period, its own currency, the full dates", () => {
    const at = new Date("2027-06-02T21:52:18Z");
    const yearly = plan({ name: "Pro yearly", months: 12, amount: 564, listAmount: 564, currency: "USD", periodEnd: at, lastPaid: { amount: 564, at: new Date("2026-06-02T21:52:18Z") } });
    const m = money({ mrrEur: 40, plan: yearly, nextCharge: { amountEur: 485, at, plan: "Pro yearly", own: { amount: 564, currency: "USD" } } });
    expect(paysWords(m)).toBe("564 USD a year");
    expect(planWords(m)).toBe("Pro yearly: 564 USD a year, last paid 564 USD on 2026-06-02, renews 2027-06-02 for 564 USD");
    expect(planWords({ ...m, nextCharge: null, cancelAt: at })).toBe("Pro yearly: 564 USD a year, last paid 564 USD on 2026-06-02, cancel scheduled: access ends 2027-06-02, no renewal");
  });

  it("falls back to euros a month when Stripe gave no plan, and says nothing with no money", () => {
    expect(paysWords(money({ mrrEur: 99 }))).toBe("99 EUR a month");
    expect(paysWords(money())).toBeNull();
    expect(planWords(money())).toBeNull();
    expect(chargeAmount({ amountEur: 49.4 })).toBe("49 EUR");
  });

  it("says a discount running, a free period never charged, and a plan somebody else pays", () => {
    expect(planWords(money({ plan: plan({ amount: 49.5, lastPaid: { amount: 49.5, at: new Date("2026-11-25T10:00:00Z") } }) }))).toBe(
      "Pro monthly: 99 EUR a month, 49.50 EUR now (a discount), last paid 49.50 EUR on 2026-11-25, period ends 2026-12-25",
    );
    const end = new Date("2026-12-25T10:00:00Z");
    expect(planWords(money({ plan: plan({ amount: 0 }), freePeriod: true, trialCancelling: true, trialEndsAt: end }))).toBe(
      "Pro monthly: 99 EUR a month, nothing charged now (a coupon), never charged, cancel scheduled: access ends 2026-12-25, no renewal",
    );
    const shared = money({ plan: plan({ paidBy: "dario@cabinet.example (Mucedda)" }) });
    expect(planWords(shared)).toContain("paid by dario@cabinet.example (Mucedda)");
    expect(paysWords(shared)).toBeNull();
  });

  it("says a top-up paid and one given back", () => {
    const at = new Date("2026-11-29T17:46:40Z");
    expect(topUpWords({ kind: "paid", amount: 10, currency: "EUR", at })).toBe("10 EUR of credits paid 2026-11-29");
    expect(topUpWords({ kind: "returned", amount: 10, currency: "EUR", at })).toBe("10 EUR of credits given back 2026-11-29");
  });
});
