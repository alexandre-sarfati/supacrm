import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { testStore } from "@gtmsync/db/testing";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import type { Config } from "../src/config.ts";
import { draftToCopy } from "../src/view/lists.ts";
import { personView } from "../src/view/person.ts";
import { todayView } from "../src/view/today.ts";

const NOW = new Date("2026-12-22T10:00:00Z");
const cfg: Config = {
  actor: "alexandre",
  owners: [{ key: "alexandre", name: "Alex Founder", emails: [] }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "..", "instances", "example", "rulebook.json"), "utf8")),
  sources: [],
  staleAfterMinutes: 60,
  ranks: true,
  autoAdd: false,
};

const trial: FeedPerson = {
  id: "t1",
  identity: { name: "Trial One", email: "one@trial.example", emailKind: "business", country: "fr", city: null, language: null, linkedinUrl: null, role: null, company: null, companySite: null, persona: null },
  flags: [],
  signedUpAt: "2026-12-15T09:00:00Z",
  everTrial: true,
  everPaid: false,
  paying: false,
  inTrial: true,
  usage: { lastActiveAt: null, metrics: { linkedinConnected: 0 } },
  money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: "2026-12-28T00:00:00Z", cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false },
  signals: [],
};

async function book() {
  const store = await testStore();
  await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [trial] }, NOW.toISOString());
  const write = async (args: LogArgs) => { const r = (await log(store, cfg, args, "alexandre", NOW)) as { ok?: boolean }; assert.equal(r.ok, true, JSON.stringify(r)); };
  const group = async (id: string) => (await todayView(store, cfg, { owner: null }, NOW)).groups.find((g) => g.id === id)!.items.map((x) => x.name);
  const panel = async (ref: string) => (await personView(store, cfg, (await store.findPerson(ref))!, NOW))!;
  return { store, write, group, panel };
}

describe("Today on a book", () => {
  it("leaves an unconnected trial alone once you have written, and offers Done on them before", async () => {
    const t = await book();
    assert.deepEqual(await t.group("trial"), ["Trial One"]);
    assert.ok((await t.panel("one@trial.example")).act);
    await t.write({ person: "shop:t1", done: { channel: "email", outcome: "sent", note: "Shall we connect it?" } });
    assert.deepEqual(await t.group("trial"), []);
  });

  it("takes a silent proposal off once you are reminded later", async () => {
    const t = await book();
    await t.write({ lead: { name: "Prop Two", email: "two@acme.example" } });
    await t.write({ person: "two@acme.example", done: { channel: "email", outcome: "proposed", proposal: { amount: 500, currency: "EUR", per: "month", scope: "Five seats" }, at: "2026-12-10T09:00:00Z" } });
    assert.deepEqual(await t.group("stuck"), ["Prop Two"]);
    assert.equal((await t.panel("two@acme.example")).act?.channel, "email");
    await t.write({ person: "two@acme.example", next: { channel: "email", due: "2027-01-05", what: "Ask about the proposal" } });
    assert.deepEqual(await t.group("stuck"), []);
  });

  it("takes a silent proposal off once you are done with them", async () => {
    const t = await book();
    await t.write({ lead: { name: "Prop Four", email: "four@acme.example" } });
    await t.write({ person: "four@acme.example", done: { channel: "email", outcome: "proposed", proposal: { amount: 500, currency: "EUR", per: "month", scope: "Five seats" }, at: "2026-12-10T09:00:00Z" } });
    await t.write({ person: "four@acme.example", done: { channel: "email", outcome: "sent", note: "Did you get it?" } });
    assert.deepEqual(await t.group("stuck"), []);
  });

  it("keeps a draft with no answer day until a line of yours goes out after it was given", async () => {
    const t = await book();
    const draft = { list: { name: "answered" }, people: [{ email: "three@acme.example", facts: { draft: "Two times: Tuesday or Wednesday?" } }] } as LogArgs;
    const later = (args: LogArgs) => log(t.store, cfg, args, "alexandre", new Date("2026-12-22T12:00:00Z"));
    await t.write({ lead: { name: "Draft Three", email: "three@acme.example" } });
    await t.write({ person: "three@acme.example", done: { channel: "email", outcome: "sent", note: "A first note", at: "2026-12-20T09:00:00Z" } });
    await t.write(draft);
    assert.equal((await t.panel("three@acme.example")).draft, "Two times: Tuesday or Wednesday?");
    await later({ person: "three@acme.example", done: { channel: "email", outcome: "sent", note: "Sent it", at: "2026-12-22T11:00:00Z" } });
    assert.equal((await t.panel("three@acme.example")).draft, null);
    // The same draft read again is not a new one.
    await later(draft);
    assert.equal((await t.panel("three@acme.example")).draft, null);
  });

  it("says on the row that a reply is ready, to somebody waiting for your answer", async () => {
    const t = await book();
    await t.write({ lead: { name: "Wait Five", email: "five@acme.example" } });
    await t.write({ person: "five@acme.example", done: { channel: "email", outcome: "replied", note: "What does it cost?", at: "2026-12-21T09:00:00Z" } });
    const row = async () => (await todayView(t.store, cfg, { owner: null }, NOW)).groups.find((g) => g.id === "move")!.items[0]!;
    assert.equal((await row()).draft, false);
    await t.write({ list: { name: "answered" }, people: [{ email: "five@acme.example", facts: { draft: "Ten euros a month.", answer_day: "2026-12-21" } }] } as LogArgs);
    assert.equal((await row()).draft, true);
  });
});

describe("a reply written for somebody who waits", () => {
  it("comes first, then the one on hold, and a held draft cannot be copied", async () => {
    const t = await book();
    // Alphabet and freshness alone would put them the other way round: the plain one wrote last, the ready one first.
    const who = [["Cleo Plain", "plain@acme.example", "2026-12-21T09:00:00Z"], ["Bo Held", "held@acme.example", "2026-12-20T09:00:00Z"], ["Zed Ready", "ready@acme.example", "2026-12-19T09:00:00Z"]] as const;
    for (const [name, email, at] of who) {
      await t.write({ lead: { name, email } });
      await t.write({ person: email, done: { channel: "email", outcome: "replied", note: "What does it cost?", at } });
    }
    const answered = (people: { email: string; facts: Record<string, string> }[]) => t.write({ list: { name: "answered" }, people } as LogArgs);
    await answered([{ email: "held@acme.example", facts: { draft: "Ten euros a month.", hold: "Ask Sam if this call took place" } }, { email: "ready@acme.example", facts: { draft: "Ten euros a month." } }]);
    const move = async () => (await todayView(t.store, cfg, { owner: null }, NOW)).groups.find((g) => g.id === "move")!.items.map((x) => [x.name, x.draft, x.hold]);
    assert.deepEqual(await move(), [["Zed Ready", true, null], ["Bo Held", false, "Ask Sam if this call took place"], ["Cleo Plain", false, null]]);
    const held = await t.panel("held@acme.example");
    assert.deepEqual([held.draft, draftToCopy(held.draft, held.hold)], ["Ten euros a month.", null]);

    // Emptied, the hold is lifted: the draft is ready like any other.
    await answered([{ email: "held@acme.example", facts: { hold: "" } }]);
    assert.deepEqual((await move()).map((x) => x.slice(0, 2)), [["Bo Held", true], ["Zed Ready", true], ["Cleo Plain", false]]);
    const lifted = await t.panel("held@acme.example");
    assert.equal(draftToCopy(lifted.draft, lifted.hold), "Ten euros a month.");
  });
});

describe("replies ready to send", () => {
  const day = "2026-09-01";
  const person = (i: number, group: string, rank: number, more: Record<string, string> = {}) => ({ email: `p${i}@acme.example`, name: `Person ${String(i).padStart(2, "0")}`, facts: { answer: "Tell me more.", answer_day: day, owes: "us", draft: "Here is more.", group, rank: String(rank), ...more } });
  const ready = async (t: Awaited<ReturnType<typeof book>>) => (await todayView(t.store, cfg, { owner: null }, NOW)).groups.find((g) => g.id === "ready")!;

  it("lists them at any age, group A by rank then B, held last, each once on Today", async () => {
    const t = await book();
    await t.write({ lead: { name: "Person 01", email: "p1@acme.example" } });
    // A fresh reply too, so without the block they would wait for an answer further down.
    await t.write({ person: "p1@acme.example", done: { channel: "email", outcome: "replied", note: "Tell me more.", at: "2026-12-21T09:00:00Z" } });
    await t.write({ list: { name: "answered", title: "Answered" }, people: [person(3, "B", 1), person(2, "A", 2, { hold: "Ask Sam first" }), person(1, "A", 10, { answer_day: "2026-12-21" }), person(4, "A", 3), person(5, "A", 4, { owes: "them" }), person(6, "A", 5, { draft: "" })] } as LogArgs);
    const view = await todayView(t.store, cfg, { owner: null }, NOW);
    const [first] = view.groups;
    assert.deepEqual([first!.id, first!.count, first!.items.map((x) => [x.name, x.draft, x.hold])], ["ready", 4, [["Person 04", true, null], ["Person 01", true, null], ["Person 03", true, null], ["Person 02", false, "Ask Sam first"]]]);
    assert.deepEqual(view.groups.slice(1).flatMap((g) => g.items.map((x) => x.name)).filter((name) => name.startsWith("Person")), []);
    assert.deepEqual(first!.more, [{ href: "/people/lists?list=answered&show=waiting", label: "All waiting on answered" }]);
    // Nobody in the book under that address yet: the row opens their line of the list.
    assert.equal(first!.items[0]!.href, "/people/lists?list=answered&r=p4%40acme.example");
    const panel = await t.panel("p1@acme.example");
    assert.deepEqual([panel.draft, panel.answer], ["Here is more.", "Tell me more."]);

    // Sent: it leaves the block, and nothing is owed them elsewhere.
    await t.write({ person: "p1@acme.example", done: { channel: "email", outcome: "sent", note: "Here is more." } });
    assert.deepEqual((await ready(t)).items.map((x) => x.name), ["Person 04", "Person 03", "Person 02"]);
  });

  it("shows 15, never cutting a held one of group A, and nothing when there is none", async () => {
    const t = await book();
    assert.deepEqual((await ready(t)).items, []);
    const many = Array.from({ length: 16 }, (_, i) => person(i + 1, "A", i + 1));
    await t.write({ list: { name: "answered" }, people: [...many, person(17, "A", 17, { hold: "Ask Sam first" }), person(18, "B", 1, { hold: "Ask Sam too" })] } as LogArgs);
    const block = await ready(t);
    assert.deepEqual([block.count, block.items.length, block.items.at(-2)!.name, block.items.at(-1)!.name], [18, 15, "Person 14", "Person 17"]);
  });
});
