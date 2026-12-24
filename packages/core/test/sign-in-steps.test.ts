import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createWorkspace } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { handle } from "../src/http/app.ts";

// Where a first sign-in used to stop: the letter read on another screen, a link pressed twice or too late, the refusal
// on the consent page, and the two boxes of a new workspace.
process.env.SECRETS_KEY = "test";
process.env.MAIL_URL = "https://mail.example.com/mail";
process.env.MAIL_SECRET = "mail-secret";
process.env[`${PRODUCT.name.toUpperCase()}_SIGNUP`] = "1";
const AT = "https://book.example.com";
const SESSION = `${PRODUCT.name}_session`;

let letter = "";
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  if (String(input) !== process.env.MAIL_URL) return real(input, init);
  letter = (JSON.parse(String(init!.body)) as { text: string }).text;
  return new Response("{}");
}) as typeof fetch;

type Init = RequestInit & { cookie?: string };
const callOn = (d: Db) => (path: string, init: Init = {}) =>
  handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.cookie ? { cookie: init.cookie } : {}), ...init.headers } }), d);
const form = (fields: Record<string, string>, cookie?: string): Init => ({ method: "POST", body: new URLSearchParams(fields), cookie });
const jar = (res: Response, name: string) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? null;

async function member() {
  const d = await testDb();
  const mail = `p${randomBytes(5).toString("hex")}@acme.example`;
  await createWorkspace(d, { slug: `s-${randomBytes(6).toString("hex")}`, name: "Acme", config: {}, members: [{ key: "ana", name: "Ana Example", emails: [mail], avatar: null }] });
  const call = callOn(d);
  const ask = async (next: string, email = mail) => {
    const res = await call("/login/email", form({ email, next }));
    return { browser: jar(res, `${PRODUCT.name}_link`)!, path: new URL(/https:\S+\/login\/email\/bl_\w+/.exec(letter)![0]).pathname, code: /: (\d{3}) (\d{3})/.exec(letter)!.slice(1).join("") };
  };
  return { d, mail, call, ask };
}

const CONSENT = "/oauth/authorize?client_id=x";

describe("the letter read on another screen", () => {
  it("its code, typed where the link was asked for, signs that browser in and goes where it was going", async () => {
    const { call, ask } = await member();
    const asked = await ask(CONSENT);
    // Elsewhere, for an assistant: the code is shown and nothing to press, since signing in there ends nowhere.
    const elsewhere = await (await call(asked.path)).text();
    assert.ok(elsewhere.includes(`${asked.code.slice(0, 3)} ${asked.code.slice(3)}`) && !elsewhere.includes("<button"));
    assert.equal((await call("/login/email/code", form({ code: asked.code }))).status, 410, "a code without the asking browser opens nothing");
    const wrong = await call("/login/email/code", form({ code: asked.code === "000000" ? "000001" : "000000", next: CONSENT }, asked.browser));
    assert.equal(wrong.status, 401);
    assert.equal(jar(wrong, SESSION), null);
    const right = await call("/login/email/code", form({ code: `${asked.code.slice(0, 3)} ${asked.code.slice(3)}` }, asked.browser));
    assert.deepEqual([right.status, right.headers.get("location")], [303, CONSENT]);
    assert.ok(jar(right, SESSION));
    assert.equal((await call("/login/email/code", form({ code: asked.code }, asked.browser))).status, 410, "once");
  });

  it("five wrong codes end a link, ten end the day for that address; the link itself still works", async () => {
    const { call, ask } = await member();
    const type = (browser: string, code: string) => call("/login/email/code", form({ code }, browser));
    for (const link of [0, 1]) {
      const asked = await ask("/today");
      const bad = asked.code === "000000" ? "000001" : "000000";
      for (let i = 0; i < 5; i++) assert.equal((await type(asked.browser, bad)).status, 401, `link ${link}, try ${i}`);
      assert.equal((await type(asked.browser, asked.code)).status, 410, "the right code comes too late");
    }
    const third = await ask("/today");
    assert.equal((await type(third.browser, third.code)).status, 410);
    assert.equal((await call(third.path, { cookie: third.browser })).status, 303);
  });
});

describe("a link pressed again, or too late", () => {
  it("goes on for whoever it signed in, and keeps where it was going for anybody else", async () => {
    const { call, ask } = await member();
    const asked = await ask(CONSENT);
    const session = jar(await call(asked.path, { cookie: asked.browser }), SESSION)!;
    const again = await call(asked.path, { cookie: session });
    assert.deepEqual([again.status, again.headers.get("location")], [303, CONSENT]);
    const stranger = await call(asked.path);
    assert.equal(stranger.status, 410);
    assert.ok((await stranger.text()).includes(`/login?next=${encodeURIComponent(CONSENT)}`));
    // And signing in on the way to a consent happens on the consent page, which says what is asked.
    assert.equal((await call(`/login?next=${encodeURIComponent(CONSENT)}`)).headers.get("location"), CONSENT);
  });
});

describe("the first screens", () => {
  it("a new workspace comes with both names filled from the address", async () => {
    const { call, ask } = await member();
    const tag = randomBytes(3).toString("hex").replace(/\d/g, "q");
    const asked = await ask("/welcome", `nora.vidal@north-${tag}.example`);
    const page = await (await call(asked.path, { cookie: asked.browser })).text();
    assert.match(page, /name="me" value="Nora Vidal"/);
    assert.match(page, new RegExp(`name="team" value="North ${tag[0]!.toUpperCase()}${tag.slice(1)}"`));
  });

  it("the consent can be refused without signing in", async () => {
    const { call } = await member();
    const redirect = "https://claude.ai/api/mcp/auth_callback";
    const { client_id } = (await (await call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "Claude", redirect_uris: [redirect] }) })).json()) as { client_id: string };
    const fields = { response_type: "code", client_id, redirect_uri: redirect, state: "s1", code_challenge: createHash("sha256").update("v").digest("base64url"), code_challenge_method: "S256" };
    const page = await (await call(`/oauth/authorize?${new URLSearchParams(fields)}`)).text();
    assert.match(page, /name="answer" value="deny" class="quiet">Cancel/);
    const no = await call("/oauth/authorize/answer", form({ ...fields, answer: "deny" }));
    assert.equal(new URL(no.headers.get("location")!).searchParams.get("error"), "access_denied");
  });
});

/** What a browser says of a form another site's page posted. */
const elsewhereForm = (fields: Record<string, string>, cookie?: string): Init => ({ ...form(fields, cookie), headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" } });

describe("a stranger at the sign-in", () => {
  it("gets ten tries a day at one address's codes, however many links and however much at once", async () => {
    const { call, ask } = await member();
    const links = [await ask("/today"), await ask("/today"), await ask("/today"), await ask("/today")];
    const wrong = (code: string) => (code === "000000" ? "000001" : "000000");
    const all = await Promise.all(links.flatMap((l) => Array.from({ length: 10 }, () => call("/login/email/code", form({ code: wrong(l.code) }, l.browser)))));
    assert.equal(all.filter((r) => r.status === 401).length, 10);
    assert.equal(all.filter((r) => r.status === 410).length, 30);
  });

  it("cannot sign another person's browser into his own account from another site's page", async () => {
    const { call, ask, mail } = await member();
    const mine = await ask("/today");
    // His own link, posted by his page in the other person's browser.
    const pressed = await call(mine.path, elsewhereForm({}));
    assert.deepEqual([pressed.status, jar(pressed, SESSION)], [403, null]);
    // His address asked for there, so that browser holds his link and opening it would sign in at once.
    const asked = await call("/login/email", elsewhereForm({ email: mail, next: "/today" }));
    assert.deepEqual([asked.status, jar(asked, `${PRODUCT.name}_link`)], [403, null]);
    assert.equal((await call("/login", { ...elsewhereForm({ key: "bk_x" }) })).status, 403);
    assert.equal((await call("/sign-out", elsewhereForm({}))).status, 403);
    // A browser too old, or a plain http copy, names only the origin.
    assert.equal((await call("/login/email", { ...form({ email: mail }), headers: { origin: "https://evil.example", host: "book.example.com" } })).status, 403);
    // The product's own page, and the same link pressed there, work as before.
    const own = await call(mine.path, { ...form({}), headers: { "sec-fetch-site": "same-origin", origin: AT } });
    assert.ok(jar(own, SESSION));
  });

  it("is not read past the size of a form, before anybody is checked", async () => {
    const { call } = await member();
    for (const path of ["/login", "/login/email", "/sign-out", "/oauth/register", "/oauth/token", "/oauth/authorize/answer", "/approve"]) {
      let taken = 0;
      const body = new ReadableStream<Uint8Array>({ pull: (c) => (taken >= 4_000_000 ? c.close() : (taken += 65_536, c.enqueue(new Uint8Array(65_536).fill(97)))) }, { highWaterMark: 0 });
      const res = await call(path, { method: "POST", body, duplex: "half" } as Init);
      assert.deepEqual([path, res.status, taken < 200_000], [path, 413, true]);
    }
  });
});

describe("the consent page left open", () => {
  it("allows the person and workspace it showed, not whoever the browser has signed in as since", async () => {
    const one = await member();
    const signIn = async () => {
      const asked = await one.ask("/today");
      return jar(await one.call(asked.path, { cookie: asked.browser }), SESSION)!;
    };
    const first = await signIn();
    const redirect = "https://claude.ai/api/mcp/auth_callback";
    const { client_id } = (await (await one.call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "Claude", redirect_uris: [redirect] }) })).json()) as { client_id: string };
    const ask = { response_type: "code", client_id, redirect_uri: redirect, code_challenge: createHash("sha256").update("v").digest("base64url"), code_challenge_method: "S256" };
    const page = await (await one.call(`/oauth/authorize?${new URLSearchParams(ask)}`, { cookie: first })).text();
    const shown = Object.fromEntries([...page.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)">/g)].map((m) => [m[1]!, m[2]!.replace(/&amp;/g, "&")]));
    delete shown.next;
    // In another tab, somebody else's sign-in: another workspace.
    const other = await member();
    const theirs = await other.ask("/today");
    // One database, so the other member signs in on the same book.
    const second = jar(await other.call(theirs.path, { cookie: theirs.browser }), SESSION)!;
    const swapped = await one.call("/oauth/authorize/answer", form({ ...shown, answer: "allow" }, second));
    const to = new URL(swapped.headers.get("location")!, AT);
    assert.equal(to.searchParams.get("code"), null);
    assert.equal(to.searchParams.get("error"), "changed");
    const kept = await one.call("/oauth/authorize/answer", form({ ...shown, answer: "allow" }, first));
    assert.ok(new URL(kept.headers.get("location")!).searchParams.get("code"));
  });
});
