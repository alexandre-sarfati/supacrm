import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { askTodo } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { boardQuery, boardView } from "../src/view/board.ts";
import type { BoardView } from "../src/view/board.ts";
import { personView } from "../src/view/person.ts";
import { supportView } from "../src/view/support.ts";
import { companyOf, nameOf } from "../src/view/board.ts";
import { firstSentence, gistOf, textWithoutIds, voiceOf, withoutIds, waitedWords, withoutChannel } from "../src/view/words.ts";
import { agoShort, boardOrder, dueWords, headOf, href, plannedWords, waitingWords, whoseFilter } from "../src/web/page.ts";
import { productLines } from "../src/http/app.ts";
import type { Store } from "@gtmsync/db";

// The views are tested with the example catalogue, as the rules are (test/rules/book.ts): its signal kinds and words.
const NOW = new Date("2026-12-03T10:00:00Z");
const cfg: Config = {
  actor: "alexandre",
  owners: [{ key: "alexandre", name: "Alex Founder", emails: [], avatar: "/alex.webp" }, { key: "ben", name: "Ben Second", emails: [] }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "..", "instances", "example", "rulebook.json"), "utf8")),
  sources: [],
  staleAfterMinutes: 60,
  ranks: true,
  autoAdd: false,
};

const account = (id: string, over: Partial<FeedPerson> = {}): FeedPerson => ({
  id,
  identity: { name: `Person ${id}`, email: `${id}@acme.fr`, emailKind: "business", country: "FR", city: "Lyon", language: "fr", linkedinUrl: null, role: "CEO", company: "Acme", companySite: "acme.fr", persona: null },
  flags: [],
  signedUpAt: "2026-11-20T09:00:00Z",
  everTrial: false,
  everPaid: false,
  paying: false,
  inTrial: false,
  usage: { lastActiveAt: "2026-12-02T09:00:00Z", metrics: { searches: 3, saved: 12, linkedinConnected: 1, invitationsSent: 15, invitationsSent30d: 15, messagesSent: 3, aiDays: 2 } },
  money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false },
  signals: [],
  extra: { phone: "+33 6 12 34 56 78" },
  ...over,
});

/** a1 opened the checkout (to contact), a2 was written to and has a next action, a3 was sent a proposal, a4 did nothing. */
async function book() {
  const store = await testStore();
  const hot = [{ kind: "checkout_opened", source: "product", at: "2026-12-02T08:00:00Z", count: 2 }];
  await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1", { signals: hot }), account("a2", { signals: hot }), account("a3", { signals: hot }), account("a4", { usage: { lastActiveAt: null, metrics: {} }, signedUpAt: "2026-06-01T09:00:00Z" })] }, NOW.toISOString());
  const write = async (args: LogArgs, actor = "alexandre") => assert.equal(((await log(store, cfg, args, actor, NOW)) as { ok: boolean }).ok, true, JSON.stringify(args));
  await write({ person: "shop:a2", done: { channel: "email", outcome: "sent", note: "Asked what blocked the checkout", at: "2026-12-02T09:00:00Z" }, next: { channel: "call", due: "2026-12-01", what: "Call if no answer" } }, "ben");
  await write({ person: "shop:a3", done: { channel: "email", outcome: "proposed", proposal: { amount: 500, currency: "EUR", per: "month", scope: "Outreach run for them" }, at: "2026-12-01T09:00:00Z" } });
  return store;
}
const column = (b: Awaited<ReturnType<typeof boardView>>, id: string) => b.columns.find((c) => c.id === id)!;

/** A verified customer: the product says paying, billing says a charge taken and a period still running. */
const customer = (id: string): FeedPerson => {
  const base = account(id, { paying: true, everPaid: true });
  return { ...base, money: { ...base.money, mrrEur: 99, plan: { name: "Pro", months: 1, amount: 99, listAmount: 99, currency: "EUR", periodEnd: "2027-01-20T00:00:00Z", lastPaid: { amount: 99, at: "2026-11-20T00:00:00Z" }, paidBy: null } } };
};
/** A support request as the assistant logs it: they wait on us, or we answered and wait on them. */
async function asks(store: Store, person: string, since: string, waitingOn: "us" | "them" = "us", asked = "The export fails") {
  assert.equal(((await log(store, cfg, { person, support: { asked, channel: "email", since, waitingOn, severity: "blocked", askedBy: "customer", proof: { at: since, channel: "email" } } }, "ben", NOW)) as { ok: boolean }).ok, true);
}
/** c1 asked yesterday and waits on us; c2 was answered; c3 has waited six working days; a1, no customer, asked too. */
async function supportBook() {
  const store = await book();
  await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [customer("c1"), customer("c2"), customer("c3")] }, NOW.toISOString());
  await asks(store, "shop:c1", "2026-12-02T08:00:00Z");
  await asks(store, "shop:c2", "2026-12-01T08:00:00Z", "us", "How do I add a seat");
  await asks(store, "shop:c2", "2026-12-02T09:00:00Z", "them", "How do I add a seat");
  await asks(store, "shop:c3", "2026-11-25T08:00:00Z");
  await asks(store, "shop:a1", "2026-12-03T08:00:00Z");
  return store;
}

describe("a name nobody typed", () => {
  it("is read from what their addresses spell out, a mailbox's first, then their profile's", () => {
    assert.equal(nameOf({ name: null, email: "hello@acme.example", linkedinUrl: "https://www.linkedin.com/in/marie-dupont-4a1b2c3" }), "Marie Dupont");
    assert.equal(nameOf({ name: null, email: "hello@acme.example", linkedinUrl: "https://www.linkedin.com/in/mdupont", company: "Acme" }), "hello@acme.example");
    assert.equal(nameOf({ name: null, email: "marie.dupont@acme.example", linkedinUrl: "https://www.linkedin.com/in/md-1" }), "Marie Dupont");
  });
  it("is their address, never a mailbox's word or the mail provider taken for a company", () => {
    // A signup with no name, on a personal mailbox whose provider the feed gave as the company.
    const signup = { name: null, email: "zed@mailbox.org", company: "mailbox" };
    assert.equal(nameOf(signup), "zed@mailbox.org");
    assert.equal(companyOf(signup), null);
    for (const word of ["mailbox", "info", "contact", "hello", "admin", "team", "sales", "support", "office"]) {
      assert.equal(nameOf({ name: word, email: `${word}@atelier.example`, company: null }), `${word}@atelier.example`);
      assert.equal(nameOf({ name: null, email: `${word}@atelier.example`, company: "Atelier Onze" }), `${word}@atelier.example`);
    }
    assert.equal(companyOf({ name: "info", email: "info@atelier.example", company: null }), "atelier.example", "nobody's name: the company is the address's domain");
    assert.equal(companyOf({ name: null, email: "info@gmail.com", company: null }), null);
    assert.equal(companyOf({ name: null, email: "zed@gmail.com", company: "Atelier Onze" }), "Atelier Onze", "a company the book holds stays");
    assert.equal(companyOf({ name: "Zed Okoro", email: "zed@atelier.example", company: null }), null);
  });
});

describe("a WhatsApp line", () => {
  const said = (outcome: "sent" | "replied", note: string) => voiceOf({ channel: "whatsapp", outcome, note }, "Zed", outcome === "sent" ? "us" : "them");
  it("reads as the message itself, whoever wrote and wherever", () => {
    assert.deepEqual(said("sent", 'The founder wrote in the group Zed and the long-named Ours team: "bon courage"'), { act: "You wrote to Zed on WhatsApp", quote: "bon courage", quoted: true });
    assert.deepEqual(said("sent", 'A teammate wrote in the group Zed x Ours: "On regarde"'), { act: "You wrote to Zed on WhatsApp", quote: "On regarde", quoted: true });
    assert.deepEqual(said("replied", 'They wrote, a voice note: "Je te rappelle ce soir"'), { act: "Zed wrote on WhatsApp", quote: "Je te rappelle ce soir", quoted: true });
    assert.deepEqual(said("replied", 'They wrote: "il a dit "non" hier"'), { act: "Zed wrote on WhatsApp", quote: 'il a dit "non" hier', quoted: true });
    assert.equal(gistOf('The founder wrote in the group Zed x Ours: "bon courage"'), '"bon courage"');
    // As the collector writes it now: the words first, what kind and where after.
    assert.deepEqual(said("sent", '"bon courage" (group Zed x Ours)'), { act: "You wrote to Zed on WhatsApp", quote: "bon courage", quoted: true });
    assert.deepEqual(said("replied", '"Je te rappelle ce soir" (voice note, group Zed x Ours, teammate)'), { act: "Zed wrote on WhatsApp", quote: "Je te rappelle ce soir", quoted: true });
  });
  it("a collected mail reads as its first words, else its subject, never both in one quote", () => {
    const mail = (note: string) => voiceOf({ channel: "email", outcome: "sent", note }, "Zed", "us").quote;
    assert.equal(mail('Subject "Your export": "Here is the file, tell me"; mailbox sam@ours.example'), "Here is the file, tell me");
    assert.equal(mail('Subject "Your export"'), "Your export");
  });
  it("names a picture or a voice note with no words as a fact, and quotes nothing when nothing was said", () => {
    assert.deepEqual(said("replied", "They wrote in the group Zed x Ours, an image"), { act: "Zed wrote on WhatsApp", quote: "An image", quoted: false });
    assert.deepEqual(said("replied", "A voice note (group Zed x Ours)"), { act: "Zed wrote on WhatsApp", quote: "A voice note", quoted: false });
    assert.equal(said("sent", "The founder wrote in the group Zed x Ours").quote, null);
  });
});

describe("a mail an assistant sent", () => {
  it("is told by how it starts, not by its subject", () => {
    const note = "Re: your trial (thread t1, message m1); gist: Your trial ends on Friday.; sent by the assistant on the founder's click";
    assert.equal(gistOf(note), "Your trial ends on Friday");
    assert.equal(voiceOf({ channel: "email", outcome: "sent", note }, "Ada", "us").quote, "Your trial ends on Friday.");
    assert.equal(gistOf("Re: your trial (thread t1, message m1)"), "Re: your trial");
  });
});

describe("a line as a page says it", () => {
  it("keeps the words of a quote without its marks, an hour whole, and a decision as a fact", () => {
    assert.equal(voiceOf({ channel: "linkedin", outcome: "sent", note: "\"Bonjour Ada, une question…\"" }, "Ada", "us").quote, "Bonjour Ada, une question…");
    assert.equal(voiceOf({ channel: "email", outcome: "replied", note: "\"Sure\"; his whole answer to the cold mail." }, "Ada", "them").quote, "Sure");
    const met = voiceOf({ channel: "meeting", outcome: "talked", note: "Held 2026-12-08 11:30 Europe/Paris with Alex (Google Meet)." }, "Ada", "us");
    assert.equal(textWithoutIds(met.quote!), "Held 8 Dec, 11:30 with Alex (Google Meet).");
    assert.equal(voiceOf({ channel: "whatsapp", outcome: "let_be", note: "Second account of Ada; all follow-up live on u:cmab12cd34ef56gh78ij. Nothing sent." }, "Ada", "us").quoted, false);
  });

  it("drops a tool's account key and says a rule's code word in words", () => {
    assert.equal(textWithoutIds("Duplicate lead: this is Ada Lark, u:cmab12cd34ef56gh78ij. Nothing sent."), "Duplicate lead: this is Ada Lark. Nothing sent.");
    assert.equal(textWithoutIds("Owner's decision is LET_BE: nothing is owed (let_be, owner 3 Dec)"), "Owner's decision is let be: nothing is owed (let be, owner 3 Dec)");
    assert.equal(textWithoutIds("to_contact"), "to_contact", "a value alone is left as it is");
    assert.deepEqual(withoutIds({ key: "u:cmab12cd34ef56gh78ij", why: "Lead u:cmab12cd34ef56gh78ij" }), { key: "u:cmab12cd34ef56gh78ij", why: "Lead" }, "a person's key survives: a page opens them by it");
    assert.equal(textWithoutIds("Write to ada_lark@mail.example at https://x.example/a_b today"), "Write to ada_lark@mail.example at https://x.example/a_b today");
  });
});

describe("the board's view", () => {
  it("puts each person in their column as a finished card", async () => {
    const b = await boardView(await book(), cfg, boardQuery(new URLSearchParams()), NOW);
    assert.deepEqual(b.strip.map((s) => [s.column, s.count]), [["to_contact", 1], ["contacted", 1], ["talking", 0], ["meeting", 0], ["trial", 1], ["won", 0], ["lost", 0]]);
    assert.equal(b.strip[0]!.title, "To contact");
    const [todo] = column(b, "to_contact").shown;
    assert.equal(todo!.name, "Person a1");
    assert.equal(todo!.sub, "Acme");
    assert.equal(todo!.last, null);
    assert.match(todo!.why, /checkout/i);
    const [sent] = column(b, "contacted").shown;
    assert.deepEqual(sent!.last, { words: "Email: sent, waiting", at: "2026-12-02T09:00:00.000Z", theirs: false });
    assert.deepEqual(sent!.next, { channel: "call", channelWords: "Phone call", at: sent!.next!.at, note: "Call if no answer", first: "Call if no answer", late: true });
    assert.deepEqual(sent!.owner, { key: "ben", name: "Ben Second", avatar: null, handle: "ben" });
    const [deal] = column(b, "trial").shown;
    assert.equal(deal!.proposal, true);
    assert.equal(deal!.amount, "EUR 500 a month");
    assert.deepEqual(deal!.owner, { key: "alexandre", name: "Alex Founder", avatar: "/alex.webp", handle: "alex" });
  });

  it("counts everybody, what is due and who moved, and names the owners and the entrances", async () => {
    const b = await boardView(await book(), cfg, boardQuery(new URLSearchParams()), NOW);
    assert.deepEqual(b.counts, { everybody: 3, inBook: 4, dueToday: 0, overdue: 1, noNext: 1, moved: 2, churnRisk: 0, toRepair: b.counts.toRepair });
    assert.deepEqual(b.owners.map((o) => o.key), ["alexandre", "ben"]);
    assert.deepEqual(b.entrances.map((e) => [e.id, e.count]), [["signup", 3], ["customer", 0], ["cold", 0]]);
    assert.equal(b.found, null);
  });

  it("counts today and late as the to-do does: past a member's daily cap is later", async () => {
    const store = await book();
    for (const [capped, late] of [[cfg, 1], [{ ...cfg, dailyCap: { ben: 0 } }, 0]] as const) {
      const b = await boardView(store, capped, boardQuery(new URLSearchParams()), NOW);
      const todo = (await askTodo(store, capped, NOW)).counts as Record<string, number>;
      assert.deepEqual([b.counts.overdue, b.counts.dueToday], [todo.overdue, todo["due today"]]);
      assert.equal(b.counts.overdue, late);
    }
  });

  it("filters by owner, next action and who moved, and finds anybody in the book by a word", async () => {
    const store = await book();
    const view = (query: string) => boardView(store, cfg, boardQuery(new URLSearchParams(query)), NOW);
    assert.deepEqual((await view("owner=ben")).columns.flatMap((c) => c.shown.map((x) => x.name)), ["Person a2"]);
    assert.deepEqual((await view("next=planned")).columns.flatMap((c) => c.shown.map((x) => x.name)), ["Person a2"]);
    assert.deepEqual((await view("moved=1")).columns.flatMap((c) => c.shown.map((x) => x.name)).sort(), ["Person a2", "Person a3"]);
    assert.equal((await view("owner=ben")).counts.everybody, 3, "the counts stay the whole board's");
    assert.deepEqual((await view("q=a4")).found!.map((f) => f.name), ["Person a4"], "somebody off the board is found too");
    assert.deepEqual(boardQuery(new URLSearchParams("e=nope&next=soon&owner=a b")), boardQuery(new URLSearchParams()), "what the address does not know is dropped");
  });
});

describe("one person's view", () => {
  it("holds every block of the panel, already worded", async () => {
    const store = await book();
    const p = (await personView(store, cfg, "shop:a3", NOW))!;
    assert.deepEqual(p.header, { name: "Person a3", avatar: null, sub: "CEO · Acme", about: p.header.about, phone: "+33612345678", country: "FR", email: "a3@acme.fr", linkedinUrl: null, site: "acme.fr" });
    assert.ok(p.header.about.includes("Lyon, France"), p.header.about.join("|"));
    assert.equal(p.proposal!.amount, "EUR 500 a month");
    assert.equal(p.proposal!.scope, "Outreach run for them");
    assert.deepEqual(p.proposal!.lines.map((l) => l.title), ["Proposal sent: EUR 500 a month"]);
    assert.equal(p.brief, null);
    assert.equal(p.score.max, 100);
    assert.ok(p.score.parts.length > 0 && p.score.parts.length <= 4);
    assert.deepEqual(p.timeline.map((l) => [l.kind, l.title]), [["signal", "Opened the checkout, did not pay"], ["touch", "Proposal sent: EUR 500 a month"], ["step", "Signed up"]]);
    assert.equal(p.timeline[0]!.detail, "2 times");
    assert.equal(p.timeline[1]!.detail, "by Alex");
    assert.deepEqual(p.usage.map((u) => [u.value, u.label]), [["15", "Invitations sent"], ["3", "Messages sent"], ["2", "Days from their AI"], ["yesterday", "Last active"]]);
    assert.deepEqual(p.links, [{ label: "Customer page", href: "/leads/a3" }]);
  });

  it("somebody with an account who is also reached elsewhere is one person, and the panel says their account: plan, charge, paid, since when, on the product's own host", async () => {
    const store = await testStore();
    const paying: FeedPerson = { ...account("t1"), paying: true, everPaid: true, money: { ...account("t1").money, mrrEur: 22, plan: { name: "Pro quarterly", months: 3, amount: 66, listAmount: 132, currency: "EUR", periodEnd: "2026-12-15T00:00:00Z", lastPaid: { amount: 79.2, at: "2026-09-15T00:00:00Z" }, paidBy: null }, nextCharge: { amountEur: 66, at: "2026-12-15T12:00:00Z", plan: "Pro quarterly" } } };
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [paying] }, NOW.toISOString());
    const key = (await store.findPerson("shop:t1"))!;
    // The same person seen by a campaign (their email) and by a messaging channel (their number): no second row.
    const seen = async (lead: Record<string, unknown>, done: LogArgs["done"]) => (await log(store, cfg, { lead, done } as LogArgs, "alexandre", NOW)) as { ok: boolean; person: string };
    const mail = await seen({ id: "c-1", email: "T1@acme.fr" }, { channel: "email", outcome: "replied", note: "Yes, send it", at: "2026-12-02T10:00:00Z" });
    const chat = await seen({ id: "w-1", phone: "+33612345678" }, { channel: "whatsapp", outcome: "replied", note: "Call me", at: "2026-12-02T11:00:00Z" });
    assert.deepEqual([mail, chat].map((x) => [x.ok, x.person]), [[true, key], [true, key]]);
    assert.equal((await store.query("SELECT count(*)::int AS n FROM person", 1)).rows[0]!.n, 1);
    assert.deepEqual((await store.query("SELECT DISTINCT person FROM record", 5)).rows, [{ person: key }], "every source's record sits under the one person");
    const p = (await personView(store, { ...cfg, sources: [{ type: "feed", name: "shop", location: "https://admin.shop.example/api/feed" }] }, key, NOW))!;
    assert.deepEqual(p.money.map((m) => [m.label, m.value]), [["Plan", "Pro quarterly"], ["Next charge", "€66 on 15 Dec"], ["Last paid", "€79 on 15 Sept"], ["Signed up", "20 Nov"]]);
    assert.ok(p.usage.some((u) => u.label === "Last active"));
    assert.deepEqual(p.timeline.filter((l) => l.kind === "touch").map((l) => l.channel).sort(), ["email", "whatsapp"]);
    assert.deepEqual(p.links, [{ label: "Customer page", href: "https://admin.shop.example/leads/t1" }]);
  });

  it("a booking pushed as a line and as a signal is one line of the story, and the reason says it once", async () => {
    const store = await testStore();
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("b1")] }, NOW.toISOString());
    const at = "2026-12-02T15:01:41.337Z";
    const out = (await log(store, cfg, { person: "shop:b1", done: { channel: "meeting", outcome: "booked", at, externalId: "calcom:8EDown3mkSTX1G7KFbofV6", collected: true, note: "Booked: 2026-12-04 11:30 Europe/Paris with Alex (outreach, cal.com booking 8EDown3mkSTX1G7KFbofV6)" }, signal: { source: "calendar", kind: "call_booked", at, detail: "Booked 2026-12-04 11:30 Europe/Paris with Alex (outreach, cal.com booking 8EDown3mkSTX1G7KFbofV6)" } } as LogArgs, "alexandre", NOW)) as { ok: boolean };
    assert.equal(out.ok, true, JSON.stringify(out));
    const p = (await personView(store, cfg, "shop:b1", NOW))!;
    assert.deepEqual(p.timeline.filter((l) => /book/i.test(l.title)).map((l) => l.kind), ["touch"]);
    assert.match(p.score.why, /Call booked on 2 Dec for 4 Dec, 11:30 with Alex$/);
    assert.doesNotMatch(p.score.why, /\(|cal\.com|Europe/);
  });

  it("answers to every key a person ever had, and to nobody with null", async () => {
    const store = await book();
    const key = (await store.findPerson("shop:a2"))!;
    for (const ref of ["shop:a2", "a2@acme.fr", key]) assert.equal((await personView(store, cfg, ref, NOW))!.key, (await personView(store, cfg, key, NOW))!.key, ref);
    assert.equal(await personView(store, cfg, "u:nobody", NOW), null);
  });

  it("adds the product's own lines: its emails with what came back, and its steps", async () => {
    const detail = { timeline: [
      { at: "2026-11-25T08:00:00Z", kind: "email" as const, title: "We emailed: Welcome", marks: [{ label: "clicked", at: "2026-11-26T08:00:00Z" }] },
      { at: "2026-11-21T08:00:00Z", kind: "step" as const, title: "First search" },
    ] };
    const lines = (await personView(await book(), cfg, "shop:a4", NOW, { detail, state: "read" }))!.timeline;
    assert.deepEqual(lines.map((l) => [l.kind, l.title, l.detail]), [["email", "We emailed: Welcome", "clicked 26 Nov"], ["step", "First search", undefined], ["step", "Signed up", undefined]]);
  });
});

describe("support is not sales", () => {
  it("whoever has an open request is under the Support tab and nowhere on the board, however long they waited; who waits on us first", async () => {
    const store = await supportBook();
    const b = await boardView(store, cfg, boardQuery(new URLSearchParams()), NOW);
    assert.ok(!("support" in b), "the board carries no support");
    const onBoard = [...b.columns.flatMap((c) => [...c.shown, ...c.rest]), ...b.queue, ...b.won.shown, ...b.lost.shown].map((c) => c.name);
    assert.ok(!["Person c1", "Person c2", "Person c3", "Person a1"].some((n) => onBoard.includes(n)), onBoard.join());
    assert.equal(b.entrances.find((e) => e.id === "customer")!.count, 0, "no customer with an open request is left on the board");
    assert.equal(b.counts.churnRisk, 0);
    assert.equal(href({ ...boardQuery(new URLSearchParams()), p: null }, { risk: "churn" }), "/pipeline?risk=churn");

    const s = await supportView(store, cfg, NOW);
    assert.deepEqual(s.list.map((l) => [l.name, l.asked, l.waitingOn, l.hoursWaiting, l.late, l.churnRisk]), [["Person c3", "The export fails", "us", 146, true, ["Their request of 25 Nov has waited on us 6 working days"]], ["Person c1", "The export fails", "us", 26, true, null], ["Person c2", "How do I add a seat", "them", 0, false, null]]);
    assert.deepEqual([s.waitingOnUs, s.waitingOnThem], [2, 1]);
    assert.deepEqual(s.unverified.map((l) => [l.name, l.waitingOn, l.missing]), [["Person a1", "us", ["billing: no plan paid now, no credit bought", "product: not on a paid offer"]]]);
    const first = s.list[1]!;
    assert.deepEqual([first.company, first.channelWords, first.severity, first.kind, first.decide, first.since, first.owner?.key, first.next], ["Acme", "Email", "blocked", null, false, "2026-12-02T08:00:00.000Z", "ben", null]);
  });

  it("the Support tab says the planned answer once, and who it waits on", async () => {
    const store = await supportBook();
    const s = await supportView(store, cfg, NOW);
    const c1 = s.list[1]!;
    assert.equal(plannedWords({ due: "2026-12-04", what: "Send the fixed export. Then call them to check it opens.", first: "Send the fixed export." }, c1.asked, NOW, s.timezone), "Answer planned tomorrow: Send the fixed export.");
    assert.equal(plannedWords({ due: "2026-12-04", what: "The export fails, fix it", first: "The export fails." }, c1.asked, NOW, s.timezone), "Answer planned tomorrow");
    assert.deepEqual([waitingWords(c1), waitingWords(s.list[2]!)], ["waiting on us 26 h", "we answered, waiting on them"]);
    assert.deepEqual(["Call v2.1 users. Then mail", "One line, no stop", "Really? Yes", "First\nsecond", "Ends here."].map(firstSentence), ["Call v2.1 users.", "One line, no stop", "Really?", "First", "Ends here."]);
  });

  it("churn risk is a card only once the request is closed and a signal remains", async () => {
    const store = await supportBook();
    const view = (query: string) => boardView(store, cfg, boardQuery(new URLSearchParams(query)), NOW);
    const cards = (b: BoardView) => b.columns.flatMap((c) => c.shown);
    assert.deepEqual(cards(await view("risk=churn")), []);
    assert.equal(((await log(store, cfg, { person: "shop:c3", done: { channel: "email", outcome: "resolved", note: "Export fixed", at: "2026-12-03T09:00:00Z" } }, "ben", NOW)) as { ok: boolean }).ok, true);
    const all = await view("");
    assert.equal(all.counts.churnRisk, 1);
    const risky = cards(await view("risk=churn"));
    assert.deepEqual(risky.map((c) => c.name), ["Person c3"]);
    assert.match(risky[0]!.churnRisk!.join("; "), /took 6 working days to close/);
    assert.match(risky[0]!.why, /^Their request of \d+ \w+ took 6 working days to close/);
    assert.ok(!(await supportView(store, cfg, NOW)).list.some((l) => l.name === "Person c3"), "one person, one place");
    assert.equal(boardQuery(new URLSearchParams("risk=nope")).risk, null);
  });

  it("a request left as it is is closed, never a churn-risk card, and reads `Left as it is` in their story", async () => {
    const store = await supportBook();
    const view = (query: string) => boardView(store, cfg, boardQuery(new URLSearchParams(query)), NOW);
    assert.equal(((await log(store, cfg, { person: "shop:c3", done: { channel: "email", outcome: "let_be", note: "Quiet since 9 Nov", at: "2026-12-03T09:00:00Z" } }, "ben", NOW)) as { ok: boolean }).ok, true);
    assert.equal((await view("")).counts.churnRisk, 0, "six working days of waiting, closed by a decision: no card");
    assert.ok(!(await supportView(store, cfg, NOW)).list.some((l) => l.name === "Person c3"));
    const c3 = (await personView(store, cfg, "shop:c3", NOW))!.support!;
    assert.deepEqual([c3.request, c3.lines[0]!.title], [null, "Left as it is: Quiet since 9 Nov"]);
  });

  it("the person's panel tells the request, the two proofs, the story and why they may leave", async () => {
    const store = await supportBook();
    const c2 = (await personView(store, cfg, "shop:c2", NOW))!.support!;
    assert.deepEqual(c2.request, { asked: "How do I add a seat", channelWords: "Email", severity: "blocked", kind: null, decide: false, decision: null, since: "2026-12-01T08:00:00.000Z", waitingOn: "them", hoursWaiting: 0, waited: "0 h", late: false });
    assert.deepEqual([c2.inLane, c2.verified, c2.proofs, c2.churnRisk], [true, true, ["billing: they pay now", "product: on a paid offer"], null]);
    assert.deepEqual(c2.lines.map((l) => [l.title, l.detail]), [["We answered", "by Ben"], ["They asked: How do I add a seat", "by Ben"]]);
    const p3 = (await personView(store, cfg, "shop:c3", NOW))!;
    const c3 = p3.support!;
    assert.equal(c3.inLane, true);
    // Why now is the play's reason, not what they use; the wait is in working days and said once.
    assert.match(p3.score.why, /^Asked \d+ \w+, no answer for 6 working days$/);
    assert.equal(c3.request!.waited, "6 working days");
    assert.deepEqual(c3.churnRisk, []);
    assert.equal((await personView(store, cfg, "shop:c2", NOW))!.score.why, "Asked 1 Dec, we answered: waiting on them");
    const a1 = (await personView(store, cfg, "shop:a1", NOW))!;
    assert.deepEqual([a1.support!.verified, a1.support!.inLane, a1.support!.proofs], [false, false, ["billing: no plan paid now, no credit bought", "product: not on a paid offer"]]);
    assert.ok(!a1.timeline.some((l) => /export/.test(l.title)), "a support line is no line of the sales timeline");
    assert.equal((await personView(store, cfg, "shop:a2", NOW))!.support, null);
    assert.equal(((await log(store, cfg, { person: "shop:c2", done: { channel: "email", outcome: "resolved", note: "Seat added", at: "2026-12-03T09:00:00Z" } }, "ben", NOW)) as { ok: boolean }).ok, true);
    const closed = (await personView(store, cfg, "shop:c2", NOW))!.support!;
    assert.deepEqual([closed.request, closed.inLane, closed.lines[0]!.title], [null, false, "Request closed: Seat added"]);
  });
});

describe("a panel never shows a wrong state", () => {
  const never = () => new Promise<null>(() => {});

  it("a feed that is late or fails costs the product's lines only, and is said", async () => {
    const started = Date.now();
    assert.deepEqual(await productLines("detail:t:shop:a1", never, 30), { detail: null, state: "unread" });
    assert.ok(Date.now() - started < 1000, "the budget is the feed's, not the panel's");
    assert.deepEqual(await productLines("detail:t:shop:a1", () => Promise.reject(new Error("HTTP 500")), 30), { detail: null, state: "unread" });
    assert.deepEqual(await productLines("detail:t:shop:a1", async () => null, 30), { detail: null, state: "none" });
    const detail = { timeline: [{ at: "2026-11-21T08:00:00Z", kind: "step" as const, title: "First search" }] };
    assert.deepEqual(await productLines("detail:t:shop:a1", async () => detail, 30), { detail, state: "read" });
  });

  it("the book's own blocks are whole whatever the feed does: next, support, brief, timeline", async () => {
    const store = await supportBook();
    const whole = (await personView(store, cfg, "shop:c1", NOW, { detail: { timeline: [{ at: "2026-11-21T08:00:00Z", kind: "step", title: "First search" }] }, state: "read" }))!;
    const without = (await personView(store, cfg, "shop:c1", NOW, productLines("detail:t:shop:c1", never, 30)))!;
    assert.equal(without.product, "unread");
    assert.equal(whole.product, "read");
    const { timeline: all, product: _a, ...book } = whole;
    const { timeline: some, product: _b, ...same } = without;
    assert.deepEqual(same, book, "nothing of the book depends on the feed's detail");
    assert.ok(same.support?.request && same.header.about.includes("French"));
    assert.deepEqual(all.filter((l) => l.title !== "First search"), some);
  });
});

describe("a line beside its channel's chip", () => {
  it("drops the channel's own word at its start, and nothing else", () => {
    assert.equal(withoutChannel("WhatsApp: tell David where the fix stands.", "whatsapp"), "Tell David where the fix stands.");
    assert.equal(withoutChannel("Email: settle the second charge", "email"), "Settle the second charge");
    assert.equal(withoutChannel("Call +33 6 12 34 56 78 before access ends", "call"), "+33 6 12 34 56 78 before access ends");
    assert.equal(withoutChannel("LinkedIn: answer her comment", "linkedin"), "Answer her comment");
    assert.equal(withoutChannel("Call back Hugo about the export", "call"), "Call back Hugo about the export");
    assert.equal(withoutChannel("WhatsApp: tell David", "email"), "WhatsApp: tell David");
    assert.equal(withoutChannel("Email:", "email"), "Email:");
    // A sequence's own label is an assistant's bookkeeping: the reminder is what to do.
    assert.equal(withoutChannel("Touch 2 (value): Check Zed's reply in 'Zed x Ours'; if silent, call.", "whatsapp"), "Check Zed's reply in 'Zed x Ours'; if silent, call.");
    assert.equal(withoutChannel("Touch 3: Email: send the price", "email"), "Send the price");
    assert.equal(withoutChannel("Touch base with Zed", "call"), "Touch base with Zed");
  });

  it("says a wait in hours under two working days, then in working days", () => {
    assert.deepEqual([0, 26, 47, 48, 634].map(waitedWords), ["0 h", "26 h", "47 h", "2 working days", "26 working days"]);
  });
});

describe("a card reads in one second", () => {
  it("says where they stand, who spoke last, the score's first reason, and what is not for today", async () => {
    const store = await book();
    await log(store, cfg, { person: "shop:a3", next: { channel: "whatsapp", due: "2026-12-03", what: "Ask if the proposal fits. Then call." } }, "alexandre", NOW);
    await log(store, cfg, { person: "shop:a1", done: { channel: "email", outcome: "replied", note: "Yes, call me", at: "2026-12-03T08:00:00Z" }, next: { channel: "call", due: "2026-12-03", what: "Call them" } }, "alexandre", NOW);
    const capped = { ...cfg, dailyCap: { alexandre: 1 } };
    const cards = (await boardView(store, capped, boardQuery(new URLSearchParams()), NOW)).columns.flatMap((c) => c.shown);
    const by = (name: string) => cards.find((c) => c.name === name)!;
    assert.equal(by("Person a2").stage, "Never paid");
    assert.match(by("Person a2").top!, /\+\d+$/);
    assert.deepEqual([by("Person a2").last!.theirs, by("Person a1").last!.theirs], [false, true]);
    // Ben's late call is his own; of Alexandre's two due today one is past his cap of one.
    assert.equal(by("Person a2").later, false);
    assert.equal([by("Person a1"), by("Person a3")].filter((c) => c.later).length, 1);
    const b = await boardView(store, capped, boardQuery(new URLSearchParams()), NOW);
    const tz = b.timezone;
    const cardsOf = b.columns.flatMap((c) => c.shown);
    assert.deepEqual(whoseFilter(b.owners, "alexandre").map((o) => [o.key, o.label]), [[null, "All"], ["alexandre", "Me"], ["ben", "Ben"]]);
    const late = cardsOf.find((c) => c.next?.channel === "call" && dueWords(new Date(c.next.at), NOW, tz).text === "Late 2d")!;
    assert.deepEqual([late.next!.channelWords, late.next!.first], ["Phone call", "Call if no answer"]);
    assert.ok(cardsOf.some((c) => c.next?.channel === "whatsapp" && dueWords(new Date(c.next.at), NOW, tz).tone === "today"));
    // A column always shows its head as cards: the one past the cap is drawn whole, nothing is folded here.
    assert.ok(b.columns.every((c) => headOf(c.shown)[1].length === 0));
    assert.deepEqual(headOf([{ later: true, next: { at: "2026-12-09" } }, { later: false, next: null }, { later: true, next: { at: "2026-12-05" } }, { later: true, next: { at: "2026-12-06" } }, { later: true, next: { at: "2026-12-04" } }]).map((l) => l.map((c) => c.next?.at ?? "now")), [["now", "2026-12-04", "2026-12-05"], ["2026-12-06", "2026-12-09"]]);
    // The panel steps through the board as it is drawn: a column's cards, its "Later", its fold, the queue under "To contact".
    const line = (key: string, at?: string) => ({ key, later: Boolean(at), next: at ? { at } : null });
    const end = { shown: [line("w")], rest: [] };
    assert.deepEqual(boardOrder({ columns: [{ id: "to_contact", shown: [line("l1", "2026-12-09"), line("l2", "2026-12-08"), line("t"), line("l3", "2026-12-04"), line("l4", "2026-12-05")], rest: [line("r")] }, { id: "contacted", shown: [line("c")], rest: [] }], queue: [line("q")], won: end, lost: { shown: [], rest: [line("x")] } } as never), ["t", "l3", "l4", "l2", "l1", "r", "q", "c", "w", "x"]);
    assert.ok(cardsOf.some((c) => c.last && !c.last.theirs && agoShort(new Date(c.last.at), NOW, tz) === "yesterday" && c.top), "yesterday, we wrote; the score's first reason");
    assert.deepEqual(b.columns.filter((c) => c.id === "meeting").map((c) => c.count), [0]);
    assert.ok(!cardsOf.some((c) => c.next?.first?.includes("Then call.")), "a card shows the first sentence only");
  });

  it("words a due day and a last contact short", () => {
    const due = (iso: string) => dueWords(new Date(iso), NOW, "Europe/Paris");
    assert.deepEqual([due("2026-12-01T12:00:00Z"), due("2026-12-03T20:00:00Z"), due("2026-12-04T12:00:00Z"), due("2026-12-08T12:00:00Z"), due("2026-12-20T12:00:00Z")].map((d) => `${d.text}/${d.tone}`), ["Late 2d/late", "Today/today", "Tomorrow/soon", "Tue 8/soon", "20 Dec/soon"]);
    assert.deepEqual(["2026-12-03T08:00:00Z", "2026-12-02T08:00:00Z", "2026-11-30T08:00:00Z", "2026-10-07T08:00:00Z"].map((d) => agoShort(new Date(d), NOW, "Europe/Paris")), ["today", "yesterday", "3d ago", "7 Oct"]);
  });

  it("the panel of somebody in support: their request, nothing planned, no brief yet", async () => {
    const store = await supportBook();
    const key = (await store.findPerson("shop:c1"))!;
    const p = (await personView(store, cfg, key, NOW))!;
    assert.deepEqual([p.next, p.brief, p.support?.request?.asked], [null, null, "The export fails"]);
  });
});

// The "over HTTP" tests (the views and the page served to a token, the page's escaping) wait in http.todo.ts.
