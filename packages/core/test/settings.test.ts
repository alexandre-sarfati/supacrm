import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { asset, createKey, createWorkspace, issueOAuthTokens, membersOfEmail, putAsset, refreshOAuthTokens, registerOAuthClient, Store, verifyAccessToken, verifyKey, workspace } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Caller, Db } from "@gtmsync/db";
import { handle } from "../src/http/app.ts";
import { ask } from "../src/book/ask.ts";
import { doorKey, doorsSecret } from "../src/book/any.ts";
import { log } from "../src/book/log.ts";
import { bookQuery, bookView } from "../src/view/book.ts";
import { configOf } from "../src/config.ts";
import { sessionCookie } from "../src/http/session.ts";
import { readOnlySession, settingsAct, settingsScreen } from "../src/http/settings.ts";

// The Settings page's server side: who may change what (the owner runs the team and the workspace, a member their own
// keys, a read key nothing), and a key made there opens the tools until it is revoked there.
process.env.SECRETS_KEY = "test";

async function team() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const id = await createWorkspace(d, {
    slug,
    name: slug,
    config: { actor: "alex", timezone: "Europe/Paris", dailyCap: { ben: 3 } },
    members: [
      { key: "ben", name: "Ben", emails: [`ben-${slug}@acme.example`], avatar: null },
      { key: "alex", name: "Alex", emails: [`alex-${slug}@acme.example`], avatar: null },
    ],
  });
  const jar = (who: Caller) => sessionCookie(who).split(";")[0]!;
  return { d, id, slug, owner: jar({ workspace: id, member: "alex" }), member: jar({ workspace: id, member: "ben" }), reader: jar({ workspace: id, member: null }) };
}

const mcpCall = (key: string, d: Db) =>
  handle(new Request("https://book.example.com/mcp", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }), d);

describe("Settings", () => {
  it("makes the workspace's actor its owner, and says who looks", async () => {
    const t = await team();
    assert.deepEqual((await workspace(t.d, t.id))!.members.map((m) => [m.key, m.role]), [["ben", "member"], ["alex", "owner"]]);
    const s = await settingsScreen(t.member, t.d);
    assert.ok("settings" in s);
    assert.deepEqual(s.settings.me, { key: "ben", name: "Ben", owner: false });
    assert.equal(s.settings.members.find((m) => m.key === "ben")!.cap, 3);
    assert.deepEqual(await settingsScreen(null, t.d), { redirect: "/login?next=%2Fsettings" });
    assert.deepEqual([readOnlySession(t.reader), readOnlySession(t.member), readOnlySession(null)], [true, false, false]);
  });

  it("offers, after a removal, to change what they may have copied: read keys and channel addresses, only on the owner's word", async () => {
    const t = await team();
    const store = new Store(t.d, t.id);
    await log(store.as("alex"), configOf((await workspace(t.d, t.id))!), { source: { channel: "crisp", preset: "crisp" } }, "alex", new Date());
    const read = await createKey(t.d, t.id, null, "admin");
    const secret = (await doorsSecret(t.d, t.id, false))!;
    const post = (key: string) => handle(new Request(`https://book.example.com/in/${t.slug}/any/crisp?key=${key}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }), t.d);
    const reader = sessionCookie((await verifyKey(t.d, read))!).split(";")[0]!;
    const shared = async (jar: string) => ((await settingsScreen(jar, t.d)) as { settings: { shared: unknown } }).settings.shared;
    assert.equal(await shared(t.owner), null);

    await settingsAct(t.owner, { do: "removeMember", member: "ben" }, t.d);
    assert.deepEqual(await shared(t.owner), { after: "Ben", readKeys: ["admin"], channels: ["crisp"] });
    assert.ok(await verifyKey(t.d, read), "nothing changes by itself");
    assert.equal((await post(doorKey(secret, "crisp"))).status, 200);
    assert.equal(await shared(t.reader), null, "the owner's alone");
    assert.equal((await settingsAct(t.reader, { do: "changeShared" }, t.d)).ok, false);

    const res = await settingsAct(t.owner, { do: "changeShared" }, t.d);
    assert.ok(res.ok && res.changed);
    assert.equal(await verifyKey(t.d, read), null);
    assert.deepEqual(res.changed.keys.map((k) => k.label), ["admin"]);
    assert.equal((await verifyKey(t.d, res.changed.keys[0]!.key))?.member, null);
    assert.equal((await post(doorKey(secret, "crisp"))).status, 401);
    const [address] = res.changed.addresses;
    assert.equal((await post(new URL(address!.path, "https://x.example").searchParams.get("key")!)).status, 200);
    assert.equal(address!.vendor, "Crisp");
    assert.ok("redirect" in (await settingsScreen(reader, t.d)), "a browser already open with the old read key is out");
    assert.equal(await shared(t.owner), null);
    assert.equal((await settingsAct(t.owner, { do: "changeShared" }, t.d)).ok, false, "a second click ends nothing just pasted");
  });

  it("lets only the owner change the team and the workspace", async () => {
    const t = await team();
    const refused = { ok: false, message: "Only the owner can change this." };
    assert.deepEqual(await settingsAct(t.member, { do: "setCap", member: "ben", cap: 9 }, t.d), refused);
    assert.deepEqual(await settingsAct(t.member, { do: "invite", name: "Eve", email: "eve@acme.example" }, t.d), refused);
    assert.deepEqual(await settingsAct(t.member, { do: "workspace", name: "Mine", timezone: "UTC" }, t.d), refused);
    assert.equal((await settingsAct(t.reader, { do: "setCap", member: "ben", cap: 9 }, t.d)).ok, false);
    assert.equal((await settingsAct(null, { do: "setCap", member: "ben", cap: 9 }, t.d)).ok, false);
    assert.deepEqual((await workspace(t.d, t.id))!.config.dailyCap, { ben: 3 });

    assert.deepEqual(await settingsAct(t.owner, { do: "setCap", member: "alex", cap: 5 }, t.d), { ok: true });
    assert.deepEqual(await settingsAct(t.owner, { do: "setCap", member: "ben", cap: null }, t.d), { ok: true });
    assert.equal((await settingsAct(t.owner, { do: "setCap", member: "ben", cap: 0 }, t.d)).ok, false);
    assert.equal((await settingsAct(t.owner, { do: "setCap", member: "nobody", cap: 2 }, t.d)).ok, false);
    assert.equal((await settingsAct(t.owner, { do: "workspace", name: "Acme", timezone: "Mars/Olympus" }, t.d)).ok, false);
    assert.deepEqual(await settingsAct(t.owner, { do: "workspace", name: "Acme", timezone: "America/New_York" }, t.d), { ok: true });
    const w = (await workspace(t.d, t.id))!;
    assert.equal(w.name, "Acme");
    assert.deepEqual(w.config, { actor: "alex", timezone: "America/New_York", dailyCap: { alex: 5 } });
  });

  it("invites by email: the address signs in as a new member, and nothing is sent", async () => {
    const t = await team();
    const email = `eve-${t.slug}@acme.example`;
    assert.deepEqual(await settingsAct(t.owner, { do: "invite", name: "Eve", email: email.toUpperCase() }, t.d), { ok: true });
    assert.equal((await settingsAct(t.owner, { do: "invite", name: "Eve again", email }, t.d)).ok, false);
    assert.deepEqual(await membersOfEmail(t.d, email), [{ workspace: t.id, member: `eve-${t.slug}` }]);
    const eve = (await workspace(t.d, t.id))!.members.at(-1)!;
    assert.equal(eve.role, "member");

    assert.deepEqual(await settingsAct(t.owner, { do: "addEmail", member: eve.key, email: `eve2-${t.slug}@acme.example` }, t.d), { ok: true });
    assert.deepEqual(await settingsAct(t.owner, { do: "removeEmail", member: eve.key, email }, t.d), { ok: true });
    assert.deepEqual(await membersOfEmail(t.d, email), []);
    assert.equal((await settingsAct(t.owner, { do: "removeEmail", member: eve.key, email: `eve2-${t.slug}@acme.example` }, t.d)).ok, false, "the last email stays");
  });

  it("creates a key shown once that opens the tools, lists it, and revokes it", async () => {
    const t = await team();
    const made = await settingsAct(t.member, { do: "createKey", label: "Claude Code" }, t.d);
    assert.ok(made.ok && made.key?.startsWith("bk_"));
    assert.equal((await verifyKey(t.d, made.key!))?.member, "ben");
    assert.equal((await mcpCall(made.key!, t.d)).status, 200);

    const s = await settingsScreen(t.member, t.d);
    assert.ok("settings" in s);
    const [row] = s.settings.keys;
    assert.equal(s.settings.keys.length, 1);
    assert.equal(row!.label, "Claude Code");
    assert.equal(row!.hint, made.key!.slice(-4));
    assert.ok(row!.usedAt, "its use is dated");
    assert.ok(!JSON.stringify(s).includes(made.key!), "the key itself is never shown again");
    assert.ok(s.settings.members.find((m) => m.key === "ben")!.mcpAt, "the member's assistant was seen on /mcp");

    // Another member's key is not one of yours, even for the owner.
    const owners = await settingsScreen(t.owner, t.d);
    assert.ok("settings" in owners && owners.settings.keys.length === 0);
    assert.equal((await settingsAct(t.owner, { do: "revokeKey", id: row!.id }, t.d)).ok, false);
    assert.ok(await verifyKey(t.d, made.key!));

    assert.deepEqual(await settingsAct(t.member, { do: "revokeKey", id: row!.id }, t.d), { ok: true });
    assert.equal(await verifyKey(t.d, made.key!), null);
    assert.equal((await mcpCall(made.key!, t.d)).status, 401);
    const after = await settingsScreen(t.member, t.d);
    assert.ok("settings" in after && after.settings.keys.length === 0);
    assert.equal((await settingsAct(t.member, { do: "createKey", label: "x" }, t.d)).ok, false);
  });

  it("refuses keys to a read key's session and to a member who left", async () => {
    const t = await team();
    assert.equal((await settingsAct(t.reader, { do: "createKey", label: "Mine" }, t.d)).ok, false);
    const read = await createKey(t.d, t.id, null, "read");
    assert.equal((await verifyKey(t.d, read))!.member, null);
    const gone = sessionCookie({ workspace: t.id, member: "ghost" }).split(";")[0]!;
    assert.deepEqual(await settingsAct(gone, { do: "createKey", label: "Mine" }, t.d), { ok: false, message: "Your session ended. Sign in again." });
  });

  it("renames you, changes the short name and keeps the old one answering", async () => {
    const t = await team();
    assert.deepEqual(await settingsAct(t.member, { do: "renameSelf", name: "Benjamin" }, t.d), { ok: true });
    assert.equal((await workspace(t.d, t.id))!.members.find((m) => m.key === "ben")!.name, "Benjamin");
    assert.equal((await settingsAct(t.member, { do: "renameSelf", name: " " }, t.d)).ok, false);

    assert.deepEqual(await settingsAct(t.member, { do: "slug", slug: `${t.slug}-x` }, t.d), { ok: false, message: "Only the owner can change this." });
    assert.equal((await settingsAct(t.owner, { do: "slug", slug: "Not A Slug" }, t.d)).ok, false);
    assert.equal((await settingsAct(t.owner, { do: "slug", slug: "settings" }, t.d)).ok, false, "a reserved word");
    const other = await team();
    assert.equal((await settingsAct(t.owner, { do: "slug", slug: other.slug }, t.d)).ok, false, "another workspace's");
    await putAsset(t.d, t.id, "people/a.webp", "image/webp", Buffer.from("x"));
    const next = `${t.slug}-new`;
    assert.deepEqual(await settingsAct(t.owner, { do: "slug", slug: next }, t.d), { ok: true });
    assert.equal((await workspace(t.d, next))!.id, t.id);
    assert.equal((await workspace(t.d, t.slug))!.id, t.id, "the old short name still answers");
    assert.ok(await asset(t.d, t.slug, "people/a.webp"), "a file's old address too");
    assert.equal((await settingsAct(other.owner, { do: "slug", slug: t.slug }, t.d)).ok, false, "an old short name stays this workspace's");
    assert.deepEqual(await settingsAct(t.owner, { do: "slug", slug: t.slug }, t.d), { ok: true }, "going back to it");
    assert.equal((await workspace(t.d, t.slug))!.slug, t.slug);
    assert.equal((await workspace(t.d, next))!.id, t.id);
  });

  it("switches adding new people, the owner only", async () => {
    const t = await team();
    assert.equal((await workspace(t.d, t.id))!.config.autoAdd, undefined, "off for a workspace that never set it");
    assert.equal((await settingsAct(t.member, { do: "autoAdd", on: true }, t.d)).ok, false);
    assert.deepEqual(await settingsAct(t.owner, { do: "autoAdd", on: true }, t.d), { ok: true });
    assert.equal((await workspace(t.d, t.id))!.config.autoAdd, true);
  });

  it("deletes the workspace for its owner only, its short name typed, every row and key gone", async () => {
    const t = await team();
    const key = await createKey(t.d, t.id, "alex", "Mine");
    const store = new Store(t.d, t.id);
    await store.saveLead({ source: "founder", sourceId: "a@x.example", name: "A", email: "a@x.example" }, new Date().toISOString());
    await settingsAct(t.owner, { do: "slug", slug: `${t.slug}-b` }, t.d);
    assert.deepEqual(await settingsAct(t.member, { do: "deleteWorkspace", confirm: `${t.slug}-b` }, t.d), { ok: false, message: "Only the owner can change this." });
    assert.equal((await settingsAct(t.owner, { do: "deleteWorkspace", confirm: "T" }, t.d)).ok, false, "the name typed wrong");
    assert.equal((await settingsAct(t.owner, { do: "deleteWorkspace", confirm: t.slug }, t.d)).ok, false, "an old short name is not it");
    assert.ok(await workspace(t.d, t.id));
    assert.deepEqual(await settingsAct(t.owner, { do: "deleteWorkspace", confirm: `${t.slug}-b` }, t.d), { ok: true, deleted: true });
    assert.equal(await workspace(t.d, t.id), null);
    assert.equal(await workspace(t.d, t.slug), null, "its old short name is free again");
    assert.equal(await verifyKey(t.d, key), null);
    const left = await t.d.pool.query("SELECT count(*)::int AS n FROM record WHERE workspace_id=$1 UNION ALL SELECT count(*)::int FROM member WHERE workspace_id=$1", [t.id]);
    assert.deepEqual(left.rows.map((r) => r.n), [0, 0]);
    assert.deepEqual(await settingsScreen(t.owner, t.d), { redirect: "/login?next=%2Fsettings" });
  });
});

describe("removing a member", () => {
  it("is the owner's: it stops their session, keys and connected apps at once, keeps what they wrote under their name, and frees their seat", async () => {
    const t = await team();
    const email = `ben-${t.slug}@acme.example`;
    const cfg = async () => configOf((await workspace(t.d, t.id))!);
    const store = new Store(t.d, t.id);
    const now = new Date("2026-12-08T10:00:00Z");
    const lead = (await log(store.as("ben"), await cfg(), { lead: { name: "Maya Chen", email: "maya@reed.example" }, done: [{ channel: "call", outcome: "talked", note: "Wants a price." }] }, "ben", now)) as { person: string };
    const read = async () => (await ask(store.as("alex"), await cfg(), { person: lead.person }, "alex", now)) as { done: string[]; seenIn: string[] };
    assert.match((await read()).done[0]!, /Wants a price\..* \(Ben's line\) \[line /);
    assert.deepEqual((await read()).seenIn, ["Ben"], "who added them, never who asks");

    // A page names who did it: "You" to whoever wrote the line, the teammate's own name to anybody else.
    const said = async (who: string) => (await bookView(store.as(who), await cfg(), bookQuery(new URLSearchParams()), now)).rows[0]!.last!;
    assert.deepEqual([(await said("alex")).act, (await said("alex")).who], ["Ben called Maya", "Ben"]);
    assert.deepEqual([(await said("ben")).act, (await said("ben")).who], ["You called Maya", "You"]);

    const key = await createKey(t.d, t.id, "ben", "Claude Code");
    const app = await registerOAuthClient(t.d, { name: "Claude", redirectUris: ["https://claude.ai/cb"], confidential: false });
    const tokens = await issueOAuthTokens(t.d, { clientId: app.id, workspace: t.id, member: "ben", resource: null });
    const link = await settingsAct(t.owner, { do: "inviteLink" }, t.d);
    assert.ok(link.ok && link.link);

    assert.equal((await settingsAct(t.member, { do: "removeMember", member: "alex" }, t.d)).ok, false, "a member removes nobody");
    assert.equal((await settingsAct(t.member, { do: "removeMember", member: "ben" }, t.d)).ok, false, "nor themselves");
    assert.equal((await settingsAct(t.owner, { do: "removeMember", member: "alex" }, t.d)).ok, false, "the only owner stays");
    assert.deepEqual(await settingsAct(t.owner, { do: "removeMember", member: "ben" }, t.d), { ok: true });

    assert.deepEqual((await workspace(t.d, t.id))!.members.map((m) => m.key), ["alex"]);
    assert.equal((await mcpCall(key, t.d)).status, 401);
    assert.equal((await mcpCall(tokens.accessToken, t.d)).status, 401);
    assert.equal(await verifyKey(t.d, key), null);
    assert.equal(await verifyAccessToken(t.d, tokens.accessToken), null);
    assert.equal(await refreshOAuthTokens(t.d, { refreshToken: tokens.refreshToken, clientId: app.id }), null);
    assert.deepEqual(await settingsScreen(t.member, t.d), { redirect: "/login?next=%2Fsettings" });
    assert.deepEqual(await membersOfEmail(t.d, email), []);
    assert.equal((await workspace(t.d, t.id))!.config.invite, undefined, "the link they could have kept is ended");

    const after = await read();
    assert.match(after.done[0]!, /Wants a price\..* \(Ben's line\)/);
    assert.deepEqual(after.seenIn, ["Ben"]);
    assert.equal((await settingsScreen(t.owner, t.d) as { settings: { shared: unknown } }).settings.shared, null, "nothing to copy was ever made");
    // Invited again, they are a new member: the old key, and what was private under it, is not handed back.
    assert.deepEqual(await settingsAct(t.owner, { do: "invite", name: "Ben", email }, t.d), { ok: true });
    assert.notEqual((await membersOfEmail(t.d, email))[0]!.member, "ben");
  });
});

describe("read keys in Settings", () => {
  it("the owner makes another and revokes it; nobody else sees or makes one", async () => {
    const t = await team();
    const made = await settingsAct(t.owner, { do: "createReadKey", label: "admin page" }, t.d);
    assert.ok(made.ok && made.key?.startsWith("br_"));
    assert.equal((await verifyKey(t.d, made.key!))?.member, null);
    const listed = async (jar: string) => ((await settingsScreen(jar, t.d)) as { settings: { readKeys: { id: string; label: string }[] | null } }).settings.readKeys;
    assert.equal(await listed(t.member), null);
    assert.equal(await listed(t.reader), null);
    assert.equal((await settingsAct(t.member, { do: "createReadKey", label: "mine" }, t.d)).ok, false);
    const [row] = (await listed(t.owner))!;
    assert.equal((await settingsAct(t.member, { do: "revokeReadKey", id: row!.id }, t.d)).ok, false);
    assert.deepEqual(await settingsAct(t.owner, { do: "revokeReadKey", id: row!.id }, t.d), { ok: true });
    assert.equal(await verifyKey(t.d, made.key!), null);
  });
});
