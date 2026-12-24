import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { describe, it } from "node:test";
import { createKey, createWorkspace, giveKey, membersOfEmail, revokeKeys, verifyKey, Store, workspace } from "@gtmsync/db";
import { configOf } from "../src/config.ts";
import { log } from "../src/book/log.ts";
import { dealOf } from "../src/book/deal.ts";
import { testDb } from "@gtmsync/db/testing";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { readGoogleToken } from "../src/http/google.ts";
import { handle } from "../src/http/app.ts";

// Continue with Google: a Google account is a member by its verified email, the session that follows, and the MCP
// consent page that sends a signed-out browser through Google and back. Google is played by a key of our own: the
// page asks Google with a nonce, Google's library posts back a token signed with one of Google's published keys.
process.env.SECRETS_KEY = "test";
// What a laptop's `.env` may set and these tests read as unset: the public address, the mail relay, open sign-up.
for (const k of Object.keys(process.env)) if (["PUBLIC_URL", "MAIL_URL", "MAIL_SECRET"].includes(k) || k.endsWith("_SIGNUP")) delete process.env[k];
process.env.GOOGLE_CLIENT_ID = "client-1.apps.googleusercontent.com";
const AT = "https://book.example.com";
const [SESSION, NONCE, SIGNUP] = [`${PRODUCT.name}_session`, `${PRODUCT.name}_google`, `${PRODUCT.name.toUpperCase()}_SIGNUP`];
const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) =>
  String(input) === CERTS ? new Response(JSON.stringify({ keys: [JWK] }), { headers: { "cache-control": "max-age=3600" } }) : real(input, init)) as typeof fetch;

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
function googleToken(claims: Record<string, unknown>, kid = "k1") {
  const body = `${b64({ alg: "RS256", kid, typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", aud: process.env.GOOGLE_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 600, email_verified: true, ...claims })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

const email = () => `p${randomBytes(5).toString("hex")}@acme.example`;

async function team(members: { key: string; name: string; emails: string[] }[]) {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const id = await createWorkspace(d, { slug, name: `Team ${slug}`, config: {}, members: members.map((m) => ({ ...m, avatar: null })) });
  return { d, id };
}

type Init = RequestInit & { cookie?: string };
type Call = (path: string, init?: Init) => Promise<Response>;
const callOn = (d: Db): Call => (path, init = {}) =>
  handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } }), d);
const cookieIn = (res: Response, name: string) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? null;

/** A page with Google's button, then Google's answer for `who`, posted from it: the answer to `/login/google`. */
async function viaGoogle(call: Call, page: string, claims: Record<string, unknown>) {
  const res = await call(page);
  const html = await res.text();
  const nonce = /data-nonce="([^"]+)"/.exec(html)?.[1];
  assert.ok(nonce, "the page asks Google with a nonce");
  assert.ok(html.includes(`data-login_uri="${AT}/login/google"`));
  const jar = cookieIn(res, NONCE)!;
  assert.match(res.headers.get("set-cookie")!, new RegExp(`${NONCE}=[^;]+; HttpOnly; Secure; SameSite=Lax; Path=/login; Max-Age=600`));
  return call("/login/google", { method: "POST", cookie: jar, body: new URLSearchParams({ credential: googleToken({ nonce, ...claims }), g_csrf_token: "x" }) });
}

describe("Continue with Google", () => {
  it("takes only a token Google signed, for this client, for this browser, with a verified email", () => {
    const nonce = "n1";
    const hash = createHash("sha256").update(nonce).digest("base64url");
    const read = (t: string, o: { nonce?: string; clientId?: string; now?: number } = {}) => readGoogleToken(t, { clientId: o.clientId ?? process.env.GOOGLE_CLIENT_ID!, nonce: o.nonce ?? hash, keys: [JWK], now: o.now });
    assert.deepEqual(read(googleToken({ nonce, email: "Alex@Acme.example", name: "Alex Founder" })), { email: "alex@acme.example", name: "Alex Founder" });
    assert.equal(read(googleToken({ nonce, email: "a@b.c" }), { clientId: "another" }), null, "another app's token");
    assert.equal(read(googleToken({ nonce: "n2", email: "a@b.c" })), null, "minted for another browser");
    assert.equal(read(googleToken({ nonce, email: "a@b.c", email_verified: false })), null, "an email Google did not verify");
    assert.equal(read(googleToken({ nonce, email: "a@b.c" }), { now: Date.now() + 3_600_000 }), null, "expired");
    assert.equal(read(googleToken({ nonce, email: "a@b.c", iss: "https://evil.example" })), null, "not issued by Google");
    assert.equal(read(googleToken({ nonce, email: "a@b.c" }, "k2")), null, "a key Google does not publish");
    const t = googleToken({ nonce, email: "a@b.c" }).split(".");
    assert.equal(read(`${t[0]}.${b64({ email: "boss@b.c", email_verified: true, nonce })}.${t[2]}`), null, "claims changed after signing");
  });

  it("signs a member in by their verified email, for thirty days, and back where they were going", async () => {
    const mine = email();
    const { d } = await team([{ key: "alexandre", name: "Alex Founder", emails: [email(), mine.toUpperCase()] }]);
    const call = callOn(d);
    const page = await call("/login?next=%2Fview%2Fboard");
    assert.ok((await page.clone().text()).includes("g_id_signin") && (await page.text()).includes('name="key"'), "Google's button, and the key as the fallback");
    const res = await viaGoogle(call, "/login?next=%2Fview%2Fboard", { email: mine, name: "Alex Founder" });
    assert.deepEqual([res.status, res.headers.get("location")], [303, "/view/board"]);
    assert.match(res.headers.get("set-cookie")!, new RegExp(`${SESSION}=[^;]+; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`));
    assert.match(res.headers.get("set-cookie")!, new RegExp(`${NONCE}=; [^,]*Max-Age=0`), "the nonce is spent");
    const session = cookieIn(res, SESSION)!;
    assert.equal((await call("/view/board", { cookie: session })).status, 200);

    // The same token again, without the page's nonce: nobody.
    const replay = await call("/login/google", { method: "POST", body: new URLSearchParams({ credential: googleToken({ nonce: "x", email: mine }) }) });
    assert.match(replay.headers.get("location")!, /^\/login\?next=%2Ftoday&error=google$/);

    // Signed out, and a member who left is signed out with their session.
    const out = await call("/sign-out", { method: "POST", body: new URLSearchParams({ next: "/view/board" }) });
    assert.deepEqual([out.headers.get("location"), new RegExp(`${SESSION}=;`).test(out.headers.get("set-cookie")!)], ["/login?next=%2Fview%2Fboard", true]);
    await d.pool.query("DELETE FROM member WHERE emails @> ARRAY[$1]", [mine]);
    assert.equal((await call("/view/board", { cookie: session })).status, 401, "a session of a member who left opens nothing");
  });

  it("tells a Google account that is nobody's to ask its team, and makes nothing unless sign-up is on", async () => {
    const { d } = await team([{ key: "ben", name: "Ben", emails: [email()] }]);
    const call = callOn(d);
    const stranger = email();
    const no = await viaGoogle(call, "/login", { email: stranger, name: "Sam Stranger" });
    const html = await no.text();
    assert.equal(no.status, 403);
    assert.ok(html.includes("Ask your team") && html.includes(stranger) && !html.includes("Create a workspace"));
    assert.equal(no.headers.get("set-cookie")!.includes(`${SESSION}=`), false);
    assert.deepEqual(await membersOfEmail(d, stranger), [], "no workspace made silently");

    process.env[SIGNUP] = "1";
    try {
      const page = await (await viaGoogle(call, "/login", { email: stranger, name: "Sam Stranger" })).text();
      const ticket = /name="ticket" value="([^"]+)"/.exec(page)![1]!;
      assert.ok(page.includes("Create your workspace"));
      const slug = `sam-${Date.now().toString(36)}`;
      const made = await call("/login/create", { method: "POST", body: new URLSearchParams({ ticket, team: "Sam's team", slug }) });
      assert.equal(made.status, 303);
      const [m] = await membersOfEmail(d, stranger);
      const w = (await d.pool.query<{ name: string; n: number }>("SELECT w.name, (SELECT count(*)::int FROM member WHERE workspace_id=w.id) AS n FROM workspace w WHERE id=$1", [m!.workspace])).rows[0]!;
      assert.deepEqual(w, { name: "Sam's team", n: 1 });
      assert.equal((await call("/view/board", { cookie: cookieIn(made, SESSION)! })).status, 200, "an empty board");
      await call("/login/create", { method: "POST", body: new URLSearchParams({ ticket, team: "Again", slug: `${slug}-2` }) });
      assert.equal((await membersOfEmail(d, stranger)).length, 1, "a second click makes nothing more");
      assert.equal((await call("/login/create", { method: "POST", body: new URLSearchParams({ ticket: `${ticket}x`, team: "X", slug: `${slug}-3` }) })).headers.get("location"), "/login?next=%2Ftoday&error=expired");
    } finally {
      delete process.env[SIGNUP];
    }
    const t = /name="ticket" value="([^"]+)"/.exec(await (await viaGoogle(call, "/login", { email: email() })).text());
    assert.equal(t, null, "sign-up off: no ticket");
  });

  it("lets an email in two workspaces pick one", async () => {
    const both = email();
    const a = await team([{ key: "al", name: "Al", emails: [both] }]);
    const b = await team([{ key: "al2", name: "Al B", emails: [both] }]);
    const call = callOn(a.d);
    const page = await (await viaGoogle(call, "/login?next=%2Fview%2Fboard", { email: both })).text();
    assert.ok(page.includes("Which <em>workspace?</em>") && page.includes(`Team `));
    const tickets = [...page.matchAll(/name="ticket" value="([^"]+)"/g)].map((m) => m[1]!);
    assert.equal(tickets.length, 2);
    const picked = await call("/login/pick", { method: "POST", body: new URLSearchParams({ ticket: tickets[1]! }) });
    assert.equal(picked.headers.get("location"), "/view/board");
    const session = cookieIn(picked, SESSION)!;
    const who = JSON.parse(Buffer.from(session.split("=")[1]!.split(".")[0]!, "base64url").toString("utf8")) as { w: string; m: string };
    assert.deepEqual([who.w, who.m], [b.id, "al2"]);
  });

  it("sends a signed-out consent through Google and back, then Allow signs the assistant's lines as that member", async () => {
    const mine = email();
    const { d, id } = await team([{ key: "ben", name: "Ben Second", emails: [mine] }]);
    const call = callOn(d);
    const client = (await (await call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }) })).json()) as { client_id: string };
    const verifier = randomBytes(32).toString("base64url");
    const ask = { response_type: "code", client_id: client.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "s1", resource: `${AT}/mcp` };
    const consent = `/oauth/authorize?${new URLSearchParams(ask)}`;

    const signedOut = await (await call(consent)).text();
    assert.ok(signedOut.includes("Give Claude <em style=\"display:inline-block\">a memory for people.</em>") && signedOut.includes("g_id_signin") && signedOut.includes('name="key"'));
    const back = await viaGoogle(call, consent, { email: mine });
    assert.deepEqual([back.status, back.headers.get("location")], [303, consent], "Google signs in only, and brings the browser back to the same consent");
    const session = cookieIn(back, SESSION)!;
    const signedIn = await (await call(consent, { cookie: session })).text();
    assert.ok(signedIn.includes("Claude acts as <b>Ben Second</b>") && !signedIn.includes('name="key"'));

    const allow = await call("/oauth/authorize/answer", { method: "POST", cookie: session, body: new URLSearchParams({ ...ask, answer: "allow" }) });
    const code = new URL(allow.headers.get("location")!).searchParams.get("code")!;
    const tokens = (await (await call("/oauth/token", { method: "POST", body: new URLSearchParams({ client_id: client.client_id, grant_type: "authorization_code", code, redirect_uri: ask.redirect_uri, code_verifier: verifier }) })).json()) as { access_token: string };
    const grant = (await d.pool.query<{ workspace_id: string; member: string }>("SELECT workspace_id, member FROM oauth_token WHERE kind='access' ORDER BY created_at DESC LIMIT 1")).rows[0]!;
    assert.deepEqual(grant, { workspace_id: id, member: "ben" }, "the token acts as the member who allowed");
    const listed = await call("/mcp", { method: "POST", headers: { authorization: `Bearer ${tokens.access_token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
    assert.equal(listed.status, 200);

    // A personal key still works on the same page.
    const key = await createKey(d, id, "ben", "personal");
    assert.ok(new URL((await call("/oauth/authorize/answer", { method: "POST", body: new URLSearchParams({ ...ask, key, answer: "allow" }) })).headers.get("location")!).searchParams.get("code"));
  });
});

describe("the owner approves an offer, himself", () => {
  it("from a Google session only: a key approves nothing, and the tool refuses `approvedBy` whoever calls", async () => {
    const mine = email();
    const { d, id } = await team([{ key: "alexandre", name: "Alex Founder", emails: [mine] }]);
    const call = callOn(d);
    const store = new Store(d, id);
    const at = new Date().toISOString();
    const cfg = configOf((await workspace(d, id))!);
    const lead = (await log(store, cfg, { lead: { id: "c-1", email: "a1@acme.fr", company: "Acme" }, signal: { source: "campaigns", kind: "cold_email_replied", at } }, "alexandre", new Date())) as { person: string };
    const person = lead.person;
    const offer = { name: "small audit", amount: 400, currency: "CHF", floor: 300, forObjections: ["price"] };
    assert.equal(((await log(store, cfg, { person, offer: { ...offer, approvedBy: "Alex Founder" } }, "alexandre", new Date())) as { error: string }).error, "human_only");
    assert.equal(((await log(store, cfg, { person, offer, by: "human" }, "alexandre", new Date())) as { ok: boolean }).ok, true);
    assert.equal((await dealOf(store, person, new Date())).offers[0]!.approved, false, "logged, it is a draft");

    const key = await createKey(d, id, "alexandre", "personal");
    const typed = cookieIn(await call("/login", { method: "POST", body: new URLSearchParams({ key, next: "/approve" }) }), SESSION)!;
    const page = `/approve?person=${encodeURIComponent(person)}`;
    assert.equal((await call(page, { cookie: typed, method: "POST", body: new URLSearchParams({ name: "small audit" }) })).status, 403, "a key's session");
    assert.equal((await call(page, { headers: { authorization: `Bearer ${key}` } })).status, 303, "a key in the header is sent to sign in");
    assert.equal((await dealOf(store, person, new Date())).offers[0]!.approved, false);

    const google = cookieIn(await viaGoogle(call, "/login?next=%2Fapprove", { email: mine, name: "Alex Founder" }), SESSION)!;
    assert.match(await (await call(page, { cookie: google })).text(), /small audit.*CHF 400, never under CHF 300/);
    const shown = async (jar: string) => /name="shown" value="(\d+)"/.exec(await (await call(page, { cookie: jar })).text())![1]!;
    const seen = await shown(google);
    // Rewritten while the page is open: the press approves nothing.
    await log(store, cfg, { person, offer: { ...offer, amount: 4, floor: 1 } }, "alexandre", new Date());
    assert.equal((await call(page, { cookie: google, method: "POST", body: new URLSearchParams({ name: "small audit", shown: seen }) })).status, 409);
    assert.equal((await dealOf(store, person, new Date())).offers[0]!.approved, false);
    await log(store, cfg, { person, offer }, "alexandre", new Date());
    assert.equal((await call(page, { cookie: google, method: "POST", body: new URLSearchParams({ name: "small audit", shown: await shown(google) }) })).status, 303);
    const [o] = (await dealOf(store, person, new Date())).offers;
    assert.deepEqual([o!.approved, o!.approvedBy, o!.by], [true, "Alex Founder", "human"]);
  });
});

describe("a member who is not the owner", () => {
  it("approves nothing, even signed in with Google", async () => {
    const theirs = email();
    const { d, id } = await team([{ key: "alexandre", name: "Alex Founder", emails: [email()] }, { key: "sam", name: "Sam Roe", emails: [theirs] }]);
    const call = callOn(d);
    const store = new Store(d, id);
    const cfg = configOf((await workspace(d, id))!);
    const { person } = (await log(store, cfg, { lead: { name: "Leo Park", email: "leo@p.test" }, by: "human" }, "alexandre", new Date())) as { person: string };
    await log(store, cfg, { person, offer: { name: "audit", amount: 400, floor: 300, currency: "CHF", forObjections: ["price"] } }, "sam", new Date());
    const sam = cookieIn(await viaGoogle(call, "/login?next=%2Fapprove", { email: theirs, name: "Sam Roe" }), SESSION)!;
    const page = `/approve?person=${encodeURIComponent(person)}`;
    assert.equal((await call(page, { cookie: sam })).status, 403);
    const line = (await store.facts(person)).find((f) => f.field === "offer:audit")!.seq;
    assert.equal((await call(page, { cookie: sam, method: "POST", body: new URLSearchParams({ name: "audit", shown: String(line) }) })).status, 403);
    assert.equal((await dealOf(store, person, new Date())).offers[0]!.approved, false);
  });
});

describe("the key an install was given", () => {
  it("opens the owner's workspace, survives a restart, and a new one closes the old", async () => {
    const d = await testDb();
    const id = await createWorkspace(d, { slug: "given", name: "Given", config: {}, members: [{ key: "owner", name: "Owner", emails: [], avatar: null }] });
    const [first, second] = [0, 0].map(() => `bk_${randomBytes(20).toString("hex")}`) as [string, string];
    assert.equal(await giveKey(d, id, "owner", "OWNER_KEY", "changeme"), false);
    assert.equal(await verifyKey(d, "changeme"), null);
    for (let start = 0; start < 2; start++) assert.equal(await giveKey(d, id, "owner", "OWNER_KEY", first), true);
    assert.equal((await verifyKey(d, first))?.member, "owner");
    await giveKey(d, id, "owner", "OWNER_KEY", second);
    assert.equal(await verifyKey(d, first), null);
    assert.equal((await verifyKey(d, second))?.member, "owner");
    await revokeKeys(d, id, "OWNER_KEY");
    await giveKey(d, id, "owner", "OWNER_KEY", second);
    assert.equal(await verifyKey(d, second), null, "a key revoked in Settings stays revoked at the next start");
  });
});
