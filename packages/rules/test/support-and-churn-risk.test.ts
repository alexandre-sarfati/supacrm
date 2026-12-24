// SUPPORT IS NOT SALES (`src/support.ts`): who is a customer, where a request stands, how long they waited, who
// comes back on the board as a churn risk once it is closed, and what the repair list catches (`src/invariants.ts`).
// NOW is Thursday 2026-12-03 12:00 UTC.
import { describe, expect, it } from "./expect.ts";
import { BOOK, brokenInvariants, churnRiskOf, closedOf, customerProofOf, focusOf, openRequestOf, openRiskOf, pipelineOf, supportCaseOf, supportLane, supportNote, unsettledDebtOf, workingHours } from "./book.ts";
import type { PersonFacts, Touch } from "./book.ts";
import { NOW, daysBefore, signal, signup, touch } from "./facts.ts";

const plan = { name: "Pro", months: 1, amount: 49, listAmount: 49, currency: "EUR", periodEnd: daysBefore(-40), lastPaid: { amount: 49, at: daysBefore(10) }, paidBy: null };
/** A customer by both proofs: billed and not on a trial, used yesterday. */
const customer = (money: Partial<PersonFacts["money"]> = {}, more: Partial<PersonFacts> = {}) => signup({ paying: true, everPaid: true, usage: { lastActiveAt: daysBefore(1) }, money: { mrrEur: 49, plan, ...money }, ...more });
const line = (daysOld: number, outcome: Touch["outcome"], note: string | null = supportNote("blocked", null, "Export fails")) => touch(daysOld, { playId: "support", outcome, note });

describe("an open request", () => {
  it("stands where its newest line says, began with its oldest, and keeps the words of the line that said them", () => {
    const r = openRequestOf([line(1, "sent", null), line(3, "replied", supportNote("degraded", "cancel", "Wants out")), touch(0, { outcome: "replied", note: "a sales reply" })])!;
    expect(r).toMatchObject({ asked: "Wants out", severity: "degraded", kind: "cancel", waitingOn: "them", since: daysBefore(3), movedAt: daysBefore(1) });
    expect(openRequestOf([line(3, "replied")])!.waitingOn).toBe("us");
    // Writing to us again while we owe the answer does not restart the wait; our answer does.
    expect(openRequestOf([line(9, "replied"), line(1, "replied", null)])!.movedAt).toEqual(daysBefore(9));
    expect(openRequestOf([line(9, "replied"), line(5, "sent", null), line(1, "replied", null)])!.movedAt).toEqual(daysBefore(1));
  });

  it("is closed by `resolved`; a line after it opens a new one", () => {
    expect(openRequestOf([line(3, "replied"), line(1, "resolved", null)])).toBeNull();
    expect(openRequestOf([line(5, "replied"), line(3, "resolved", null), line(1, "replied")])!.since).toEqual(daysBefore(1));
    expect(openRequestOf([touch(1, { outcome: "replied" })])).toBeNull();
  });
});

describe("a customer is two proofs", () => {
  it("billing and the product both say so", () => {
    expect(customerProofOf(customer(), NOW)).toEqual({ billing: true, product: true, verified: true, missing: [] });
  });

  it("credit bought (billing) and not spent (the product) is a customer too", () => {
    const p = { ...customer({ plan: null, topUps: [{ kind: "paid", amount: 50, currency: "EUR", at: daysBefore(5) }] }), paying: false, usage: { lastActiveAt: null, metrics: { creditsLeft: 40 } } };
    expect(customerProofOf(p, NOW).verified).toBe(true);
    expect(customerProofOf({ ...p, usage: { lastActiveAt: null, metrics: {} } }, NOW).missing).toEqual(["product: not on a paid offer, and the credit left is not known (the feed gives no `creditsLeft`)"]);
    expect(customerProofOf({ ...p, usage: { lastActiveAt: null, metrics: { creditsLeft: 0 } } }, NOW).missing).toEqual(["product: not on a paid offer, no credit left"]);
  });

  it("a trial is not a customer", () => {
    const p = signup({ inTrial: true, everTrial: true, money: { plan: { ...plan, lastPaid: null } } });
    expect(customerProofOf(p, NOW)).toEqual({ billing: false, product: false, verified: false, missing: ["billing: a plan with no charge taken yet (a trial is not a customer)", "product: on a trial"] });
  });

  it("names the proof that is missing", () => {
    expect(customerProofOf(customer({ plan: null }), NOW).missing).toEqual(["billing: no plan paid now, no credit bought"]);
    expect(customerProofOf(customer({ plan: { ...plan, paidBy: "their agency" } }), NOW).missing).toEqual(["billing: the plan is paid by their agency"]);
    expect(customerProofOf(customer({ plan: { ...plan, periodEnd: daysBefore(2) } }), NOW).billing).toBe(false);
    expect(customerProofOf(customer({}, { paying: false }), NOW)).toMatchObject({ billing: true, verified: false, missing: ["product: not on a paid offer"] });
  });
});

describe("working hours", () => {
  it("do not count Saturday and Sunday", () => {
    expect(workingHours(new Date("2026-11-27T17:00:00Z"), new Date("2026-11-30T17:00:00Z"))).toBe(24);
    expect(workingHours(new Date("2026-11-28T08:00:00Z"), new Date("2026-11-29T20:00:00Z"))).toBe(0);
    expect(workingHours(new Date("2026-12-03T09:00:00Z"), NOW)).toBe(3);
  });
});

describe("churn risk", () => {
  it("an open request is never a churn risk on the board, however long it has waited: the wait is a tag in the Support tab", () => {
    expect(churnRiskOf(BOOK, customer(), [line(8, "replied")], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, customer(), [line(40, "replied")], NOW)).toBeNull();
    expect(openRiskOf(BOOK, openRequestOf([line(8, "replied")])!, NOW)).toEqual(["their request of 2026-11-25 has waited on us 6 working days"]);
    expect(openRiskOf(BOOK, openRequestOf([line(1, "replied")])!, NOW)).toBeNull();
    expect(openRiskOf(BOOK, openRequestOf([line(8, "sent")])!, NOW)).toBeNull();
    expect(openRiskOf(BOOK, openRequestOf([line(1, "replied", supportNote("question", "money", "Refund please", true))])!, NOW)).toEqual(["a money case", "we owe them a refund or a promise"]);
    const late = supportCaseOf(BOOK, customer(), [line(8, "replied")], NOW)!;
    expect([late.late, late.churnRisk?.length, late.proof.verified]).toEqual([true, 1, true]);
  });

  it("the Support tab has every open request, a verified customer's or not, the longest wait on us first", () => {
    const cases = [supportCaseOf(BOOK, { ...customer(), key: "u:new" }, [line(1, "replied")], NOW)!, supportCaseOf(BOOK, { ...signup(), key: "u:trial" }, [line(3, "replied")], NOW)!, supportCaseOf(BOOK, { ...customer(), key: "u:old" }, [line(30, "replied")], NOW)!, supportCaseOf(BOOK, { ...customer(), key: "u:answered" }, [line(40, "sent")], NOW)!];
    expect(supportLane(cases).map((c) => [c.key, c.proof.verified])).toEqual([["u:old", true], ["u:trial", false], ["u:new", true], ["u:answered", true]]);
  });

  it("a request closed late, and one closed in time", () => {
    expect(churnRiskOf(BOOK, customer(), [line(10, "replied"), line(2, "resolved", null)], NOW)!.reasons).toEqual(["their request of 2026-11-23 took 6 working days to close"]);
    expect(churnRiskOf(BOOK, customer(), [line(3, "replied"), line(2, "resolved", null)], NOW)).toBeNull();
  });

  it("a cancel or refund ask, even closed the same day", () => {
    expect(churnRiskOf(BOOK, customer(), [line(2, "replied", supportNote("question", "money", "Refund please")), line(1.9, "resolved", null)], NOW)!.reasons).toEqual(["a money case"]);
  });

  it("one person, one place: while a request is open nothing makes them a churn risk; once closed, what remains does", () => {
    const missed = customer({}, { signals: [signal("call_missed_by_us", 2)] });
    expect(churnRiskOf(BOOK, missed, [line(3, "replied")], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, missed, [line(9, "replied")], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, missed, [line(3, "replied"), line(1, "resolved", null)], NOW)!.reasons).toEqual(["We missed a call they booked on 2026-12-01"]);
    expect(churnRiskOf(BOOK, missed, [line(12, "replied"), line(1, "resolved", null)], NOW)!.reasons).toEqual(["their request of 2026-11-21 took 7 working days to close", "We missed a call they booked on 2026-12-01"]);
  });

  it("a refund or a promise owed is a debt until `resolved` says it is settled", () => {
    const owed = line(3, "replied", supportNote("question", "money", "Charged twice, refund promised", true));
    expect(openRequestOf([owed])!.owed).toBe(true);
    expect(unsettledDebtOf([owed])).toBeNull();
    expect(unsettledDebtOf([owed, line(1, "resolved", "Told him it is on its way")])!.asked).toBe("Charged twice, refund promised");
    expect(churnRiskOf(BOOK, customer(), [owed, line(1, "resolved", "Told him it is on its way")], NOW)!.reasons).toEqual(["a money case", "a refund or a promise of ours is not settled"]);
    expect(unsettledDebtOf([owed, line(1, "resolved", "Settled: refund of 49 EUR shows in billing")])).toBeNull();
  });

  it("`let_be` closes a request as left as it is: never late, never money, never a debt; a newer line opens a new one", () => {
    const owed = line(40, "replied", supportNote("question", "money", "Charged twice, refund promised", true));
    expect(openRequestOf([line(90, "replied"), line(1, "let_be", null)])).toBeNull();
    expect(openRequestOf([line(90, "replied"), line(3, "let_be", null), line(1, "replied")])!.since).toEqual(daysBefore(1));
    expect(churnRiskOf(BOOK, customer(), [line(20, "replied"), line(1, "let_be", null)], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, customer(), [owed, line(1, "let_be", null)], NOW)).toBeNull();
    expect(unsettledDebtOf([owed, line(1, "let_be", null)])).toBeNull();
    const missed = customer({}, { signals: [signal("call_missed_by_us", 5)] });
    expect(churnRiskOf(BOOK, missed, [line(20, "replied"), line(3, "resolved", null), line(2, "let_be", null)], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, { ...missed, touches: [touch(-1, { outcome: "let_be", at: daysBefore(2) })] }, [], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, missed, [line(2, "let_be", null)], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, customer({}, { signals: [signal("call_missed_by_us", 1)] }), [line(2, "let_be", null)], NOW)!.reasons).toEqual(["We missed a call they booked on 2026-12-02"]);
    expect(churnRiskOf(BOOK, { ...missed, touches: [touch(-1, { outcome: "declined", at: daysBefore(2) })] }, [], NOW)).toBeNull();
  });

  it("a next action that is an answer owed is an open request waiting on us, since it was written", () => {
    const plan = touch(-1, { playId: "support", outcome: "planned", note: "WhatsApp: tell him the export is fixed", channel: "whatsapp", createdAt: daysBefore(2) });
    const r = openRequestOf([plan])!;
    expect([r.waitingOn, r.asked, r.channel, r.since, r.next!.what]).toEqual(["us", "WhatsApp: tell him the export is fixed", "whatsapp", daysBefore(2), "WhatsApp: tell him the export is fixed"]);
    expect(openRequestOf([plan, { ...line(1, "sent", null), channel: "whatsapp" as const, createdAt: daysBefore(1) }])!.next).toBeNull();
    // Another channel, before the reminder's day: it stays set.
    expect(openRequestOf([plan, { ...line(1, "sent", null), channel: "email" as const, createdAt: daysBefore(1) }])!.next).not.toBeNull();
    expect(openRequestOf([plan, { ...line(1, "resolved", null), createdAt: daysBefore(1) }])).toBeNull();
  });

  it("a watched signal", () => {
    expect(churnRiskOf(BOOK, customer({}, { signals: [signal("complaint", 5)] }), [], NOW)!.reasons).toEqual(["Complained in their own words on 2026-11-28"]);
    expect(churnRiskOf(BOOK, customer({}, { signals: [signal("call_missed_by_us", 2)] }), [], NOW)!.reasons).toEqual(["We missed a call they booked on 2026-12-01"]);
  });

  it("a charge within 30 days is a reason only after a bad case", () => {
    const charge = { nextCharge: { amountEur: 49, at: daysBefore(-10), plan: null } };
    expect(churnRiskOf(BOOK, customer(charge), [], NOW)).toBeNull();
    expect(churnRiskOf(BOOK, customer(charge, { signals: [signal("complaint", 5)] }), [], NOW)!.reasons).toEqual(["Complained in their own words on 2026-11-28", "next charge on 2026-12-13"]);
    expect(churnRiskOf(BOOK, customer({ plan: { ...plan, periodEnd: daysBefore(-20) } }, { signals: [signal("complaint", 5)] }), [], NOW)!.reasons[1]).toBe("their period ends on 2026-12-23");
    expect(churnRiskOf(BOOK, customer({ nextCharge: { amountEur: 49, at: daysBefore(-40), plan: null } }, { signals: [signal("complaint", 5)] }), [], NOW)!.reasons).toHaveLength(1);
  });

  it("somebody who does not pay is never one", () => {
    expect(churnRiskOf(BOOK, signup({ signals: [signal("complaint", 5)] }), [line(8, "replied")], NOW)).toBeNull();
  });
});

describe("a churn risk on the board", () => {
  const risk = { reasons: ["their request of 2026-11-25 has waited on us 6 working days"], playId: "keep_after_support" };
  const row = (p: PersonFacts, churn = new Map([[p.key, risk]])) => pipelineOf(BOOK, [p], new Set(), NOW, new Set(), churn).rows[0]!;

  it("gets the keeping play, is due, says why first, and keeps its score", () => {
    const plain = row(customer(), new Map());
    const r = row(customer());
    expect(plain.churnRisk).toBeNull();
    expect(r).toMatchObject({ playId: "keep_after_support", priority: "P2", churnRisk: risk.reasons, why: `Churn risk: ${risk.reasons[0]}` });
    expect(r.score).toEqual(plain.score);
    expect(r.stage).toBe(plain.stage);
  });

  it("keeps a rescue or money play the rules already gave, and its reason after the risk", () => {
    const failed = customer({ cardFailedAt: daysBefore(1) });
    const plain = row(failed, new Map());
    const r = row(failed);
    expect(plain.playId).toBe("card_failed");
    expect(r.playId).toBe("card_failed");
    expect(r.priority).toBe(plain.priority);
    expect(r.why).toBe(`Churn risk: ${risk.reasons[0]}. ${plain.why}`);
  });
});

describe("what the repair list catches without anybody noticing", () => {
  const row = { key: "u:c1", stage: "paying" as const, priority: "P3" as const, score: { total: 10 }, name: "Dario", company: null, email: null };
  // The to-do's own invariants (no next action for somebody who answered) are judged elsewhere: here, the support ones.
  const OWN = ["misfiled", "inbound_unanswered", "request_no_owner", "both_lanes", "debt_unsettled"];
  const broken = (touches: Touch[], support: { verified: boolean; lines: Touch[] }) =>
    brokenInvariants({ rows: [row], touchesOf: () => touches, briefed: new Set(["u:c1"]), owners: new Set(["founder"]), support: () => ({ ...support, open: openRequestOf(support.lines) }), now: NOW, timeZone: "Europe/Paris" }).map((b) => b.invariant).filter((i) => OWN.includes(i));
  const next = (note: string) => touch(-1, { outcome: "planned", note, createdAt: daysBefore(1) });

  it("misfiled: a verified customer's next action filed under sales that reads as an answer owed", () => {
    expect(broken([next("Tell David whether the search is fixed and when he hears from us")], { verified: true, lines: [] })).toEqual(["misfiled"]);
    expect(broken([next("Refund the duplicate charge of 2 Jun and confirm in the thread")], { verified: true, lines: [] })).toEqual(["misfiled"]);
    expect(broken([next("Answer his \"it costs too much\" with pay as you go and half price")], { verified: true, lines: [] })).toEqual([]);
    expect(broken([next("Ask which plan fits his use")], { verified: true, lines: [] })).toEqual([]);
    expect(broken([next("One follow-up in the thread if no answer, then stop: do the search results suit her")], { verified: true, lines: [] })).toEqual([]);
    expect(broken([next("Tell David whether the search is fixed")], { verified: false, lines: [] })).toEqual([]);
  });

  it("inbound_unanswered: a verified customer wrote more than a working day ago, no request, no answer", () => {
    expect(broken([touch(3, { outcome: "replied", note: "It does not connect" })], { verified: true, lines: [] })).toEqual(["inbound_unanswered"]);
    expect(broken([touch(0.5, { outcome: "replied" })], { verified: true, lines: [] })).toEqual([]);
    expect(broken([touch(2, { outcome: "sent" }), touch(3, { outcome: "replied" })], { verified: true, lines: [] })).toEqual([]);
    expect(broken([touch(3, { outcome: "replied" })], { verified: true, lines: [line(3, "replied")] })).toEqual([]);
    expect(broken([touch(3, { outcome: "replied" })], { verified: false, lines: [] })).toEqual([]);
  });

  it("request_no_owner: an open request signed by nobody who owns the book", () => {
    expect(broken([], { verified: true, lines: [{ ...line(1, "replied"), by: "import" }] })).toEqual(["request_no_owner"]);
    expect(broken([], { verified: true, lines: [line(1, "replied")] })).toEqual([]);
  });

  it("both_lanes: a verified customer with an open request and a sales action standing", () => {
    expect(broken([next("Offer the yearly plan")], { verified: true, lines: [line(1, "replied")] })).toEqual(["both_lanes"]);
    expect(broken([next("Offer the yearly plan")], { verified: true, lines: [line(2, "replied"), line(1, "resolved", null)] })).toEqual([]);
    expect(broken([next("Offer the yearly plan")], { verified: false, lines: [line(1, "replied")] })).toEqual([]);
  });

  it("debt_unsettled: a request resolved with a refund or a promise owed, not said settled", () => {
    const owed = line(3, "replied", supportNote("question", "money", "Refund promised", true));
    expect(broken([], { verified: true, lines: [owed, line(1, "resolved", "Answered")] })).toEqual(["debt_unsettled"]);
    expect(broken([], { verified: true, lines: [owed, line(1, "resolved", "Settled: refunded 49 EUR")] })).toEqual([]);
    expect(broken([], { verified: true, lines: [owed] })).toEqual([]);
  });
});

describe("closed after their last word: owed nothing until they write again", () => {
  const row = { key: "u:c2", stage: "paying" as const, priority: "P3" as const, score: { total: 10 }, name: "Callum", company: null, email: null };
  const broken = (touches: Touch[], lines: Touch[] = [], verified = true) =>
    brokenInvariants({ rows: [row], touchesOf: () => touches, briefed: new Set(), owners: new Set(["founder"]), support: () => ({ verified, lines, open: openRequestOf(lines) }), now: NOW, timeZone: "Europe/Paris" }).map((b) => b.invariant);
  const answered = touch(5, { outcome: "replied", note: "That fixed it, thanks" });

  it("`let_be` (a support line or a sales one) closes them: off the short list, no brief, no next action, nothing unanswered", () => {
    expect(broken([answered])).toEqual(["no_brief", "no_next_action", "inbound_unanswered"]);
    expect(broken([answered], [line(9, "replied"), line(1, "let_be", null)])).toEqual([]);
    expect(broken([touch(1, { outcome: "let_be" }), answered])).toEqual([]);
    expect(focusOf([row], () => [answered], NOW).get("u:c2")).toBe("talking");
    expect(closedOf([answered, line(1, "let_be", null)])).toBe(true);
  });

  it("`skipped` and `declined` close them the same way", () => {
    expect(broken([touch(1, { outcome: "skipped" }), answered])).toEqual([]);
    expect(broken([touch(1, { outcome: "declined" }), answered])).toEqual([]);
    expect(closedOf([touch(1, { outcome: "skipped" })])).toBe(false);
  });

  it("a word of theirs after the close reopens them", () => {
    const again = touch(0.5, { outcome: "replied" });
    expect(closedOf([again, line(1, "let_be", null), answered])).toBe(false);
    expect(broken([again, answered], [line(1, "let_be", null)])).toEqual(["no_brief", "no_next_action"]);
    expect(broken([again, touch(1, { outcome: "skipped" }), answered])).toEqual(["no_brief", "no_next_action"]);
  });

  it("a debt left as it is is the owner's: no debt_unsettled after `let_be`", () => {
    const owed = line(3, "replied", supportNote("question", "money", "Refund promised", true));
    expect(broken([], [owed, line(2, "resolved", "Answered")])).toEqual(["debt_unsettled"]);
    expect(broken([touch(1, { outcome: "let_be" })], [owed, line(2, "resolved", "Answered")])).toEqual([]);
  });

  it("a next action planned after the close stands: they are on the list again by a founder's choice", () => {
    expect(focusOf([row], () => [touch(-1, { outcome: "planned", createdAt: NOW }), touch(1, { outcome: "let_be" }), answered], NOW, new Set(["u:c2"])).get("u:c2")).toBe("planned");
  });

  it("somebody not proven a customer keeps their next action in sales: it answers their open request", () => {
    const planned = touch(-1, { outcome: "planned", createdAt: daysBefore(0.5) });
    expect(broken([planned, answered], [line(1, "replied")], false)).not.toContain("no_next_action");
    expect(broken([answered], [line(1, "replied")], false)).toContain("no_next_action");
  });
});
