import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { doorKey, doorsSecret, logSource, settleStrangers, vendorSecretName } from "../src/book/any.ts";
import { handle } from "../src/http/app.ts";
import { became } from "./became.ts";
import { config, NOW } from "./connectors/book.ts";

// Chatwoot's webhook at its ready door, on payloads a Chatwoot 4.21.0 sent (the people invented, the tokens cut):
// whoever wrote, the line is the conversation's contact's; a team note, a bot and a status change write nothing.
process.env.SECRETS_KEY = "test";

type Name = "contactWrites" | "agentReplies" | "privateNote" | "botMessage" | "resolved" | "phoneOnly" | "emailBox" | "emailGiven" | "widgetWrites" | "contactCreated";
const SENT = JSON.parse(readFileSync(new URL("./fixtures/chatwoot.json", import.meta.url), "utf8")) as Record<Name, Record<string, unknown>>;
const SECRET = "an-invented-webhook-secret";

async function chatwootBook() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const cfg = config();
  const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
  const store = new Store(d, id);
  const know = async (name: string, keys: { email?: string; phone?: string }) => {
    const sourceId = keys.email ?? keys.phone!;
    await store.saveLead({ source: "founder", sourceId, name, ...keys }, NOW.toISOString());
    return (await store.findPerson(sourceId))!;
  };
  const priya = await know("Priya Nair", { email: "priya@northwind.example" });
  const marc = await know("Marc Duval", { phone: "+33639980001" });
  // The agent is in the book too: her answer is still a line of the person she answered.
  const nadia = await know("Nadia Roux", { email: "nadia@lumen.example" });
  const ines = await know("Inès Moreau", { email: "ines.moreau@cedar.example" });
  await logSource(store, cfg, { channel: "chatwoot" }, undefined, "alexandre", NOW);
  const key = doorKey((await doorsSecret(d, id, true))!, "chatwoot");
  /** As Chatwoot signs (`lib/webhooks/trigger.rb`): HMAC-SHA256 of `timestamp.body`, keyed with the webhook's secret. */
  const post = async (name: Name, sign?: { secret?: string; ts?: number }) => {
    const body = JSON.stringify(SENT[name]);
    const ts = sign?.ts ?? Math.floor(Date.now() / 1000);
    const headers = { "content-type": "application/json", ...(sign ? { "x-chatwoot-timestamp": String(ts), "x-chatwoot-signature": `sha256=${createHmac("sha256", sign.secret ?? SECRET).update(`${ts}.${body}`).digest("hex")}` } : {}) };
    return became(store, "chatwoot", await handle(new Request(`https://book.example.com/in/${slug}/any/chatwoot?key=${key}`, { method: "POST", headers, body }), d));
  };
  const status = async (name: Name) => ((await (await post(name)).json()) as { events: { status: string; duplicate?: true }[] }).events[0]!;
  const lines = async (person: string) => (await store.touches(person)).filter((t) => t.outcome !== "planned").map((t) => [t.channel, t.outcome, t.note]);
  return { d, id, store, cfg, priya, marc, nadia, ines, post, status, lines };
}

describe("Chatwoot's webhook", () => {
  it("writes their message and the agent's answer on the contact, each once", async () => {
    const { store, priya, nadia, marc, status, lines } = await chatwootBook();
    await status("contactWrites");
    assert.equal((await status("contactWrites")).duplicate, true);
    await status("agentReplies");
    // Newest first.
    assert.deepEqual(await lines(priya), [
      ["chat", "sent", 'We answered in Chatwoot: "Yes it can. I will send you the steps this afternoon."'],
      ["chat", "replied", 'Wrote in Chatwoot: "Hello, can your tool import our 400 contacts from a spreadsheet?"'],
    ]);
    assert.deepEqual(await lines(nadia), []);
    await status("phoneOnly");
    assert.equal((await lines(marc)).length, 1);
    assert.equal(await store.findPerson("chatwoot:1"), priya);
  });

  it("writes nothing for a team note, a bot, a status change or a new contact, and keeps no note's payload", async () => {
    const { store, priya, status, lines } = await chatwootBook();
    for (const name of ["privateNote", "botMessage", "resolved", "contactCreated", "emailBox"] as const) await status(name);
    assert.deepEqual(await lines(priya), []);
    const kept = (await store.inbox("chatwoot", 10)).map((r) => r.payload ?? "").join();
    assert.ok(!kept.includes("PRIVATENOTE"));
  });

  it("holds a website visitor's message until they give their email, then lands it", async () => {
    const { store, cfg, ines, status, lines } = await chatwootBook();
    assert.equal((await status("widgetWrites")).status, "stranger");
    assert.equal((await status("emailGiven")).status, "landed");
    await settleStrangers(store, cfg, NOW);
    assert.deepEqual((await lines(ines)).map((l) => l[2]).sort(), ["Gave their email in Chatwoot", 'Wrote in Chatwoot: "Does it work with Gmail?"']);
  });

  it("takes only what Chatwoot signed once its secret is saved", async () => {
    const { d, id, post } = await chatwootBook();
    await setSecret(d, id, vendorSecretName("chatwoot"), SECRET);
    assert.equal((await post("contactWrites")).status, 401, "the key without a signature");
    assert.equal((await post("contactWrites", { secret: "another-secret-entirely" })).status, 401);
    assert.equal((await post("contactWrites", { ts: Math.floor(Date.now() / 1000) - 3600 })).status, 401, "signed an hour ago");
    assert.equal((await post("contactWrites", {})).status, 200);
  });
});
