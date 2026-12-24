import { describe, expect, it } from "./expect.ts";
import { PLAYS, playById, rank } from "./book.ts";
import { coldLead, daysBefore, NOW, signal, signup, touch } from "./facts.ts";

describe("money deadlines come first, whatever the fit", () => {
  it("a first charge coming within 5 days is nobody's work: no play, no deadline, and the line says to look again after it", () => {
    const ahmed = signup({
      identity: { email: "ahmed@gmail.com", country: "pk" },
      everTrial: true,
      inTrial: true,
      usage: { linkedinConnected: true, invitationsSent: 113, invitationsSent30d: 113, lastActiveAt: daysBefore(0) },
      money: { trialEndsAt: daysBefore(-2) },
    });
    const r = rank(ahmed, NOW);
    expect(r).toMatchObject({ stage: "trial", priority: "P3", playId: null, deadline: null });
    expect(r.why).toBe("Trial ends 5 Dec: no contact in the 5 days before a first charge, look again after it; 113 invitations sent");
    // Nothing sent and fit A changes nothing: Riadh, 25 people saved, charged in four days.
    const riadh = rank(signup({ everTrial: true, inTrial: true, money: { trialEndsAt: daysBefore(-4.5), nextCharge: { amountEur: 50, at: daysBefore(-4.5), plan: null } } }), NOW);
    expect(riadh).toMatchObject({ priority: "P3", playId: null, deadline: null });
    expect(riadh.why).toContain("charge of 50 EUR: no contact in the 5 days before a first charge");
    // Six days before, the mid-point play still holds; a trial set to cancel has no charge coming and stays a cancel to save.
    expect(rank(signup({ everTrial: true, inTrial: true, money: { trialEndsAt: daysBefore(-6) } }), NOW)).toMatchObject({ priority: "P1", playId: "trial_midpoint" });
    expect(rank(signup({ everTrial: true, inTrial: true, usage: { invitationsSent30d: 9, invitationsSent: 9 }, money: { trialEndsAt: daysBefore(-2), trialCancelling: true } }), NOW)).toMatchObject({ priority: "P1", playId: "cancel_save" });
    // They wrote to us: answering is not a reminder.
    expect(rank(signup({ everTrial: true, inTrial: true, money: { trialEndsAt: daysBefore(-2) }, signals: [signal("wrote_to_us", 0)] }), NOW)).toMatchObject({ priority: "P1", playId: "hand_raise" });
    expect(PLAYS.some((p) => p.id === "trial_ending" || /charge date and amount/.test(p.ask))).toBe(false);
  });

  it("a failed card is P1 for two weeks, then a win-back nobody chases by hand", () => {
    const fresh = rank(signup({ everTrial: true, money: { cardFailedAt: daysBefore(3) } }), NOW);
    expect(fresh).toMatchObject({ stage: "card_failed", priority: "P1", playId: "card_failed" });
    const old = rank(signup({ everTrial: true, money: { cardFailedAt: daysBefore(60) } }), NOW);
    expect(old).toMatchObject({ priority: "P3", playId: "win_back" });
  });

  it("a customer who scheduled a cancel is same-day work in the week they asked and in their last week, and only while still using the product", () => {
    const leaving = { paying: true, everPaid: true, everTrial: true, money: { mrrEur: 99, cancelAt: daysBefore(-20) } };
    const used = { invitationsSent: 595, invitationsSent30d: 80 };
    const stale = rank(signup({ ...leaving, usage: used }), NOW);
    expect(stale).toMatchObject({ priority: "P2", playId: "cancel_save" });
    expect(stale.why).toBe("Cancel scheduled, access ends 23 Dec; 595 invitations sent");
    expect(rank(signup({ ...leaving, usage: used, money: { ...leaving.money, cancelAskedAt: daysBefore(2) } }), NOW).priority).toBe("P1");
    expect(rank(signup({ ...leaving, usage: used, money: { mrrEur: 99, cancelAt: daysBefore(-5) } }), NOW).priority).toBe("P1");
    expect(rank(signup(leaving), NOW)).toMatchObject({ priority: "P3", playId: null });
  });

  it("the stay offer taken and the cancel scheduled after it are said together, in their order", () => {
    const r = rank(signup({ paying: true, everPaid: true, everTrial: true, usage: { aiDays: 30, lastActiveAt: daysBefore(0) }, money: { mrrEur: 50, cancelAt: daysBefore(-3), cancelAskedAt: daysBefore(27), stayOfferTakenAt: daysBefore(27.001) } }), NOW);
    expect(r.why).toBe("Took the stay offer on 6 Nov, then scheduled a cancel all the same on 6 Nov, access ends 6 Dec; used from their AI 30 days");
  });

  it("the row says the coming charge: how much, when, for which plan", () => {
    const charge = { amountEur: 50, at: daysBefore(-8), plan: "Pro monthly, half price the first month" };
    const trial = { everTrial: true, inTrial: true, signals: [signal("trial_started", 6)] };
    expect(rank(signup({ ...trial, money: { trialEndsAt: daysBefore(-8), wouldPayEur: 50, nextCharge: charge } }), NOW).why).toBe(
      "In trial, nothing sent yet, charge of 50 EUR on 11 Dec (Pro monthly, half price the first month)",
    );
    const free = rank(signup({ ...trial, signals: [], usage: { invitationsSent: 596 }, money: { freePeriod: true, trialEndsAt: daysBefore(-2), wouldPayEur: 89, nextCharge: { amountEur: 89, at: daysBefore(-2), plan: null } } }), NOW);
    expect(free).toMatchObject({ stage: "trial", priority: "P3", playId: null });
    expect(free.why).toBe("Free period ends 5 Dec, charge of 89 EUR: no contact in the 5 days before a first charge, look again after it; 596 invitations sent");
    const failed = rank(signup({ everTrial: true, money: { cardFailedAt: daysBefore(2), wouldPayEur: 99, nextCharge: { amountEur: 119, at: daysBefore(-1), plan: "Pro monthly" } } }), NOW);
    expect(failed.why).toBe("Card failed on 1 Dec, still unpaid, Stripe tries 119 EUR again on 4 Dec; saved 12 people, LinkedIn not connected");
  });

  it("a trial with nothing sent is P1 until five days before the charge; one that sends is left alone", () => {
    const trial = { everTrial: true, inTrial: true, money: { trialEndsAt: daysBefore(-8) }, signals: [signal("trial_started", 6)] };
    expect(rank(signup(trial), NOW)).toMatchObject({ priority: "P1", playId: "trial_midpoint" });
    expect(rank(signup({ ...trial, usage: { invitationsSent: 30 } }), NOW)).toMatchObject({ priority: "P3", playId: null });
    expect(rank(signup({ ...trial, signals: [signal("trial_started", 1)] }), NOW)).toMatchObject({ priority: "P2", playId: "trial_welcome" });
  });
});

describe("hand-raises", () => {
  it("fit A who opened the checkout this week is P1, and the line says how often", () => {
    const r = rank(signup({ signals: [signal("checkout_opened", 3, { count: 2 }), signal("checkout_opened", 9)] }), NOW);
    expect(r).toMatchObject({ fit: "A", intent: "hot", priority: "P1", playId: "checkout_left" });
    expect(r.why).toBe("Opened the checkout 3 times since 24 Nov, never paid");
  });

  it("the same checkout is P1 for three days for fit B, P2 for the rest of the week, then nobody's", () => {
    const b = (daysOld: number) => rank(signup({ identity: { email: "sam@gmail.com", country: "us" }, signals: [signal("checkout_opened", daysOld)] }), NOW);
    expect(b(2)).toMatchObject({ fit: "B", priority: "P1" });
    expect(b(5).priority).toBe("P2");
    expect(b(10).priority).toBe("P3");
  });

  it("a click on our email is never P1: P2 for fit A, P3 for fit B", () => {
    expect(rank(signup({ signals: [signal("email_clicked", 2)] }), NOW).priority).toBe("P2");
    expect(rank(signup({ identity: { email: "sam@gmail.com", country: "us" }, signals: [signal("email_clicked", 2)] }), NOW).priority).toBe("P3");
  });

  it("C beats A: a company address from India is fit C, and its checkout is not founder work", () => {
    const r = rank(signup({ identity: { email: "ravi@acme.in", country: "in" }, signals: [signal("checkout_opened", 1)] }), NOW);
    expect(r).toMatchObject({ fit: "C", priority: "P3" });
    expect(rank(signup({ identity: { country: "fr" }, aiNone: true }), NOW)).toMatchObject({ fit: "C", priority: "parked" });
  });

  it("heavy use overrides fit C", () => {
    const r = rank(signup({ identity: { country: "in" }, everTrial: true, usage: { invitationsSent: 60 }, signals: [signal("paywall_hit", 1, { count: 4 })] }), NOW);
    expect(r).toMatchObject({ fit: "C", priority: "P1", playId: "paywall_in_ai" });
  });

  it("whoever writes to us is answered the same day, whatever the fit", () => {
    const r = rank(signup({ identity: { email: "sam@gmail.com", country: "ng" }, signals: [signal("email_replied", 6)] }), NOW);
    expect(r).toMatchObject({ fit: "C", priority: "P1", playId: "hand_raise" });
  });

  it("a churned customer whose automation still hits our paywall is a win-back", () => {
    const r = rank(signup({ everPaid: true, everTrial: true, signals: [signal("paywall_hit", 0, { count: 14 })] }), NOW);
    expect(r).toMatchObject({ stage: "churned", priority: "P1", playId: "win_back" });
  });

  it("a throwaway inbox is parked even with its hand on the checkout", () => {
    const r = rank(signup({ identity: { email: "x1@yopmail.com" }, signals: [signal("checkout_opened", 0)] }), NOW);
    expect(r).toMatchObject({ fit: "C", priority: "parked", playId: null });
  });
});

describe("no double-writing", () => {
  const hot = { signals: [signal("checkout_opened", 3)] };

  it("a message sent two days ago takes the person off the list", () => {
    const r = rank(signup({ ...hot, touches: [touch(2)] }), NOW);
    expect(r.priority).toBe("P3");
    expect(r.why).toMatch(/^Written \(email\) on 1 Dec, nothing new since\./);
  });

  it("the same checkout opened again is not news; a reply is", () => {
    const again = signup({ signals: [signal("checkout_opened", 1), signal("checkout_opened", 3)], touches: [touch(2)] });
    expect(rank(again, NOW).priority).toBe("P3");
    const replied = signup({ signals: [signal("email_replied", 1), signal("checkout_opened", 3)], touches: [touch(2)] });
    expect(rank(replied, NOW)).toMatchObject({ priority: "P1", playId: "hand_raise" });
  });

  it("after a week of silence the person comes back once, and two unanswered messages end it", () => {
    const deadline = { everTrial: true, money: { cardFailedAt: daysBefore(12) } };
    expect(rank(signup({ ...deadline, touches: [touch(8)] }), NOW).priority).toBe("P1");
    expect(rank(signup({ ...deadline, touches: [touch(8), touch(11)] }), NOW)).toMatchObject({ priority: "P3", playId: null });
  });

  it("a no parks the person; a call that nobody picked up does not", () => {
    expect(rank(signup({ ...hot, touches: [touch(1, { outcome: "declined" })] }), NOW).priority).toBe("parked");
    expect(rank(signup({ ...hot, touches: [touch(1, { outcome: "no_answer", channel: "call" })] }), NOW).priority).toBe("P1");
  });

  it("a planned next action is a to-do, not a contact made", () => {
    const planned = touch(-2, { outcome: "planned", channel: "call" });
    expect(rank(signup({ ...hot, touches: [planned] }), NOW).priority).toBe("P1");
    expect(rank(signup({ ...hot, touches: [planned, touch(2)] }), NOW).why).toMatch(/^Written \(email\) on 1 Dec, nothing new since\./);
    const deadline = { everTrial: true, money: { cardFailedAt: daysBefore(12) } };
    expect(rank(signup({ ...deadline, touches: [planned, touch(8), touch(11)] }), NOW)).toMatchObject({ priority: "P3", playId: null });
  });
});

describe("people who never signed up", () => {
  it("a reply in Instantly is P1 with the cold-reply play", () => {
    const r = rank(coldLead({ identity: { email: "lea@gmail.com", country: null }, signals: [signal("cold_email_replied", 1, { detail: "FR agencies wave 2" })] }), NOW);
    expect(r).toMatchObject({ stage: "cold", intent: "hot", priority: "P1", playId: "cold_reply" });
    expect(r.why).toBe("Replied to the cold email on 2 Dec (FR agencies wave 2)");
  });

  it("opens alone never rank", () => {
    const r = rank(coldLead({ signals: [signal("cold_email_opened", 0, { count: 9 }), signal("cold_email_opened", 2)] }), NOW);
    expect(r).toMatchObject({ intent: "none", lead: null, priority: "parked", playId: null });
  });

  it("a labelled buyer who posted on our subject this week is P2; the same post three weeks old is parked", () => {
    const buyer = { identity: { email: null, country: "de", persona: "agency-owner" } };
    const r = rank(coldLead({ ...buyer, signals: [signal("public_post", 4)] }), NOW);
    expect(r).toMatchObject({ fit: "A", intent: "hot", priority: "P2", playId: "cold_market_post" });
    // A market map is read once a week: the post stays workable the whole hot window.
    expect(rank(coldLead({ ...buyer, signals: [signal("public_post", 12)] }), NOW).priority).toBe("P2");
    expect(rank(coldLead({ ...buyer, signals: [signal("public_post", 21)] }), NOW).priority).toBe("parked");
  });

  it("somebody who wrote to a founder directly is P1 whatever the fit, and the line says what about", () => {
    const r = rank(coldLead({ identity: { email: "paul@gmail.com", country: "in" }, signals: [signal("wrote_to_us", 1, { source: "founder", detail: "asks for a price for 12 seats" })] }), NOW);
    expect(r).toMatchObject({ stage: "cold", fit: "C", intent: "hot", priority: "P1", playId: "hand_raise" });
    expect(r.why).toBe("Wrote to us on 2 Dec (asks for a price for 12 seats)");
    expect(r.score.parts).toContainEqual({ label: "Wrote to us yesterday", points: 25 });
  });

  it("somebody a founder reached out to waits in the pipe, not parked and with no action due from the rules, until they answer", () => {
    const reached = signal("we_reached_out", 20, { source: "founder", detail: "met at the Lyon fair" });
    const r = rank(coldLead({ signals: [reached] }), NOW);
    expect(r).toMatchObject({ stage: "cold", intent: "none", lead: null, priority: "P3", playId: null, why: "We reached out, no answer yet (13 Nov: met at the Lyon fair)" });
    expect(r.score.parts.some((p) => p.label.startsWith("We reached out"))).toBe(false);
    // Their answer is the hand-raise, still owed after 14 days: "no answer yet" is no longer true.
    expect(rank(coldLead({ signals: [signal("wrote_to_us", 2, { source: "founder" }), reached] }), NOW)).toMatchObject({ priority: "P1", playId: "cold_reply" });
    expect(rank(coldLead({ signals: [signal("wrote_to_us", 18, { source: "founder" }), reached] }), NOW)).toMatchObject({ priority: "P1", playId: "cold_reply" });
    // On an account it is no hand-raise and no news.
    expect(rank(signup({ signals: [signal("we_reached_out", 1, { source: "founder" })] }), NOW).lead).toBeNull();
  });
});

describe("the backlog", () => {
  it("fit A active this fortnight with no hand-raise is P2; silent for a month is P3 with the automatic rescue", () => {
    expect(rank(signup({ usage: { lastActiveAt: daysBefore(5) } }), NOW)).toMatchObject({ intent: "warm", priority: "P2", playId: "setup_rescue" });
    expect(rank(signup(), NOW)).toMatchObject({ intent: "none", priority: "P3", playId: "setup_rescue" });
  });

  it("a customer who pays and never opens the app is P2", () => {
    const r = rank(signup({ paying: true, everPaid: true, everTrial: true, money: { mrrEur: 49 }, usage: { lastActiveAt: daysBefore(70) } }), NOW);
    expect(r).toMatchObject({ stage: "paying", priority: "P2", playId: "silent_payer" });
    expect(r.why).toBe("Pays 49 EUR a month, last seen 24 Sep");
  });

  it("every play a person can be given exists, each id once", () => {
    expect(new Set(PLAYS.map((p) => p.id)).size).toBe(PLAYS.length);
    expect(playById("cold_reply")?.group).toBe("cold");
    const ids = [signup({ signals: [signal("setup_copied", 1)] }), signup({ everTrial: true, signals: [signal("email_clicked", 1)] }), coldLead({ signals: [signal("public_comment", 1)] })].map(
      (p) => rank(p, NOW).playId,
    );
    expect(ids).toEqual(["setup_rescue", "win_back", "cold_market_comment"]);
    for (const id of ids) expect(playById(id!)).toBeDefined();
  });
});
