import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { signedBy } from "../src/connectors/signed.ts";
import { memberUrl } from "../src/connectors/types.ts";
import { takePush } from "../src/book/push.ts";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { handle } from "../src/http/app.ts";
import { account, config, NOW } from "./connectors/book.ts";

// What BeReach pushes to a `linkedin` source, signed: read as the `bereach` door reads it, a line on somebody the book holds, by address then member id.
process.env.SECRETS_KEY = "test";

const SECRET = `whsec_${Buffer.from("a-test-secret-of-24-bytes").toString("base64")}`;
const MEMBER = "urn:li:fsd_profile:ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG";
const sign = (id: string, ts: number, body: string, secret = SECRET) => `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${ts}.${body}`).digest("base64")}`;
type Event = { id: string; type: string; timestamp: string; data: Record<string, unknown> };
const event = (id: string, type: string, data: Record<string, unknown>): Event => ({ id, type, timestamp: NOW.toISOString(), data: { account: { id: "cred1" }, contact: { id: "c1", name: "Person a1", linkedinUrl: "https://www.linkedin.com/in/person-a1", profileUrn: MEMBER }, ...data } });

async function linkedinSource() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const cfg = config({ sources: [{ type: "linkedin", name: "linkedin-marie", webhook: true, tokenEnv: "LINKEDIN_WEBHOOK_SECRET", owner: "ben" }] });
  const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
  const store = new Store(d, id);
  await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1", { identity: { ...account("a1").identity, linkedinUrl: "https://www.linkedin.com/in/person-a1" } })] }, NOW.toISOString());
  await setSecret(d, id, "LINKEDIN_WEBHOOK_SECRET", SECRET);
  const push = (e: Event, secret = SECRET) => {
    const body = JSON.stringify(e);
    const eid = e.id;
    const ts = Math.floor(Date.now() / 1000);
    return handle(new Request(`https://book.example.com/in/${slug}/linkedin-marie`, { method: "POST", headers: { "content-type": "application/json", "webhook-id": eid, "webhook-timestamp": String(ts), "webhook-signature": sign(eid, ts, body, secret) }, body }), d);
  };
  return { cfg, store, push, a1: (await store.findPerson("a1@acme.fr"))! };
}

describe("a LinkedIn account's push", () => {
  it("checks the Standard Webhooks signature; a member id is a profile address", () => {
    const body = JSON.stringify(event("e1", "reply.received", { repliedAt: "2026-12-02T10:00:00.000Z" }));
    const ts = Math.floor(NOW.getTime() / 1000);
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts), signature: `v1,bad ${sign("e1", ts, body)}` }, body, NOW), true, "any listed signature");
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts), signature: sign("e1", ts, `${body} `) }, body, NOW), false, "another body");
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts - 600), signature: sign("e1", ts - 600, body) }, body, NOW), false, "too old");
    assert.equal(memberUrl(MEMBER), "https://www.linkedin.com/in/ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG");
  });

  it("writes on somebody the book holds, once, as the source's owner; a stranger waits; an unsigned push is refused", async () => {
    const { store, push, a1 } = await linkedinSource();
    const reply = event("e1", "reply.received", { repliedAt: "2026-12-02T10:00:00.000Z" });
    assert.equal((await push(reply, `whsec_${Buffer.from("another").toString("base64")}`)).status, 401);
    assert.deepEqual(await (await push(reply)).json(), { ok: true, events: [{ externalId: "e1", status: "landed", person: a1 }] });
    assert.deepEqual(await (await push(reply)).json(), { ok: true, events: [{ externalId: "e1", status: "skipped", person: null, duplicate: true }] });
    assert.equal((await push(event("e2", "message.sent", { sentAt: NOW.toISOString(), text: "Merci !" }))).status, 200);
    const lines = (await store.touches()).filter((t) => t.channel === "linkedin");
    assert.deepEqual(lines.map((t) => [t.outcome, t.owner, t.external_id]).sort(), [["replied", "ben", "linkedin:e1"], ["sent", "ben", "linkedin:e2"]], "pushed twice: one line, the line of the member whose account it is, by the id it always had");
    assert.equal(await store.findPerson("https://www.linkedin.com/in/ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG"), a1, "the member id now finds them");
    await push(event("e3", "invitation.accepted", { acceptedAt: NOW.toISOString() }));
    assert.deepEqual((await store.signals("2000-01-01T00:00:00.000Z", a1)).map((s) => [s.kind, s.source, s.external_id]), [["invitation_accepted", "linkedin-marie", "linkedin:e3"]]);
    const stranger = { ...event("e4", "reply.received", { repliedAt: NOW.toISOString() }), data: { contact: { name: "Nobody", linkedinUrl: null, profileUrn: "urn:li:fsd_profile:ACoAAAnAwBUBlpHxVCxxmBb27Pg" }, repliedAt: NOW.toISOString() } };
    assert.deepEqual(await (await push(stranger)).json(), { ok: true, events: [{ externalId: "e4", status: "stranger", person: null, why: "not in the book" }] });
    assert.equal(await store.findPerson("https://www.linkedin.com/in/ACoAAAnAwBUBlpHxVCxxmBb27Pg"), null, "nobody let in");
    assert.deepEqual(await (await push({ id: "t1", type: "webhook.test", timestamp: NOW.toISOString(), data: { message: "hi" } })).json(), { ok: true, events: [{ externalId: "t1", status: "skipped", person: null, why: "the mapping leaves `webhook.test` out" }] });
  });

  it("an event written before the door read it is not written again when it comes back", async () => {
    const { cfg, store, push, a1 } = await linkedinSource();
    // What the source's own reader wrote for e9 (a reply) and e10 (an acceptance): the ids and the source it used.
    await takePush(store, cfg, "linkedin-marie", { id: "e9", refs: [a1], name: "Person a1", done: [{ channel: "linkedin", outcome: "replied", at: "2026-12-01T09:00:00.000Z", externalId: "linkedin:e9" }] }, NOW, "ben");
    await takePush(store, cfg, "linkedin-marie", { id: "e10", refs: [a1], name: "Person a1", signal: { kind: "invitation_accepted", at: "2026-11-30T09:00:00.000Z", externalId: "linkedin:e10" } }, NOW, "ben");
    const before = { lines: (await store.touches()).length, signals: (await store.signals("2000-01-01T00:00:00.000Z", a1)).length };
    await push(event("e9", "reply.received", { repliedAt: "2026-12-01T09:00:00.000Z" }));
    await push(event("e10", "invitation.accepted", { acceptedAt: "2026-11-30T09:00:00.000Z" }));
    assert.deepEqual({ lines: (await store.touches()).length, signals: (await store.signals("2000-01-01T00:00:00.000Z", a1)).length }, before);
  });
});
