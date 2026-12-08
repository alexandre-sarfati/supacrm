import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { describe, it } from "node:test";
import { createWorkspace, issueLoginLink } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Db } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { googleHome } from "../src/http/google.ts";
import { signed } from "../src/http/session.ts";
import { handle } from "../src/http/app.ts";

// Google through another origin of the app: `NEW` is not listed on Google's client yet, `HOME` is. NEW's pages send the
// browser to HOME, Google signs it in there, and HOME hands it back to NEW once, within a minute, and only to NEW.
process.env.SECRETS_KEY = "test";
process.env.GOOGLE_CLIENT_ID = "client-1.apps.googleusercontent.com";
const [NEW, HOME, OTHER] = ["https://book.example.com", "https://home.example.com", "https://elsewhere.example.com"];
process.env.PUBLIC_URL = `${NEW},${HOME}`;
process.env.GOOGLE_ORIGIN = HOME;
const [SESSION, NONCE] = [`${PRODUCT.name}_session`, `${PRODUCT.name}_google`];
const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
/** The origins Google's client lists: its button frame answers 403 for any other. */
const listedOnGoogle = new Set([HOME]);
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  if (url === CERTS) return new Response(JSON.stringify({ keys: [JWK] }), { headers: { "cache-control": "max-age=3600" } });
  if (url.startsWith("https://accounts.google.com/gsi/button?")) return new Response("", { status: listedOnGoogle.has(new URL(new Headers(init?.headers).get("referer")!).origin) ? 200 : 403 });
  return real(input, init);
}) as typeof fetch;

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
function googleToken(claims: Record<string, unknown>) {
  const body = `${b64({ alg: "RS256", kid: "k1", typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", aud: process.env.GOOGLE_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 600, email_verified: true, ...claims })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

const call = (d: Db, url: string, init: RequestInit & { cookie?: string } = {}) =>
  handle(new Request(url, { ...init, headers: { host: new URL(url).host, ...(init.cookie ? { cookie: init.cookie } : {}) } }), d);
const cookieIn = (res: Response, name: string) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? null;

async function member() {
  const d = await testDb();
  const mail = `p${randomBytes(5).toString("hex")}@acme.example`;
  const slug = `t-${randomBytes(6).toString("hex")}`;
  await createWorkspace(d, { slug, name: `Team ${slug}`, config: {}, members: [{ key: "dana", name: "Dana Reyes", emails: [mail], avatar: null }] });
  return { d, mail };
}

/** NEW's page, its press to HOME, HOME straight to Google's picker, Google's answer posted on HOME: HOME's redirect back. */
async function signInThroughHome(d: Db, mail: string, next = "/view/board") {
  const page = await (await call(d, `${NEW}/login?next=${encodeURIComponent(next)}`)).text();
  const relay = /<form method="get" action="([^"]+)"><input type="hidden" name="to" value="([^"]+)"><input type="hidden" name="next" value="([^"]+)">/.exec(page);
  assert.ok(relay, "NEW's Google press goes to HOME");
  assert.deepEqual(relay.slice(1), [`${HOME}/login/google/relay`, NEW, next]);
  assert.ok(!page.includes("g_id_signin"), "no Google button Google would refuse");
  const at = await call(d, `${HOME}/login/google/relay?${new URLSearchParams({ to: NEW, next })}`);
  const google = new URL(at.headers.get("location")!);
  assert.equal(`${google.origin}${google.pathname}`, "https://accounts.google.com/o/oauth2/v2/auth", "no second press: Google's picker at once");
  assert.equal(google.searchParams.get("redirect_uri"), `${HOME}/login/google`, "Google posts back to HOME");
  assert.ok(at.headers.getSetCookie().some((c) => c.startsWith(`${NONCE}=`) && c.includes("SameSite=None")), "the nonce survives Google's cross-site post");
  const nonce = google.searchParams.get("nonce")!;
  return call(d, `${HOME}/login/google`, { method: "POST", cookie: cookieIn(at, NONCE)!, body: new URLSearchParams({ id_token: googleToken({ nonce, email: mail, name: "Dana Reyes" }) }) });
}

describe("Google handed back from another origin of the app", () => {
  it("signs in on NEW once, from HOME, back where the browser was going", async () => {
    const { d, mail } = await member();
    const back = await signInThroughHome(d, mail);
    const to = new URL(back.headers.get("location")!);
    assert.equal(`${to.origin}${to.pathname}`, `${NEW}/login/handoff`);
    assert.equal(cookieIn(back, SESSION), null, "HOME itself is not signed in");
    const there = await call(d, to.href);
    assert.deepEqual([there.status, there.headers.get("location")], [303, "/view/board"]);
    assert.equal((await call(d, `${NEW}/view/board`, { cookie: cookieIn(there, SESSION)! })).status, 200);

    const again = await call(d, to.href);
    assert.equal(again.headers.get("location"), "/login?next=%2Fpipeline&error=expired", "used once");
    assert.equal(cookieIn(again, SESSION), null);
  });

  it("opens only on the origin it was made for, untouched, within its minute", async () => {
    const { d, mail } = await member();
    const t = new URL((await signInThroughHome(d, mail)).headers.get("location")!).searchParams.get("t")!;
    for (const origin of [HOME, OTHER]) {
      const res = await call(d, `${origin}/login/handoff?t=${encodeURIComponent(t)}`);
      assert.equal(cookieIn(res, SESSION), null, `refused on ${origin}`);
    }
    const [body, mac] = t.split(".");
    const forged = `${b64({ ...JSON.parse(Buffer.from(body!, "base64url").toString()), o: OTHER })}.${mac}`;
    assert.equal(cookieIn(await call(d, `${OTHER}/login/handoff?t=${forged}`), SESSION), null, "a changed ticket opens nothing");
    assert.ok(cookieIn(await call(d, `${NEW}/login/handoff?t=${encodeURIComponent(t)}`), SESSION), "still good on NEW: a refusal elsewhere spent nothing");

    const late = await issueLoginLink(d, mail, "/pipeline", Date.now() - 120_000, 60_000);
    assert.equal(cookieIn(await call(d, `${NEW}/login/handoff?t=${signed({ o: NEW, l: late, name: null }, 60_000)}`), SESSION), null, "a link past its minute");
    const live = await issueLoginLink(d, mail, "/pipeline", Date.now(), 60_000);
    assert.equal(cookieIn(await call(d, `${NEW}/login/handoff?t=${signed({ o: NEW, l: live, name: null }, 60_000, Date.now() - 61_000)}`), SESSION), null, "a ticket past its minute");
  });

  it("hands back to an origin of the app only", async () => {
    const { d } = await member();
    for (const to of [OTHER, HOME, "javascript:alert(1)", ""]) {
      const res = await call(d, `${HOME}/login/google/relay?${new URLSearchParams({ to, next: "/pipeline" })}`);
      assert.deepEqual([res.status, res.headers.get("location")], [303, "/login?next=%2Fpipeline"], `no button for ${to || "nothing"}`);
    }
  });

  it("ends by itself once Google lists the origin", async () => {
    const { d } = await member();
    listedOnGoogle.add(NEW);
    assert.equal(await googleHome(NEW, Date.now() + 3_600_000), null);
    const page = await (await call(d, `${NEW}/login`)).text();
    assert.ok(page.includes(`data-login_uri="${NEW}/login/google"`) && !page.includes("/login/google/relay"), "NEW draws its own button");
  });
});
