import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ask } from "../src/book/ask.ts";
import { contactsOf, contactValue, readContacts } from "../src/book/contacts.ts";
import type { Seen } from "../src/book/contacts.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { personView } from "../src/view/person.ts";
import { testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";
import type { FeedPerson } from "@gtmsync/rules/feed";

const NOW = new Date("2026-12-03T10:00:00Z");
const cfg: Config = {
  actor: "alexandre",
  owners: [{ key: "alexandre", name: "Alexandre", emails: [] }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: {},
  sources: [],
  staleAfterMinutes: 60,
  ranks: true,
  autoAdd: false,
};

const account = (id: string, extra: Record<string, unknown> = {}): FeedPerson => ({
  id,
  key: `u:${id}`,
  identity: { name: `Person ${id}`, email: `${id}@acme.fr`, emailKind: "business", country: "FR", city: null, language: null, linkedinUrl: `https://www.linkedin.com/in/${id}-x/`, role: null, company: null, companySite: "https://www.acme.fr/", persona: null },
  flags: [],
  signedUpAt: "2026-11-20T09:00:00Z",
  everTrial: false,
  everPaid: false,
  paying: false,
  inTrial: false,
  usage: { lastActiveAt: null, metrics: {} },
  money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false },
  signals: [],
  extra,
});

describe("a contact point", () => {
  it("is read the one way the book keeps it", () => {
    assert.equal(contactValue("phone", "06 12 34 56 78", "FR"), "+33612345678", "a national number with the person's country");
    assert.equal(contactValue("phone", "06 12 34 56 78", null), null, "a national number without a country is not guessed");
    assert.equal(contactValue("phone", "0041 79 123 45 67"), "+41791234567");
    assert.equal(contactValue("phone", "+33 (0)6 12"), null);
    assert.equal(contactValue("whatsapp", "123456789012345@lid"), "123456789012345", "a WhatsApp internal id, its digits");
    assert.equal(contactValue("whatsapp", "+33612345678"), null, "a phone is no WhatsApp id");
    assert.equal(contactValue("email", " Anna@Acme.FR "), "anna@acme.fr");
    assert.equal(contactValue("email", "not an address"), null);
    assert.equal(contactValue("linkedin", "https://fr.linkedin.com/in/Anna-B/?x=1"), "anna-b");
    assert.equal(contactValue("site", "https://www.acme.fr/about"), "acme.fr");
    assert.equal(contactValue("site", "https://www.linkedin.com/company/acme"), null);
  });

  it("best: the strongest, the founder's word, the account's; a no takes it out; a suggestion is never best", () => {
    const seen = (value: string, over: Partial<Seen> = {}): Seen => ({ kind: "phone", value, source: "whatsapp", at: "2026-12-01T00:00:00.000Z", confidence: "likely", externalId: null, detail: null, founder: false, account: false, ...over });
    const c = contactsOf([
      seen("+33611111111"),
      seen("+33622222222", { confidence: "sure", source: "shop", account: true, at: "2025-01-01T00:00:00.000Z" }),
      seen("+33633333333", { confidence: "suggested", detail: "named like them" }),
      seen("+33644444444", { confidence: "sure", source: "calls" }),
      seen("+33644444444", { confidence: "wrong", source: "founder", founder: true, at: "2026-12-02T00:00:00.000Z" }),
    ]);
    assert.equal(c.best.phone?.value, "+33622222222");
    assert.deepEqual(c.points.map((p) => p.value), ["+33622222222", "+33611111111"]);
    assert.deepEqual(c.suggestions.map((p) => [p.value, p.seen[0]!.detail]), [["+33633333333", "named like them"]]);
    const yes = contactsOf([seen("+33633333333", { confidence: "suggested" }), seen("+33633333333", { confidence: "sure", source: "founder", founder: true, at: "2026-12-03T00:00:00.000Z" })]);
    assert.equal(yes.best.phone?.value, "+33633333333", "the founder's yes makes a suggestion his");
    assert.equal(yes.suggestions.length, 0);
  });
});

describe("contact points in the book", () => {
  it("each source writes what it saw; one reader shows the best of each kind and where it came from; nothing merges", async () => {
    const store = await testStore();
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a", { phone: "06 12 34 56 78", billing: { email: "billing@acme.fr", phone: "+33 1 40 00 00 00" } }), account("b")] }, NOW.toISOString());
    const write = (args: LogArgs) => log(store, cfg, args, "alexandre", NOW) as Promise<Record<string, any>>;

    const from = (source: string, kind: "phone" | "email" | "linkedin" | "site", value: string, confidence: "sure" | "likely" | "suggested" | "wrong", externalId?: string, detail?: string) =>
      ({ kind, value, source, seenAt: "2026-12-02T09:00:00Z", confidence, ...(externalId ? { externalId } : {}), ...(detail ? { detail } : {}) });
    const wrote = await write({ person: "u:a", contact: [from("whatsapp", "phone", "+33 6 99 88 77 66", "likely", "whatsapp:chat1"), from("gmail", "email", "anna.perso@gmail.com", "sure", "gmail:m1"), from("whatsapp", "phone", "+33 7 00 00 00 01", "suggested", "whatsapp:group1", "one of 3 in their group")] });
    assert.deepEqual(wrote.contact, { given: 3, new: 3 });
    assert.equal((await write({ person: "u:a", contact: [from("gmail", "email", "anna.perso@gmail.com", "sure", "gmail:m1")] })).contact.new, 0, "the same message read again is one row");
    const bad = await write({ person: "u:a", contact: [from("gmail", "phone", "call me", "sure")] });
    assert.equal(bad.error, "contact");

    const c = await readContacts(store, "u:a");
    assert.equal(c.best.phone?.value, "+33612345678", "the product account's number, national in France, first");
    assert.deepEqual(c.points.filter((p) => p.kind === "phone").map((p) => [p.value, p.whatsapp, p.seen.map((s) => s.source)]), [
      ["+33612345678", false, ["shop"]],
      ["+33140000000", false, ["billing"]],
      ["+33699887766", true, ["whatsapp"]],
    ]);
    assert.deepEqual(c.points.filter((p) => p.kind === "email").map((p) => p.value), ["a@acme.fr", "billing@acme.fr", "anna.perso@gmail.com"]);
    assert.equal(c.best.linkedin?.value, "a-x");
    assert.equal(c.best.site?.value, "acme.fr");
    assert.deepEqual(c.suggestions.map((p) => p.value), ["+33700000001"]);

    // A number another person holds is said, never merged.
    await write({ person: "u:b", contact: [from("calls", "phone", "+33699887766", "sure", "call:1")] });
    assert.notEqual(await store.findPerson("u:a"), await store.findPerson("u:b"));
    assert.deepEqual((await readContacts(store, "u:a")).points.find((p) => p.value === "+33699887766")?.heldBy, ["u:b"]);
    assert.equal(await store.findPerson("+33 6 99 88 77 66"), null, "two people hold it: nobody is picked");
    assert.equal(await store.findPerson("anna.perso@gmail.com"), "u:a", "a second address finds them");
    assert.equal(await store.findPerson("+33 6 12 34 56 78"), "u:a");

    // The founder's yes and no.
    await write({ person: "u:a", contact: [from("founder", "phone", "+33700000001", "sure")], by: "human" });
    await write({ person: "u:a", contact: [from("founder", "email", "billing@acme.fr", "wrong")], by: "human" });
    const after = await readContacts(store, "u:a");
    assert.equal(after.suggestions.length, 0);
    assert.ok(after.points.some((p) => p.value === "+33700000001" && p.confidence === "sure"));
    assert.ok(!after.points.some((p) => p.value === "billing@acme.fr"));

    const one = (await ask(store, cfg, { person: "u:a" }, "alexandre", NOW)) as Record<string, any>;
    assert.equal(one.identity.phone, "+33700000001", "the founder's word first");
    assert.ok(one.contact.some((l: string) => l.startsWith("phone +33699887766 (on WhatsApp): whatsapp 2026-12-02 likely; also held by u:b")));

    // A point the founder says is not theirs is no longer held by them: not for another person, not as their address.
    await write({ person: "u:b", contact: [from("founder", "phone", "+33699887766", "wrong")], by: "human" });
    assert.deepEqual((await readContacts(store, "u:a")).points.find((p) => p.value === "+33699887766")?.heldBy ?? [], []);
    assert.equal(await store.findPerson("+33 6 99 88 77 66"), "u:a");
    await write({ person: "u:a", contact: [from("founder", "email", "a@acme.fr", "wrong")], by: "human" });
    assert.equal(await store.findPerson("a@acme.fr"), null, "their record's address, said not theirs, finds nobody");

    const view = (await personView(store, cfg, "u:a", NOW))!;
    assert.equal(view.header.phone, "+33700000001");
    assert.deepEqual(view.contact.points.filter((p) => p.best).map((p) => p.kind).sort(), ["email", "linkedin", "phone", "site"]);
  });
});
