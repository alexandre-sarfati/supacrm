import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { linkedinPush, memberUrl } from "../src/connectors/linkedin.ts";
import { signedBy } from "../src/connectors/signed.ts";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { handle } from "../src/http/app.ts";
import { account, config, NOW } from "./connectors/book.ts";

// What a LinkedIn account's tool pushes, signed: a line on somebody the book holds, by member id then address; nobody let in.
process.env.SECRETS_KEY = "test";

const SECRET = `whsec_${Buffer.from("a-test-secret-of-24-bytes").toString("base64")}`;
const MEMBER = "urn:li:fsd_profile:ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG";
const sign = (id: string, ts: number, body: string, secret = SECRET) => `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${ts}.${body}`).digest("base64")}`;
type Event = { id: string; type: string; timestamp: string; data: Record<string, unknown> };
const event = (id: string, type: string, data: Record<string, unknown>): Event => ({ id, type, timestamp: NOW.toISOString(), data: { account: { id: "cred1" }, contact: { id: "c1", name: "Person a1", linkedinUrl: "https://www.linkedin.com/in/person-a1", profileUrn: MEMBER }, ...data } });

describe("a LinkedIn account's push", () => {
  it("checks the Standard Webhooks signature and reads the three events", () => {
    const body = JSON.stringify(event("e1", "reply.received", { repliedAt: "2026-12-02T10:00:00.000Z" }));
    const ts = Math.floor(NOW.getTime() / 1000);
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts), signature: `v1,bad ${sign("e1", ts, body)}` }, body, NOW), true, "any listed signature");
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts), signature: sign("e1", ts, `${body} `) }, body, NOW), false, "another body");
    assert.equal(signedBy(SECRET, { id: "e1", timestamp: String(ts - 600), signature: sign("e1", ts - 600, body) }, body, NOW), false, "too old");
    assert.equal(memberUrl(MEMBER), "https://www.linkedin.com/in/ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG");
    assert.deepEqual(linkedinPush(JSON.parse(body)), { id: "e1", refs: ["https://www.linkedin.com/in/ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG", "https://www.linkedin.com/in/person-a1"], name: "Person a1", linkedin: true, done: [{ channel: "linkedin", outcome: "replied", at: "2026-12-02T10:00:00.000Z", externalId: "linkedin:e1" }] });
    assert.equal(linkedinPush(event("e2", "message.sent", { sentAt: NOW.toISOString(), text: "Bonjour   Person,\nmerci" }))?.done?.[0]?.note, "Bonjour Person, merci");
    assert.deepEqual(linkedinPush(event("e3", "invitation.accepted", { acceptedAt: NOW.toISOString() }))?.signal, { kind: "invitation_accepted", at: NOW.toISOString(), externalId: "linkedin:e3" });
    assert.equal(linkedinPush({ id: "t", type: "webhook.test", timestamp: NOW.toISOString(), data: { message: "hi" } }), null);
  });

  it("writes on somebody the book holds, once; a stranger gets nothing; an unsigned push is refused", async () => {
    const d = await testDb();
    const slug = `t-${randomBytes(6).toString("hex")}`;
    const cfg = config({ sources: [{ type: "linkedin", name: "linkedin-marie", webhook: true, tokenEnv: "LINKEDIN_WEBHOOK_SECRET", owner: "ben" }] });
    const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
    const store = new Store(d, id);
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1", { identity: { ...account("a1").identity, linkedinUrl: "https://www.linkedin.com/in/person-a1" } })] }, NOW.toISOString());
    await setSecret(d, id, "LINKEDIN_WEBHOOK_SECRET", SECRET);
    const push = (e: Event, secret = SECRET) => {
      const body = JSON.stringify(e);
      const ts = Math.floor(Date.now() / 1000);
      return handle(new Request(`https://book.example.com/in/${slug}/linkedin-marie`, { method: "POST", headers: { "content-type": "application/json", "webhook-id": e.id, "webhook-timestamp": String(ts), "webhook-signature": sign(e.id, ts, body, secret) }, body }), d);
    };
    const reply = event("e1", "reply.received", { repliedAt: "2026-12-02T10:00:00.000Z" });
    assert.equal((await push(reply, `whsec_${Buffer.from("another").toString("base64")}`)).status, 401);
    const a1 = (await store.findPerson("a1@acme.fr"))!;
    assert.deepEqual(await (await push(reply)).json(), { ok: true, kept: true, id: "e1", person: a1 });
    await push(reply);
    assert.equal((await push(event("e2", "message.sent", { sentAt: NOW.toISOString(), text: "Merci !" }))).status, 200);
    const lines = (await store.touches()).filter((t) => t.channel === "linkedin");
    assert.deepEqual(lines.map((t) => [t.outcome, t.owner]).sort(), [["replied", "ben"], ["sent", "ben"]], "pushed twice: one line, the line of the member whose account it is");
    assert.equal(await store.findPerson("https://www.linkedin.com/in/ACoAAC1JcAcB2YXRz8kv5E5dTzUkBRJ5pszG"), a1, "the member id now finds them");
    const accepted = event("e3", "invitation.accepted", { acceptedAt: NOW.toISOString() });
    await push(accepted);
    assert.deepEqual((await store.signals("2000-01-01T00:00:00.000Z", a1)).map((s) => s.kind), ["invitation_accepted"]);
    const stranger = { ...event("e4", "reply.received", { repliedAt: NOW.toISOString() }), data: { contact: { name: "Nobody", linkedinUrl: null, profileUrn: "urn:li:fsd_profile:ACoAAAnAwBUBlpHxVCxxmBb27Pg" }, repliedAt: NOW.toISOString() } };
    assert.deepEqual(await (await push(stranger)).json(), { ok: true, kept: false, id: "e4", person: null });
    assert.equal(await store.findPerson("https://www.linkedin.com/in/ACoAAAnAwBUBlpHxVCxxmBb27Pg"), null, "nobody let in");
    assert.deepEqual(await (await push({ id: "t1", type: "webhook.test", timestamp: NOW.toISOString(), data: { message: "hi" } })).json(), { ok: true, kept: false });
  });
});
