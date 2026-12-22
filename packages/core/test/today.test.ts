import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { putOff, turnOf } from "../src/view/today.ts";
import type { Outcome, Touch } from "@gtmsync/rules";

const NOW = new Date("2026-12-22T10:00:00Z");
const line = (daysAgo: number, outcome: Outcome, note: string): Touch => ({ playId: "x", channel: "email", outcome, note, by: "alexandre", at: new Date(NOW.getTime() - daysAgo * 86_400_000) });

describe("whose turn it is", () => {
  it("is yours when they wrote last, and theirs to chase when you answered and nothing came back", () => {
    assert.equal(turnOf([line(9, "sent", "hello"), line(1, "replied", "can we start Monday?")], NOW)?.kind, "move");
    const quiet = turnOf([line(9, "replied", "send me times"), line(8, "sent", "pick one: https://cal.com/x/15")], NOW);
    assert.equal(quiet?.kind, "quiet");
    assert.equal(quiet.kind === "quiet" && quiet.bookingLink, true);
  });

  it("is nobody's once they said no, you closed it, a call was booked, or your answer is from today", () => {
    assert.equal(turnOf([line(5, "replied", "not now"), line(4, "declined", "closed")], NOW), null);
    assert.equal(turnOf([line(5, "replied", "yes"), line(4, "let_be", "left")], NOW), null);
    assert.equal(turnOf([line(5, "replied", "yes"), line(4, "booked", "Tuesday 10:00")], NOW), null);
    assert.equal(turnOf([line(3, "replied", "yes"), line(1, "sent", "here are times")], NOW), null);
  });

  it("never asks you to answer a message that offers a program to download", () => {
    assert.equal(turnOf([line(1, "replied", "VIEW THE CARD http://files.example/ScreenConnect.ClientSetup.msi")], NOW)?.kind, "spam");
  });
});

describe("what is not a message to answer", () => {
  const on = (channel: Touch["channel"], note: string, daysAgo = 1): Touch => ({ ...line(daysAgo, "replied", note), channel });
  const kind = (...touches: Touch[]) => turnOf(touches, NOW)?.kind ?? null;

  it("owes nothing to a calendar's notice, and still owes the question before it", () => {
    for (const notice of [
      on("meeting", "Cancelled: the meeting of 2026-12-28 10:00 Europe/Paris with Alex (intro, cal.com booking abc)"),
      on("email", 'Subject "Accepted: Intro @ Tue 29 Dec 2026 10am": "Accepted"; mailbox me@ours.example'),
      on("email", 'Subject "Invitation: Intro - mar. 29 déc. 2026 6:30pm (UTC+1)"'),
      on("email", 'Subject "Refusé : Point du mardi"'),
      on("email", 'Subject "Updated invitation: Intro @ Wed 30 Dec 2026"'),
      on("linkedin", "Accepted your invitation on LinkedIn"),
    ]) assert.equal(kind(notice), null, `${notice.note}`);
    assert.equal(kind(on("email", "can you send the price?", 2), on("meeting", "Cancelled: the meeting of 2026-12-28")), "move");
    assert.equal(kind(on("email", 'Subject "Re: Invitation to speak": "Yes, which date?"')), "move");
    assert.equal(kind(on("email", 'Subject "Invitation: speak at our fair": "Would you come?"')), "move");
  });

  it("closes a plain no, and answers anything that says more", () => {
    for (const note of [
      "no", "No thanks.", "non merci", "Not interested", "Pas intéressé.", "stop", "Unsubscribe", "Bonjour Alex, non merci. Cordialement, Sam Doe",
      "No thanks\n\nSam Doe", "No thanks\n-- \nSam Doe, Founder", "no\nOn Tue 15 Dec 2026, Alex wrote:\n> Shall we talk?",
      'Subject "Re: hello": "No thank you"; mailbox me@ours.example', '"non merci" (voice note)',
    ]) assert.equal(kind(on("email", note)), "no", note);
    for (const note of [
      "No problem, let's talk Tuesday", "No, but call me in March", "No worries, send it", "Not interested in email, call me", "no idea what you mean, explain?",
      'Subject "Re: hello": "No, the other one is what…"', "stop by on Monday",
    ]) assert.equal(kind(on("email", note)), "move", note);
    assert.equal(kind(on("email", "no thanks", 5), line(4, "sent", "Understood, all the best")), null, "never chased");
  });

  it("does not owe an answer to a group's line", () => {
    for (const note of ['"See you all" (group Acme x Ours)', '"ok" (voice note, group Acme x Ours)', "[group Acme x Ours] thanks everyone", "They wrote in the group Acme x Ours: ok"]) assert.equal(kind(on("whatsapp", note)), null, note);
    assert.equal(kind(on("whatsapp", '"Can you call me?"', 2), on("whatsapp", '"nice" (group Acme x Ours)')), "move");
    assert.equal(kind(on("whatsapp", "The group rate (for your group of ten) suits me?")), "move");
  });

  it("shows their words without what the mail program added", () => {
    const words = turnOf([on("email", "*Yes*, send it [image: logo.png] [cid:x1@y] <https://files.example/a>\nOn Tue 15 Dec 2026, Alex wrote:\n> Shall I?")], NOW)!.their.words;
    assert.equal(words, "Yes, send it");
  });
});

describe("put off", () => {
  // Due `inDays` from today, planned `plannedAgo` days ago.
  const planned = (inDays: number, plannedAgo: number): Touch => ({ ...line(-inDays, "planned", "follow up"), createdAt: line(plannedAgo, "planned", "").at });

  it("hides somebody until the day, and a word of theirs after the plan brings them back", () => {
    const said = [line(9, "replied", "send me times"), line(8, "sent", "here")];
    assert.equal(putOff([planned(3, 1), ...said], NOW, "UTC"), true);
    assert.equal(putOff([planned(0, 1), ...said], NOW, "UTC"), false, "due today");
    assert.equal(putOff([planned(3, 2), line(1, "replied", "Friday?"), ...said], NOW, "UTC"), false);
  });
});
