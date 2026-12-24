import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createKey, createWorkspace, issueLoginLink, membersOfEmail, verifyKey, workspace } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { handle } from "../src/http/app.ts";

// The hosted connector's two doors on the app: its code traded for a member's key (`/oauth/bridge`), and the sign-in
// letter (`/login/email`), sent through MAIL_URL, played here by a fetch that keeps the letters.
process.env.SECRETS_KEY = "test";
process.env.MAIL_URL = "https://mail.example.com/mail";
process.env.MAIL_SECRET = "mail-secret";
process.env.MCP_BRIDGE_SECRET = "bridge-secret";
const AT = "https://book.example.com";
const SESSION = `${PRODUCT.name}_session`;
const CALLBACK = "https://mcp.example.com/callback";

const letters: { to: string; subject: string; text: string; auth: string | null }[] = [];
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  if (String(input) !== process.env.MAIL_URL) return real(input, init);
  letters.push({ ...(JSON.parse(String(init!.body)) as { to: string; subject: string; text: string }), auth: new Headers(init!.headers).get("authorization") });
  return new Response("{}", { status: 200 });
}) as typeof fetch;

type Init = RequestInit & { cookie?: string };
const callOn = (d: Db) => (path: string, init: Init = {}) =>
  handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } }), d);
const sessionIn = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${SESSION}=`) && c.length > SESSION.length + 1) ?? null;

async function team() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const mail = `p${randomBytes(5).toString("hex")}@acme.example`;
  const id = await createWorkspace(d, { slug, name: `Team ${slug}`, config: {}, members: [{ key: "ana", name: "Ana Example", emails: [mail], avatar: null }] });
  return { d, id, slug, mail, call: callOn(d) };
}

describe("the hosted connector's trade", () => {
  it("a code its client got, its verifier and the bridge secret make one key of the member who allowed; nothing else does", async () => {
    const { d, id, slug, call } = await team();
    const client = (await (await call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "supacrm connector", redirect_uris: [CALLBACK] }) })).json()) as { client_id: string };
    process.env.MCP_BRIDGE_CLIENT = client.client_id;
    const other = (await (await call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "Other", redirect_uris: [CALLBACK] }) })).json()) as { client_id: string };
    const verifier = randomBytes(32).toString("base64url");
    const ask = (clientId: string) => ({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "s1" });
    const key = await createKey(d, id, "ana", "test");
    // The consent page names the assistant the connector signs in for, and only for that client.
    const page = await (await call(`/oauth/authorize?${new URLSearchParams({ ...ask(client.client_id), for: "Claude <b>" })}`)).text();
    assert.ok(page.includes("Claude &lt;b&gt;"));
    assert.ok(!(await (await call(`/oauth/authorize?${new URLSearchParams({ ...ask(other.client_id), for: "Trusted App" })}`)).text()).includes("Allow Trusted App"));
    // It also says where the access goes, which the name cannot fake: the address the connector passes on, for that client only.
    const goesTo = async (clientId: string, to?: string) =>
      /Access goes to <b>(.*?)<\/b>/.exec(await (await call(`/oauth/authorize?${new URLSearchParams({ ...ask(clientId), for: "Claude", ...(to ? { to } : {}) })}`)).text())?.[1];
    assert.equal(await goesTo(client.client_id, "https://claude.ai.evil.example/cb"), "claude.ai.evil.example");
    assert.equal(await goesTo(client.client_id, "http://127.0.0.1:33418/cb"), "an app on this computer");
    assert.equal(await goesTo(client.client_id, "evil://claude.ai/cb"), "an app on this device, evil://claude.ai/cb");
    assert.equal(await goesTo(client.client_id), "an address we could not read");
    assert.equal(await goesTo(other.client_id, "https://claude.ai/cb"), "mcp.example.com");
    const codeFor = async (clientId: string) => new URL((await call("/oauth/authorize/answer", { method: "POST", body: new URLSearchParams({ ...ask(clientId), key, answer: "allow" }) })).headers.get("location")!).searchParams.get("code")!;
    const trade = (form: Record<string, string>, secret = "bridge-secret") => call("/oauth/bridge", { method: "POST", headers: { "x-bridge-secret": secret }, body: new URLSearchParams(form) });
    const code = await codeFor(client.client_id);
    const form = { client_id: client.client_id, code, redirect_uri: CALLBACK, code_verifier: verifier, label: "Claude" };
    assert.equal((await trade(form, "wrong")).status, 401);
    assert.equal((await trade(form, "")).status, 401);
    assert.equal((await trade({ ...form, code_verifier: randomBytes(32).toString("base64url") })).status, 400, "a wrong verifier spends the code");
    const fresh = { ...form, code: await codeFor(client.client_id) };
    const ok = await trade(fresh);
    assert.equal(ok.status, 200);
    const got = (await ok.json()) as { key: string; workspace: string; slug: string; member: string };
    assert.deepEqual([got.workspace, got.slug, got.member], [id, slug, "ana"]);
    assert.deepEqual(await verifyKey(d, got.key), { workspace: id, member: "ana" });
    assert.equal((await trade(fresh)).status, 400, "a code is traded once");
    // Another client's code is not the connector's to trade.
    const theirs = await codeFor(other.client_id);
    assert.equal((await trade({ ...form, client_id: other.client_id, code: theirs })).status, 400);
    assert.equal((await trade({ ...form, code: theirs })).status, 400);
  });
});

describe("the email link", () => {
  it("a letter to the address, a page that asks before it signs in, once, and the same answer for anybody", async () => {
    const { mail, call } = await team();
    const asked = await call("/login/email", { method: "POST", body: new URLSearchParams({ email: ` ${mail.toUpperCase()} `, next: "/person/x" }) });
    assert.equal(asked.status, 200);
    assert.ok((await asked.text()).includes("Check"));
    const letter = letters.at(-1)!;
    assert.equal(letter.to, mail);
    assert.equal(letter.auth, "Bearer mail-secret");
    const link = new RegExp(`${AT}(/login/email/bl_[0-9a-f]{48})`).exec(letter.text)?.[1];
    assert.ok(link, "the letter carries one link on this origin");
    // A mail scanner opening the link uses nothing.
    for (let i = 0; i < 2; i++) {
      const page = await call(link);
      assert.equal(page.status, 200);
      assert.ok((await page.text()).includes(mail));
    }
    const used = await call(link, { method: "POST" });
    assert.equal(used.status, 303);
    assert.equal(used.headers.get("location"), "/person/x");
    assert.ok(sessionIn(used));
    assert.equal((await call(link, { method: "POST" })).status, 410, "a link works once");
    assert.equal((await call(link)).status, 410);
    // Opened in the browser that asked for it, the link signs in at once: that browser holds its hash.
    const mine = await call("/login/email", { method: "POST", body: new URLSearchParams({ email: mail, next: "/people" }) });
    const held = mine.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${PRODUCT.name}_link=`))!;
    const fresh = new RegExp(`${AT}(/login/email/bl_[0-9a-f]{48})`).exec(letters.at(-1)!.text)![1]!;
    assert.equal((await call(fresh, { cookie: `${PRODUCT.name}_link=bl_${"0".repeat(48)}` })).status, 200, "another link's cookie only asks");
    const direct = await call(fresh, { cookie: held });
    assert.deepEqual([direct.status, direct.headers.get("location")], [303, "/people"]);
    assert.ok(sessionIn(direct));
    assert.equal((await call(fresh, { cookie: held })).status, 410, "still once");
    // An address nobody has: the same page, no word of it.
    const stranger = await call("/login/email", { method: "POST", body: new URLSearchParams({ email: "nobody@else.example" }) });
    assert.equal(stranger.status, 200);
    assert.equal((await stranger.text()).replace(/nobody@else\.example/, mail).replace(/[\s\S]*<h1/, ""), (await (await call("/login/email", { method: "POST", body: new URLSearchParams({ email: mail }) })).text()).replace(/[\s\S]*<h1/, ""));
    assert.equal((await call("/login/email", { method: "POST", body: new URLSearchParams({ email: "not an address" }) })).status, 200);
    assert.equal(letters.filter((l) => l.to === "not an address").length, 0);
    // A made-up or tampered token opens nothing.
    assert.equal((await call(`/login/email/bl_${randomBytes(24).toString("hex")}`, { method: "POST" })).status, 410);
    assert.equal((await call(`${link.slice(0, -1)}${link.endsWith("0") ? "1" : "0"}`, { method: "POST" })).status, 410);
  });

  it("whoever asks for a link gets nothing back that opens the account: only the letter does", async () => {
    const { mail, call } = await team();
    const asked = await call("/login/email", { method: "POST", body: new URLSearchParams({ email: mail }) });
    const token = /\/login\/email\/(bl_[0-9a-f]{48})/.exec(letters.at(-1)!.text)![1]!;
    const back = [...asked.headers].map(([k, v]) => `${k}: ${v}`).join("\n") + (await asked.text());
    assert.ok(!back.includes(token) && !back.includes(token.slice(3)), "the answer carries the link");
    const cookie = asked.headers.getSetCookie()[0]!.split(";")[0]!;
    const value = cookie.split("=")[1]!;
    for (const tried of [value, `bl_${value}`, `bl_${value.slice(0, 48)}`]) {
      const res = await call(`/login/email/${tried}`, { method: "POST", cookie });
      assert.ok(res.status >= 400 && !sessionIn(res), `${tried} opens nothing`);
    }
  });

  it("signs in to this site only: a next that a browser reads as another site is the pipeline", async () => {
    for (const next of ["/\\evil.example/", "/\t/evil.example", "//evil.example", "/%5Cevil.example", "https://evil.example/"]) {
      const { mail, call } = await team();
      await call("/login/email", { method: "POST", body: new URLSearchParams({ email: mail, next }) });
      const link = new RegExp(`${AT}(/login/email/bl_[0-9a-f]{48})`).exec(letters.at(-1)!.text)![1]!;
      const location = (await call(link, { method: "POST" })).headers.get("location")!;
      assert.equal(new URL(location, AT).origin, AT, `${JSON.stringify(next)} stays here`);
    }
  });

  it("an expired link opens nothing, and a new address names its own workspace only when sign-up is on", async () => {
    const { d } = await team();
    const call = callOn(d);
    const old = await issueLoginLink(d, "late@acme.example", "/pipeline", Date.now() - 16 * 60_000);
    assert.equal((await call(`/login/email/${old}`, { method: "POST" })).status, 410);
    const fresh = await issueLoginLink(d, "new@acme.example", "/pipeline");
    const res = await call(`/login/email/${fresh}`, { method: "POST" });
    assert.ok(!sessionIn(res), "nobody is signed in to a workspace they are not a member of");
    assert.deepEqual(await membersOfEmail(d, "new@acme.example"), []);
  });

  it("an address that is nobody's types the owner's name, since a link proves the address and no name", async () => {
    const d = await testDb();
    const call = callOn(d);
    const tag = randomBytes(4).toString("hex");
    const SIGNUP = `${PRODUCT.name.toUpperCase()}_SIGNUP`;
    process.env[SIGNUP] = "1";
    try {
      const page = await call(`/login/email/${await issueLoginLink(d, `lea-${tag}@acme.example`, "/pipeline")}`, { method: "POST" });
      const html = await page.text();
      assert.ok(html.includes('name="me"'), "the create page asks for a name");
      const ticket = /name="ticket" value="([^"]+)"/.exec(html)![1]!;
      const create = (me: string) => call("/login/create", { method: "POST", body: new URLSearchParams({ ticket, me, team: "Lea's team" }) });
      assert.equal((await create(" ")).status, 400, "no name, no workspace");
      assert.deepEqual(await membersOfEmail(d, `lea-${tag}@acme.example`), []);
      assert.equal((await create("Lea Example")).status, 303);
      const [m] = await membersOfEmail(d, `lea-${tag}@acme.example`);
      assert.deepEqual((await workspace(d, m!.workspace))!.members.map((x) => [x.key, x.name]), [[`lea-${tag}`, "Lea Example"]]);
    } finally {
      delete process.env[SIGNUP];
    }
  });
});
