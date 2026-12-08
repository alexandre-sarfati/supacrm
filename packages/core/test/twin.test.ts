import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { askTodo } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { loadPeople } from "../src/book/people.ts";
import { testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { nameKey, sameHuman } from "@gtmsync/rules/twin";

const NOW = new Date("2026-12-03T10:00:00Z");
const cfg: Config = { actor: "ana", owners: [{ key: "ana", name: "Ana", emails: [] }], timezone: "Europe/Paris", boardUrl: "https://book.example.com", catalogue: {}, sources: [], staleAfterMinutes: 60, ranks: false, autoAdd: false };

async function book() {
  const store = await testStore();
  const write = async (args: LogArgs) => (await log(store, cfg, args, "ana", NOW)) as Record<string, any>;
  const repair = async () => ((await askTodo(store, cfg, NOW)) as Record<string, any>).broken?.items.filter((i: any) => i.invariant === "maybe_same") ?? [];
  return { store, write, repair, count: async () => (await loadPeople(store, NOW)).facts.length };
}
const met = { channel: "meeting", outcome: "talked", note: "Met at the fair." } as const;

describe("one human, two rows", () => {
  it("a name and a company are compared without accent, case, sign or a site's ending", () => {
    assert.equal(nameKey("Zoé  LE-GALL"), "zoe le gall");
    assert.equal(nameKey("Zoé"), null, "a first name names nobody");
    assert.equal(sameHuman({ name: "Zoé Le Gall", company: "Sales-Ignition" }, { name: "zoe le gall", email: "zoe@salesignition.com" }), true);
    assert.equal(sameHuman({ name: "Zoé Le Gall", company: "Acme" }, { name: "Zoé Le Gall", email: "zoe@gmail.com" }), false, "a personal mailbox says no company");
    assert.equal(sameHuman({ name: "Zoé Le Gall", company: "Acme", linkedin: "zoe-1" }, { name: "Zoé Le Gall", company: "Acme", linkedin: "zoe-2" }), false, "two profiles are two people until somebody says otherwise");
  });

  it("somebody arriving under another address with the same full name at the same company joins the row the book holds", async () => {
    const { write, count } = await book();
    const first = await write({ lead: { name: "Zoé Le Gall", company: "Firma", linkedinUrl: "https://www.linkedin.com/in/zoe-le-gall" }, done: met });
    const again = await write({ lead: { id: "c-1", name: "ZOE LE GALL", email: "zoe@firma.example" }, signal: { source: "campaigns", kind: "cold_email_replied", at: "2026-12-02T08:00:00Z" } });
    assert.equal(again.person, first.person);
    assert.equal(await count(), 1);
  });

  it("an account opened under a personal address by somebody the book holds at that company is their account", async () => {
    const { store, write, count } = await book();
    const lead = await write({ lead: { name: "Zoé Le Gall", email: "zoe@firma.example" }, done: met });
    const identity = { name: "Zoe Le Gall", email: "zlg@gmail.com", emailKind: "personal" as const, country: null, city: null, language: null, linkedinUrl: null, role: null, company: "Firma", companySite: null, persona: null };
    const money = { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false };
    const people: FeedPerson[] = ["s1", "s2"].map((id) => ({ id, identity: id === "s1" ? identity : { ...identity, name: "Zoe Le Gall", email: "other@gmail.com", company: "Elsewhere" }, flags: [], signedUpAt: "2026-11-20T09:00:00Z", everTrial: false, everPaid: false, paying: false, inTrial: false, usage: { lastActiveAt: null, metrics: {} }, money, signals: [] }));
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people }, NOW.toISOString());
    assert.equal(await store.findPerson("shop:s1"), lead.person);
    assert.notEqual(await store.findPerson("shop:s2"), lead.person, "the same name at another company is somebody else");
    assert.equal(await count(), 2);
  });

  it("the same name alone is asked once in what needs a hand: merged in one call, or said two people for good", async () => {
    const { write, repair, count } = await book();
    const a = await write({ lead: { name: "Paul Martin", company: "Firma" }, done: met });
    const b = await write({ lead: { name: "Paul Martin", email: "paul@other.example" } });
    const c = await write({ lead: { name: "Paul Martin", email: "pm@third.example" } });
    assert.equal(await count(), 3, "another company is another row");
    const asked = await repair();
    assert.deepEqual(asked.map((i: any) => [i.key, i.other]).sort(), [[a.person, b.person], [a.person, c.person]].sort(), "asked on the row we talk with, about each other row");

    assert.equal((await write({ person: a.person, merge: { from: b.person, because: "He said the other address is his too.", apart: true } })).apart, b.person);
    assert.deepEqual((await repair()).map((i: any) => i.other), [c.person], "said two people: never asked again");
    assert.equal((await write({ person: a.person, merge: { from: c.person, because: "Same man: he wrote from both addresses." } })).ok, true);
    assert.deepEqual(await repair(), []);
    assert.equal(await count(), 2);
  });

  it("two rows nobody talks with are not asked about", async () => {
    const { write, repair } = await book();
    await write({ lead: { name: "Paul Martin", email: "paul@one.example" } });
    await write({ lead: { name: "Paul Martin", email: "paul@two.example" } });
    assert.deepEqual(await repair(), []);
  });
});
