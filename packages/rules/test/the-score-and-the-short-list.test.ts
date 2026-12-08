import { describe, expect, it } from "./expect.ts";
import { FOCUS_COLD_PER_DAY, FOCUS_NEW_PER_DAY, focusOf, nextActionOf, rank } from "./book.ts";
import type { Priority, Touch } from "../src/types.ts";
import { coldLead, daysBefore, NOW, signal, signup, touch } from "./facts.ts";

const scoreOf = (...a: Parameters<typeof signup>) => rank(signup(...a), NOW).score;

describe("the score: named parts a founder reads on the card", () => {
  it("adds up what the person is worth and why now, the biggest reason first", () => {
    const s = scoreOf({ usage: { linkedinConnected: true, invitationsSent: 30, lastActiveAt: daysBefore(0) }, signals: [signal("checkout_opened", 0)] });
    expect(s).toEqual({
      total: 55,
      parts: [
        { label: "Opened the checkout today", points: 25 },
        { label: "French-speaking country (FR)", points: 20 },
        { label: "30 invitations, seen today", points: 10 },
      ],
    });
  });

  it("a hand-raise loses its worth by the day, and a click is worth less than a checkout", () => {
    const at = (kind: Parameters<typeof signal>[0], days: number) => scoreOf({ signals: [signal(kind, days)] }).parts.find((p) => /checkout|Clicked/.test(p.label))?.points;
    expect([at("checkout_opened", 0.5), at("checkout_opened", 2), at("checkout_opened", 6), at("checkout_opened", 12), at("checkout_opened", 20)]).toEqual([25, 20, 13, 6, undefined]);
    expect(at("email_clicked", 0.5)).toBe(10);
  });

  it("whoever wrote to us today is at the top whatever else is true of them", () => {
    const replied = scoreOf({ identity: { email: "sam@gmail.com", country: "us" }, signals: [signal("email_replied", 0)] });
    expect(replied.parts[0]).toEqual({ label: "Replied to our email today", points: 25 });
  });

  it("whoever asks for a bigger deal (a quote, several seats, the work done for them) is a hand-raise at full worth", () => {
    const asked = scoreOf({ signals: [signal("bigger_deal_asked", 0, { source: "founder", detail: "a price for 16 to 20 seats" })] });
    expect(asked.parts[0]).toEqual({ label: "Asked for a bigger deal today", points: 25 });
    expect(asked.total).toBeGreaterThan(scoreOf({ signals: [signal("email_clicked", 0)] }).total);
  });

  it("a cancel dated weeks away does not outrank today's hand-raise; in its last days it does", () => {
    const customer = { paying: true, everPaid: true, everTrial: true, usage: { invitationsSent: 595, invitationsSent30d: 80, lastActiveAt: daysBefore(0) } };
    const farCancel = scoreOf({ ...customer, money: { mrrEur: 99, cancelAt: daysBefore(-22), cancelAskedAt: daysBefore(8) }, signals: [signal("cancel_scheduled", 8)] });
    const paywallToday = scoreOf({ everTrial: true, usage: { saved: 46, lastActiveAt: daysBefore(0) }, signals: [signal("paywall_hit", 0, { count: 4 })] });
    const lastDays = scoreOf({ ...customer, money: { mrrEur: 99, cancelAt: daysBefore(-2), cancelAskedAt: daysBefore(1) }, signals: [signal("cancel_scheduled", 1)] });
    expect(farCancel.total).toBeLessThan(paywallToday.total);
    expect(lastDays.total).toBeGreaterThan(paywallToday.total);
    expect(lastDays.parts.map((p) => p.label)).toContain("Access ends in 2 days");
  });

  it("an unpaid charge counts once, and a checkout opened by somebody already in trial is no question any more", () => {
    const failed = scoreOf({ everTrial: true, money: { cardFailedAt: daysBefore(2), wouldPayEur: 99 }, signals: [signal("card_failed", 2)] });
    expect(failed.parts.filter((p) => p.label.startsWith("Card failed"))).toEqual([{ label: "Card failed 2 days ago, unpaid", points: 10 }]);
    expect(failed.parts).toContainEqual({ label: "99 EUR a month once charged", points: 8 });
    const trial = scoreOf({ everTrial: true, inTrial: true, money: { trialEndsAt: daysBefore(-8) }, signals: [signal("checkout_opened", 0)] });
    expect(trial.parts.some((p) => p.label.startsWith("Opened the checkout"))).toBe(false);
  });

  it("fit C scores nothing for who they are, unless they use the product heavily", () => {
    expect(scoreOf({ identity: { country: "in" } }).parts.some((p) => /fit|country/i.test(p.label))).toBe(false);
    expect(scoreOf({ identity: { country: "in" }, usage: { invitationsSent: 60 } }).parts).toContainEqual({ label: "Heavy use despite a poor fit", points: 10 });
  });

  it("never passes 100 and leaves out the parts worth nothing", () => {
    const all = scoreOf({
      paying: true, everPaid: true, everTrial: true,
      usage: { invitationsSent: 900, lastActiveAt: daysBefore(0) },
      money: { mrrEur: 299, cancelAt: daysBefore(-1), cancelAskedAt: daysBefore(0) },
      signals: [signal("email_replied", 0), signal("cancel_scheduled", 0)],
    });
    expect(all.total).toBe(100);
    expect(scoreOf({ identity: { email: "x@gmail.com", country: "us" }, usage: { searches: 0, saved: 0 } })).toEqual({ total: 10, parts: [{ label: "Average fit: Country US", points: 10 }] });
  });
});

describe("the next action", () => {
  const planned = (dueIn: number, writtenDaysAgo?: number): Touch => touch(-dueIn, { outcome: "planned", channel: "call", ...(writtenDaysAgo === undefined ? {} : { createdAt: daysBefore(writtenDaysAgo) }) });

  it("is the plan written last: a plan moved to an earlier day replaces the older one", () => {
    const later = planned(7, 2);
    const earlier = planned(1, 1);
    expect(nextActionOf([later, earlier])).toBe(earlier);
  });

  it("stands when made after today's call and due today, and is closed by a thing done after it was written", () => {
    const called = touch(0.1, { outcome: "talked", channel: "call", createdAt: daysBefore(0.1) });
    const plan = { ...planned(0, 0.05), at: daysBefore(0.5) };
    expect(nextActionOf([called, plan])).toBe(plan);
    expect(nextActionOf([plan, touch(0.01, { createdAt: daysBefore(0.01) })])).toBeNull();
  });

  it("stands through a line the collector read, a mail sent or their reply alike", () => {
    const plan = { ...planned(0, 0.05), at: daysBefore(0.5) };
    expect(nextActionOf([plan, touch(0.01, { outcome: "sent", createdAt: daysBefore(0.01), collected: true })])).toBe(plan);
    expect(nextActionOf([plan, touch(0.01, { outcome: "replied", createdAt: daysBefore(0.01), collected: true })])).toBe(plan);
  });

  it("without the written date, reads the due day alone", () => {
    expect(nextActionOf([planned(2), touch(1)])).not.toBeNull();
    expect(nextActionOf([planned(-2), touch(1)])).toBeNull();
  });
});

describe("the short list a founder works", () => {
  const row = (key: string, total: number, priority: Priority = "P1") => ({ key, priority, score: { total } });
  const none = () => [];

  it("takes the day's fifteen by score among the people an action is due for; the rest wait", () => {
    const rows = [...Array.from({ length: 30 }, (_, i) => row(`u:${i}`, i)), row("u:auto", 90, "P3"), row("u:parked", 95, "parked")];
    const focus = focusOf(rows, none, NOW);
    expect([...focus.keys()].sort()).toEqual(Array.from({ length: FOCUS_NEW_PER_DAY }, (_, i) => `u:${29 - i}`).sort());
    expect(new Set(focus.values())).toEqual(new Set(["new"]));
  });

  it("keeps five of the places for people who never signed up, and gives them back when no cold lead is due", () => {
    const signups = Array.from({ length: 30 }, (_, i) => row(`u:${i}`, 40 + i));
    const cold = Array.from({ length: 8 }, (_, i) => row(`l:${i}`, 20 + i, "P2"));
    const focus = focusOf([...signups, ...cold], none, NOW);
    const keys = [...focus.keys()];
    expect(keys.filter((k) => k.startsWith("l:")).sort()).toEqual(["l:3", "l:4", "l:5", "l:6", "l:7"]);
    expect(keys.filter((k) => k.startsWith("u:"))).toHaveLength(FOCUS_NEW_PER_DAY - FOCUS_COLD_PER_DAY);
    expect(focusOf([...signups, ...cold.slice(0, 2)], none, NOW).size).toBe(FOCUS_NEW_PER_DAY);
  });

  it("always lists a planned action and an open conversation, on top of the day's new people", () => {
    const rows = [...Array.from({ length: 20 }, (_, i) => row(`u:${i}`, i)), row("u:planned", 5, "parked"), row("u:talking", 5, "P3"), row("u:said-no", 5, "P3"), row("u:tried", 5, "P3")];
    const touches: Record<string, Touch[]> = {
      "u:planned": [touch(-3, { outcome: "planned" })],
      "u:talking": [touch(4, { outcome: "no_answer" }), touch(12, { outcome: "replied" })],
      "u:said-no": [touch(2, { outcome: "declined" }), touch(12, { outcome: "replied" })],
      "u:tried": [touch(3)],
    };
    const focus = focusOf(rows, (key) => touches[key] ?? [], NOW);
    expect(focus.get("u:planned")).toBe("planned");
    expect(focus.get("u:talking")).toBe("talking");
    expect(focus.has("u:said-no")).toBe(false);
    expect(focus.has("u:tried")).toBe(false);
    expect([...focus.values()].filter((f) => f === "new")).toHaveLength(FOCUS_NEW_PER_DAY);
  });

  it("does not refill behind the work: a person first worked today uses one of the day's places", () => {
    const rows = Array.from({ length: 30 }, (_, i) => row(`u:${i}`, i));
    const touches: Record<string, Touch[]> = { "u:29": [touch(0)], "u:28": [touch(0), touch(0, { outcome: "planned" })] };
    const focus = focusOf(rows, (key) => touches[key] ?? [], NOW);
    expect(focus.has("u:29")).toBe(false);
    expect([...focus.values()].filter((f) => f === "new")).toHaveLength(FOCUS_NEW_PER_DAY - 2);
    expect(focus.has("u:14")).toBe(false);
  });

  it("a cold buyer who commented this week is scored on who they are and what they did", () => {
    const r = rank(coldLead({ identity: { email: null, country: "de", persona: "outbound_agency" }, signals: [signal("public_comment", 2)] }), NOW);
    expect(r.score).toEqual({ total: 28, parts: [{ label: "Persona outbound agency", points: 20 }, { label: "Commented in our market 2 days ago", points: 8 }] });
  });
});
