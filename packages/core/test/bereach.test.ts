import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { doorKey, doorsSecret, logSource, vendorSecretName } from "../src/book/any.ts";
import { handle } from "../src/http/app.ts";
import { became } from "./became.ts";
import { config, NOW } from "./connectors/book.ts";

// BeReach's webhook at its ready door: signed the Standard Webhooks way with the workspace's own `whsec_` secret, each
// of its three events one line on the person the book holds by LinkedIn address or member id, each event id once.
process.env.SECRETS_KEY = "test";

const SECRET = `whsec_${Buffer.from("an-invented-secret-24byte").toString("base64")}`;
/** As BeReach signs (`sign.ts`): HMAC-SHA256 of `id.timestamp.body`, keyed with the base64 after `whsec_`. */
const sign = (id: string, ts: number, body: string, secret = SECRET) => `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${ts}.${body}`).digest("base64")}`;

const MAYA = { name: "Maya Okafor", email: "maya.okafor@northwind-labs.example", linkedinUrl: "https://www.linkedin.com/in/maya-okafor-northwind" };
const MAYA_MEMBER = "urn:li:fsd_profile:ACoAAExample0000000000001";
const OMAR_MEMBER = "urn:li:fsd_profile:ACoAAExample0000000000002";
type Event = { id: string; type: string; timestamp: string; data: Record<string, unknown> };
const contact = (over: Record<string, unknown> = {}) => ({ id: "ctc_1", name: MAYA.name, linkedinUrl: MAYA.linkedinUrl, profileUrn: MAYA_MEMBER, ...over });
const event = (id: string, type: string, data: Record<string, unknown>, who = contact()): Event => ({ id, type, timestamp: "2026-12-07T10:20:00.000Z", data: { account: { id: "acc_1" }, contact: who, campaignId: "lst_1", ...data } });

async function bereachBook() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const cfg = config();
  const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
  const store = new Store(d, id);
  await store.saveLead({ source: "founder", sourceId: MAYA.email, ...MAYA }, NOW.toISOString());
  const maya = (await store.findPerson(MAYA.email))!;
  await logSource(store, cfg, { channel: "bereach" }, undefined, "alexandre", NOW);
  const key = doorKey((await doorsSecret(d, id, true))!, "bereach");
  const post = async (e: unknown, h: { secret?: string; ts?: number; id?: string; key?: string | null; signature?: string | null } = {}) => {
    const body = JSON.stringify(e);
    const ts = h.ts ?? Math.floor(Date.now() / 1000);
    const evId = h.id ?? (e as Event).id;
    const signature = h.signature === undefined ? sign(evId, ts, body, h.secret) : h.signature;
    const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "BeReach-Webhooks/1.0", "webhook-id": evId, "webhook-timestamp": String(ts), ...(signature ? { "webhook-signature": signature } : {}) };
    const k = h.key === undefined ? null : h.key;
    return became(store, "bereach", await handle(new Request(`https://book.example.com/in/${slug}/any/bereach${k ? `?key=${k}` : ""}`, { method: "POST", headers, body }), d));
  };
  const result = async (r: Response) => ((await r.json()) as { events: { status: string; person: string | null; duplicate?: true }[] }).events[0]!;
  return { d, id, store, cfg, maya, key, post, result };
}

describe("BeReach's webhook", () => {
  it("is refused unsigned, wrongly signed or stale once its secret is saved; the door's key alone no longer opens it", async () => {
    const { d, id, post, key } = await bereachBook();
    const reply = event("evt_a1", "reply.received", { repliedAt: "2026-12-07T10:20:00.000Z" });
    assert.equal((await post(reply)).status, 401, "before the secret is saved, BeReach's signature alone is no key");
    assert.equal((await post(reply, { key })).status, 200, "until then the door's key opens it, as any door");
    await setSecret(d, id, vendorSecretName("bereach"), SECRET);
    assert.equal((await post({ ...reply, id: "evt_a2" }, { key, signature: null })).status, 401, "the key without BeReach's signature");
    assert.equal((await post({ ...reply, id: "evt_a3" }, { secret: `whsec_${Buffer.from("another-invented-secret!").toString("base64")}` })).status, 401, "another secret");
    const old = Math.floor(Date.now() / 1000) - 600;
    assert.equal((await post({ ...reply, id: "evt_a4" }, { ts: old })).status, 401, "signed ten minutes ago");
    assert.equal((await post({ ...reply, id: "evt_a5" }, { key: "ck_wrong" })).status, 401, "a wrong key beside a good signature");
    assert.equal((await post({ ...reply, id: "evt_a6" })).status, 200, "signed by BeReach, no key needed");
  });

  it("lands each event as its line on the person held by LinkedIn address or member id, each event id once", async () => {
    const { d, id, store, maya, post, result } = await bereachBook();
    await setSecret(d, id, vendorSecretName("bereach"), SECRET);
    const accepted = event("evt_b1", "invitation.accepted", { acceptedAt: "2026-12-07T10:16:00.000Z", invitationSentAt: "2026-12-05T09:00:00.000Z" });
    const reply = event("evt_b2", "reply.received", { repliedAt: "2026-12-07T10:18:00.000Z", messageSentAt: "2026-12-06T16:40:00.000Z", conversationUrn: "urn:li:msg_conversation:example-1" });
    const sent = event("evt_b3", "message.sent", { sentAt: "2026-12-07T10:19:00.000Z", scheduledMessageId: "msg_1", messageType: "first", text: "Thanks for connecting, Maya.", conversationUrn: "urn:li:msg_conversation:example-1" });
    for (const e of [accepted, reply, sent]) assert.deepEqual(await result(await post(e)), { status: "landed", person: maya, externalId: e.id });
    assert.equal((await result(await post(reply))).duplicate, true, "BeReach's retry of the same webhook-id: written once");
    const lines = (await store.touches(maya)).filter((t) => t.channel === "linkedin").sort((a, b) => a.at.localeCompare(b.at));
    assert.deepEqual(lines.map((t) => [t.outcome, t.at, t.external_id]), [
      ["replied", "2026-12-07T10:16:00.000Z", "bereach:evt_b1"],
      ["replied", "2026-12-07T10:18:00.000Z", "bereach:evt_b2"],
      ["sent", "2026-12-07T10:19:00.000Z", "bereach:evt_b3"],
    ]);
    assert.match(lines[0]!.note ?? "", /^Accepted your invitation on LinkedIn/);
    assert.match(lines[1]!.note ?? "", /^Replied on LinkedIn/);
    assert.match(lines[2]!.note ?? "", /^You messaged them on LinkedIn: "Thanks for connecting, Maya\."/);
    assert.deepEqual((await store.signals("2000-01-01T00:00:00.000Z", maya)).map((s) => s.kind), ["invitation_accepted"]);
    // She changed her address: the member id still finds her.
    const moved = event("evt_b4", "reply.received", { repliedAt: "2026-12-07T10:21:00.000Z" }, contact({ linkedinUrl: "https://www.linkedin.com/in/maya-okafor-new" }));
    assert.deepEqual(await result(await post(moved)), { status: "landed", person: maya, externalId: "evt_b4" });
    assert.equal((await result(await post(event("evt_t", "webhook.test", {}, contact({ name: null, linkedinUrl: null, profileUrn: null }))))).status, "skipped", "the test event writes nothing");
  });

  it("someone the book does not hold waits to be confirmed, never made; a name alone places nothing", async () => {
    const { d, id, store, maya, post, result } = await bereachBook();
    await setSecret(d, id, vendorSecretName("bereach"), SECRET);
    const omar = event("evt_c1", "invitation.accepted", { acceptedAt: "2026-12-07T10:16:00.000Z" }, contact({ name: "Omar Haddad", linkedinUrl: "https://www.linkedin.com/in/omar-haddad-fernhill", profileUrn: OMAR_MEMBER }));
    assert.deepEqual(await result(await post(omar)), { status: "stranger", person: null, why: "not in the book", externalId: "evt_c1" });
    assert.equal(await store.findPerson("https://www.linkedin.com/in/omar-haddad-fernhill"), null, "nobody is made by a webhook");
    const sameName = event("evt_c2", "reply.received", { repliedAt: "2026-12-07T10:17:00.000Z" }, contact({ linkedinUrl: "https://www.linkedin.com/in/another-maya", profileUrn: OMAR_MEMBER }));
    assert.equal((await result(await post(sameName))).status, "stranger", "Maya's name on somebody else's address");
    assert.equal((await store.touches(maya)).filter((t) => t.channel === "linkedin").length, 0);
  });
});
