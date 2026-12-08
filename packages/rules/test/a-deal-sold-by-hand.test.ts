import { describe, expect, it } from "./expect.ts";
import { focusOf, meetingHeldAt, openDealOf, openProposalOf, proposalNote, proposalOf, rank } from "./book.ts";
import type { Proposal } from "./book.ts";
import { coldLead, daysBefore, NOW, signal, signup, touch } from "./facts.ts";

const AUDIT: Proposal = { reference: "BR-D-2026-001", amount: 900, currency: "CHF", per: "first_month", scope: "One audit month on two targets: project management and CRM." };
const proposed = (daysOld: number, p: Proposal = AUDIT) => touch(daysOld, { outcome: "proposed", note: proposalNote(p) });
const met = (daysOld: number) => touch(daysOld, { channel: "meeting", outcome: "talked", note: "Sells to consulting offices" });

/** Somebody who answered a cold campaign, met the founders, got a proposal, then one follow-up. Newest touch first, as the store loads them. */
const herve = (more: Parameters<typeof coldLead>[0] = {}) =>
  coldLead({ identity: { country: "ch" }, signals: [signal("cold_interested", 10)], touches: [touch(0), proposed(10), met(13)], ...more });

describe("a proposal is one written line, read back whole", () => {
  it("keeps the reference, the amount in its own currency, what it buys and the scope", () => {
    expect(proposalNote(AUDIT)).toBe("Proposal BR-D-2026-001: CHF 900 for the first month. One audit month on two targets: project management and CRM.");
    expect(proposalOf(proposed(10))).toEqual({ ...AUDIT, at: daysBefore(10) });
    const monthly: Proposal = { reference: null, amount: 500, currency: "EUR", per: "month", scope: "Done-for-you outreach" };
    expect(proposalNote(monthly)).toBe("Proposal: EUR 500 a month. Done-for-you outreach");
    expect(proposalOf(proposed(3, monthly))).toMatchObject(monthly);
    expect(proposalOf(proposed(3, { ...monthly, per: "once", amount: 1250.5 }))).toMatchObject({ per: "once", amount: 1250.5 });
  });

  it("is nothing for another touch, or for a note not in the written form", () => {
    expect(proposalOf(touch(1, { note: proposalNote(AUDIT) }))).toBeNull();
    expect(proposalOf(touch(1, { outcome: "proposed", note: "sent the quote" }))).toBeNull();
  });
});

describe("an open proposal", () => {
  it("is the newest one of the last 60 days with no refusal after it", () => {
    expect(openProposalOf([proposed(10)], NOW)?.reference).toBe("BR-D-2026-001");
    expect(openProposalOf([proposed(61)], NOW)).toBeNull();
    expect(openProposalOf([touch(2, { outcome: "declined" }), proposed(10)], NOW)).toBeNull();
    expect(openProposalOf([touch(2, { outcome: "replied" }), proposed(10)], NOW)).not.toBeNull();
    expect(openProposalOf([proposed(2, { ...AUDIT, reference: "BR-D-2026-002" }), touch(5, { outcome: "declined" }), proposed(10)], NOW)?.reference).toBe("BR-D-2026-002");
  });

  it("counts their silence from the proposal, or from their last answer after it; what we wrote since changes nothing", () => {
    expect(openDealOf([touch(0), proposed(10), met(13)], NOW)).toMatchObject({ reference: "BR-D-2026-001", amount: 900, silentDays: 10 });
    expect(openDealOf([touch(1), touch(4, { outcome: "replied" }), proposed(10)], NOW)?.silentDays).toBe(4);
    expect(openDealOf([touch(2, { outcome: "declined" }), proposed(10)], NOW)).toBeNull();
  });

  it("is due whoever they are, and says the amount and the day", () => {
    const r = rank(herve({ touches: [proposed(10), met(13)] }), NOW);
    expect(r).toMatchObject({ stage: "cold", priority: "P1", playId: "proposal_follow_up" });
    expect(r.why).toBe("Proposal BR-D-2026-001 of CHF 900 for the first month sent on 23 Nov, no answer yet");
    expect(rank(signup({ touches: [touch(1, { outcome: "replied" }), proposed(10)] }), NOW).why).toBe("Proposal BR-D-2026-001 of CHF 900 for the first month sent on 23 Nov, they answered on 2 Dec");
  });

  it("is worth 40 points for a month, 24 for the next, and outranks a checkout opened today", () => {
    const part = (days: number) => rank(herve({ signals: [], touches: [proposed(days)] }), NOW).score.parts.find((p) => p.label.startsWith("Proposal"));
    expect(part(10)).toEqual({ label: "Proposal of CHF 900 for the first month open, sent 10 days ago", points: 40 });
    expect(part(45)?.points).toBe(24);
    expect(part(61)).toBeUndefined();
    const checkout = rank(signup({ usage: { linkedinConnected: true, invitationsSent: 30, lastActiveAt: daysBefore(0) }, signals: [signal("checkout_opened", 0)] }), NOW);
    expect(rank(herve(), NOW).score.total).toBeGreaterThan(checkout.score.total);
  });

  it("stays quiet a week after a follow-up, is due again after it, and stops only after five unanswered touches", () => {
    expect(rank(herve(), NOW)).toMatchObject({ priority: "P3", playId: "proposal_follow_up" });
    expect(rank(herve({ touches: [touch(8), proposed(18), met(21)] }), NOW)).toMatchObject({ priority: "P1", playId: "proposal_follow_up" });
    const worked = [touch(8), touch(10, { channel: "call", outcome: "no_answer" }), touch(13), touch(20), proposed(29)];
    expect(rank(herve({ touches: worked }), NOW)).toMatchObject({ priority: "P3", playId: null });
    expect(rank(herve({ touches: worked.slice(1) }), NOW)).toMatchObject({ priority: "P1", playId: "proposal_follow_up" });
  });

  it("with its follow-up planned, is on the short list", () => {
    const person = herve({ touches: [touch(-7, { outcome: "planned", note: "Second follow-up" }), touch(0), proposed(10), met(13)] });
    const focus = focusOf([rank(person, NOW)], () => person.touches, NOW);
    expect(focus.get(person.key)).toBe("planned");
  });
});

describe("a meeting held", () => {
  it("is the newest meeting they talked in", () => {
    expect(meetingHeldAt([met(13), touch(2, { channel: "meeting", outcome: "booked" }), met(20)])).toEqual(daysBefore(13));
    expect(meetingHeldAt([touch(2)])).toBeNull();
  });

  it("with no proposal sent yet is worth 20 points for two weeks, 10 for a month", () => {
    const part = (days: number) => rank(coldLead({ touches: [met(days)] }), NOW).score.parts.find((p) => p.label.startsWith("Meeting held"));
    expect(part(3)).toEqual({ label: "Meeting held 3 days ago", points: 20 });
    expect(part(20)?.points).toBe(10);
    expect(part(40)).toBeUndefined();
  });
});
