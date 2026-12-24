/**
 * THE CONNECTOR'S OAUTH 2.1 AT THE DOOR: the two metadata documents a client reads first (RFC 9728 for the protected
 * resource `/mcp`, RFC 8414 for this authorization server), dynamic registration (RFC 7591), the consent step, the
 * token and revoke endpoints; the store is `@gtmsync/db` `oauth.ts`. Who allows: the member this browser is signed in as
 * (Continue with Google or an email link on this page signs in and comes back here, `login.ts`), else a personal key
 * typed on the page. The hosted connector (`apps/mcp`) is one more client, which trades its code at `/oauth/bridge`.
 */
import { timingSafeEqual } from "node:crypto";
import { createKey, issueOAuthCode, issueOAuthTokens, OAUTH_SCOPE, oauthClient, oauthClientAuthenticates, redeemOAuthCode, refreshOAuthTokens, registerOAuthClient, revokeOAuthToken, verifyKey, workspace } from "@gtmsync/db";
import type { Db, Tokens } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";
import { publicOrigins } from "../config.ts";
import { googleButton } from "./google.ts";
import { ctxOf } from "./app.ts";
import { emailForm, signupOpen } from "./login.ts";
import { mailOn } from "./mail.ts";
import { askedOrigin, hostOf, sessionCookie, sessionOf } from "./session.ts";
import { esc, pairOf, shell } from "./pages.ts";

/**
 * The origin a request is answered as: the one of `PUBLIC_URL`'s addresses it arrived on (each is its own OAuth
 * resource and issuer, so a connector added under either address keeps working), else the first; with none set, the
 * address the caller typed.
 */
export function originOf(req: Request): string {
  const all = publicOrigins();
  if (!all.length) return askedOrigin(req);
  const host = hostOf(req);
  return all.find((o) => new URL(o).host === host) ?? all[0]!;
}
/**
 * The origin a MAILED link carries. A letter is read by somebody else than the caller, so its address never comes from
 * a header the caller wrote: one of `PUBLIC_URL`'s, else the address the server itself listens on.
 */
export const mailedOrigin = (req: Request): string => (publicOrigins().length ? originOf(req) : new URL(req.url).origin);
export const resourceOf = (origin: string) => `${origin}/mcp`;

export const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "authorization, content-type, mcp-protocol-version" };
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const cjson = (body: unknown, status = 200, headers: Record<string, string> = {}) => json(body, status, { ...CORS, ...headers });
const oauthError = (status: number, error: string, description: string) => cjson({ error, error_description: description }, status);
const seeOther = (location: string, headers: Record<string, string> = {}) => new Response(null, { status: 303, headers: { location, ...headers } });

/** What a 401 on `/mcp` says, so a client finds where to sign in (RFC 9728 5.1). */
export const challenge = (origin: string) => `Bearer realm="${PRODUCT.name}", resource_metadata="${origin}/.well-known/oauth-protected-resource"`;

const protectedResource = (origin: string) => ({ resource: resourceOf(origin), authorization_servers: [origin], scopes_supported: [OAUTH_SCOPE], bearer_methods_supported: ["header"], resource_name: PRODUCT.title });
const authorizationServer = (origin: string) => ({
  issuer: origin,
  authorization_endpoint: `${origin}/oauth/authorize`,
  token_endpoint: `${origin}/oauth/token`,
  registration_endpoint: `${origin}/oauth/register`,
  revocation_endpoint: `${origin}/oauth/revoke`,
  scopes_supported: [OAUTH_SCOPE],
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
  revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
});

/** A redirect a client may register: https anywhere, http only back to this machine (a desktop client's loopback). */
function redirectAllowed(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:") return u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]";
    // A native app's own scheme (claude://, cursor://): never a script.
    return /^[a-z][a-z0-9+.-]*:$/.test(u.protocol) && !["javascript:", "data:", "file:", "vbscript:"].includes(u.protocol);
  } catch {
    return false;
  }
}

function clientCredentials(req: Request, form: URLSearchParams): { id: string | null; secret: string | null } {
  const basic = /^Basic\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "");
  if (basic) {
    const [id, secret] = Buffer.from(basic[1]!, "base64").toString("utf8").split(":");
    return { id: id ? decodeURIComponent(id) : null, secret: secret ? decodeURIComponent(secret) : null };
  }
  return { id: form.get("client_id"), secret: form.get("client_secret") };
}

/** The body of a token or revoke request: a form, as RFC 6749 says; JSON is read too (some clients send it). */
async function formOf(req: Request): Promise<URLSearchParams> {
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    try {
      return new URLSearchParams(Object.entries((await req.json()) as Record<string, unknown>).filter(([, v]) => typeof v === "string") as [string, string][]);
    } catch {
      return new URLSearchParams();
    }
  }
  return new URLSearchParams(await req.text());
}

async function register(d: Db, req: Request) {
  let b: Record<string, unknown>;
  try {
    b = (await req.json()) as Record<string, unknown>;
  } catch {
    return oauthError(400, "invalid_client_metadata", "the body is a JSON object");
  }
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (!uris.length || uris.length > 10) return oauthError(400, "invalid_redirect_uri", "redirect_uris: one to ten addresses");
  if (uris.some((u) => !redirectAllowed(u) || u.length > 2_000)) return oauthError(400, "invalid_redirect_uri", "a redirect is https, or http to this machine");
  const method = typeof b.token_endpoint_auth_method === "string" ? b.token_endpoint_auth_method : "none";
  if (!["none", "client_secret_post", "client_secret_basic"].includes(method)) return oauthError(400, "invalid_client_metadata", "token_endpoint_auth_method: none, client_secret_post or client_secret_basic");
  const grants = Array.isArray(b.grant_types) ? b.grant_types : ["authorization_code", "refresh_token"];
  if (grants.some((g) => g !== "authorization_code" && g !== "refresh_token")) return oauthError(400, "invalid_client_metadata", "grant_types: authorization_code, refresh_token");
  const name = (typeof b.client_name === "string" && b.client_name.trim() ? b.client_name.trim() : NO_NAME).slice(0, 80);
  const client = await registerOAuthClient(d, { name, redirectUris: uris, confidential: method !== "none" });
  return cjson({ client_id: client.id, ...(client.secret ? { client_secret: client.secret, client_secret_expires_at: 0 } : {}), client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: method }, 201);
}

async function token(d: Db, req: Request) {
  const form = await formOf(req);
  const client = clientCredentials(req, form);
  if (!client.id || !(await oauthClientAuthenticates(d, client.id, client.secret))) return oauthError(401, "invalid_client", "unknown client, or its secret does not match");
  const answer = (t: Tokens) => cjson({ access_token: t.accessToken, token_type: "Bearer", expires_in: t.expiresIn, refresh_token: t.refreshToken, scope: t.scope }, 200, { pragma: "no-cache" });
  const grant = form.get("grant_type");
  if (grant === "authorization_code") {
    const [code, redirectUri, verifier] = [form.get("code"), form.get("redirect_uri"), form.get("code_verifier")];
    if (!code || !redirectUri || !verifier) return oauthError(400, "invalid_request", "code, redirect_uri and code_verifier are required");
    const g = await redeemOAuthCode(d, { code, clientId: client.id, redirectUri, codeVerifier: verifier });
    return g ? answer(await issueOAuthTokens(d, g)) : oauthError(400, "invalid_grant", "the code is unknown, used, expired, or its verifier does not match");
  }
  if (grant === "refresh_token") {
    const refresh = form.get("refresh_token");
    if (!refresh) return oauthError(400, "invalid_request", "refresh_token is required");
    const t = await refreshOAuthTokens(d, { refreshToken: refresh, clientId: client.id });
    return t ? answer(t) : oauthError(400, "invalid_grant", "the refresh token is unknown, used, expired or revoked");
  }
  return oauthError(400, "unsupported_grant_type", "grant_type: authorization_code or refresh_token");
}

async function revoke(d: Db, req: Request) {
  const form = await formOf(req);
  const client = clientCredentials(req, form);
  if (!client.id || !(await oauthClientAuthenticates(d, client.id, client.secret))) return oauthError(401, "invalid_client", "unknown client, or its secret does not match");
  const t = form.get("token");
  if (!t) return oauthError(400, "invalid_request", "token is required");
  await revokeOAuthToken(d, t, client.id);
  return cjson({});
}

type Ask = { clientId: string; clientName: string; redirectUri: string; goesTo: string | null; codeChallenge: string; state: string | null; resource: string };
type Read = { ok: true; ask: Ask } | { ok: false; show: string } | { ok: false; redirect: string };

const back = (redirectUri: string, params: Record<string, string | null>) => {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== null) u.searchParams.set(k, v);
  return u.toString();
};

/** An authorization request read and checked: the page shows it, the form's action checks it again. */
async function readAuthorize(d: Db, p: Record<string, string | undefined>, origin: string): Promise<Read> {
  if (!p.client_id) return { ok: false, show: "This link doesn\u2019t say which assistant is asking. Add the connector again from your assistant." };
  const client = await oauthClient(d, p.client_id);
  if (!client) return { ok: false, show: "We don\u2019t know this assistant yet. Add the connector again from it, and you\u2019ll land back here." };
  const redirectUri = p.redirect_uri ?? (client.redirectUris.length === 1 ? client.redirectUris[0]! : undefined);
  if (!redirectUri || !client.redirectUris.includes(redirectUri)) return { ok: false, show: "This link would send you to an address the assistant never registered, so we stopped. Add the connector again from your assistant." };
  const state = p.state ?? null;
  const fail = (error: string, description: string): Read => ({ ok: false, redirect: back(redirectUri, { error, error_description: description, state }) });
  if (p.response_type !== "code") return fail("unsupported_response_type", "response_type must be code");
  if (!p.code_challenge || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge)) return fail("invalid_request", "a PKCE code_challenge (S256) is required");
  if ((p.code_challenge_method ?? "plain") !== "S256") return fail("invalid_request", "code_challenge_method must be S256");
  if ((p.scope ?? OAUTH_SCOPE).split(/\s+/).filter(Boolean).some((s) => s !== OAUTH_SCOPE)) return fail("invalid_scope", `the one scope is ${OAUTH_SCOPE}`);
  const resource = resourceOf(origin);
  if (p.resource && p.resource.replace(/\/$/, "") !== resource && p.resource.replace(/\/$/, "") !== origin) return fail("invalid_target", `the resource is ${resource}`);
  // The hosted connector's own client names the assistant it signs in for (`for`, display only).
  const clientName = p.for && client.id === bridgeClient() ? p.for.trim().slice(0, 80) || client.name : client.name;
  // Its own callback is not where the access ends up: it says that address too (`to`), and the page shows it.
  const goesTo = client.id === bridgeClient() ? p.to ?? null : redirectUri;
  return { ok: true, ask: { clientId: client.id, clientName, redirectUri, goesTo, codeChallenge: p.code_challenge, state, resource } };
}

/**
 * Where the access goes, in words. Any client may register under any name, so the address is the one thing on the page an
 * impostor cannot choose freely. Only a web address has a host: `evil://claude.ai/cb` opens whichever app holds `evil:`,
 * so any other scheme is shown whole.
 */
function whereLine(goesTo: string | null): string {
  let where = "an address we could not read";
  try {
    const u = new URL(goesTo ?? "");
    const web = u.protocol === "https:" || u.protocol === "http:";
    where = !web ? `an app on this device, ${u.href.slice(0, 120)}` : ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ? "an app on this computer" : u.hostname;
  } catch {}
  return `<p style="overflow-wrap:anywhere">Access goes to <b>${esc(where)}</b>. Any app can pick any name: if you did not just ask for this, press Cancel.</p>`;
}

/** The name of a client that registered without one. */
const NO_NAME = "An assistant";

const ERRORS: Record<string, string> = { changed: "This browser signed in as somebody else since the page opened, so nothing was allowed. Read who this is, then press Allow.", key: "That isn\u2019t a personal key. Yours starts with bk_.", signed_out: "Sign in first, then press Allow." };

/** The browser's session, when it still opens: a cookie made from a key since revoked allows no app (`ctxOf`). */
async function signedIn(d: Db, req: Request) {
  const who = sessionOf(req);
  return who && (await ctxOf(d, who)) ? who : null;
}

async function authorizePage(d: Db, req: Request, url: URL) {
  const p = Object.fromEntries(url.searchParams);
  const read = await readAuthorize(d, p, originOf(req));
  if (!read.ok) return "redirect" in read ? seeOther(read.redirect) : shell("Nothing to allow", `<h1>Nothing to <em>allow.</em></h1><p>${esc(read.show)}</p>`, 400);
  const who = await signedIn(d, req);
  const w = who?.member ? await workspace(d, who.workspace) : null;
  const me = w?.members.find((m) => m.key === who!.member);
  const fields = Object.entries(p).filter(([k]) => k !== "error" && k !== "as");
  const hidden = fields.map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
  const here = `/oauth/authorize?${new URLSearchParams(fields)}`;
  const name = esc(read.ask.clientName);
  // The owner's line, in the name of the assistant asking; one that gave no name is "your assistant".
  const title = `<h1>Give ${read.ask.clientName === NO_NAME ? "your assistant" : name} <em style="display:inline-block">a memory for people.</em></h1>`;
  // What the assistant gets, in a person's words: no tool name, no address.
  const what = `<ul class="can"><li><i>✓</i><span><b>Knows your people</b>: who they are, and what was said</span></li><li><i>✓</i><span><b>Takes notes as you</b>: every line signed with your name</span></li><li class="not"><i>✕</i><span><b>Never writes to anyone</b>: you send, it remembers</span></li></ul>`;
  const where = whereLine(read.ask.goesTo);
  const pair = pairOf(read.ask.clientName === NO_NAME ? "Your AI" : name);
  const refused = p.error ? `<p class="err" role="alert">${esc(ERRORS[p.error] ?? "That didn\u2019t go through. Try again.")}</p>` : "";
  if (me && w)
    // Signed in (Google or a key, here or on the board): who is allowing, and Allow is the one click that grants.
    return shell(
      `Allow ${read.ask.clientName}`,
      `${title}<p>One click, and ${name} acts as <b>${esc(me.name)}</b> in ${esc(w.name)}.</p>${what}${where}${refused}
<form method="post" action="/oauth/authorize/answer">${hidden}<input type="hidden" name="as" value="${esc(`${who!.workspace}:${me.key}`)}">
<p><button name="answer" value="allow">Allow ${name}</button> <button name="answer" value="deny" class="quiet">Cancel</button></p></form>
<div class="who"><span aria-hidden="true">${esc(me.name.slice(0, 1).toUpperCase())}</span><span><b>${esc(me.name)}</b>${esc(w.name)}</span><form method="post" action="/sign-out"><input type="hidden" name="next" value="${esc(here)}"><button class="link">Not you?</button></form></div>`,
      200,
      {},
      pair,
    );
  // Signed out: Continue with Google signs this browser in only, and brings it back to this page, signed in; a
  // personal key typed here signs in and allows at once.
  const google = googleButton(req, here);
  const key = `<form method="post" action="/oauth/authorize/answer">${hidden}
<label>Your personal key<input name="key" type="password" autocomplete="off" placeholder="bk_…" required></label>
<p><button name="answer" value="allow"${google ? ` class="quiet"` : ""}>Allow ${name}</button></p>
</form>`;
  // The ways in come first: on a phone the button is on the first screen, and what is granted is read before Allow.
  return shell(
    `Let ${read.ask.clientName} use ${PRODUCT.title}`,
    `${title}<p>Sign in, press Allow, and ${name} knows everyone you talk to.${signupOpen() ? " No account yet? Signing in makes one, free." : ""}</p>${refused}
${google ? google.html : ""}${emailForm(here, !google)}${what}${where}<form method="post" action="/oauth/authorize/answer">${hidden}<p><button name="answer" value="deny" class="quiet">Cancel</button></p></form>${google || mailOn() ? `<details class="key"${p.error === "key" ? " open" : ""}><summary>Allow with a personal key instead</summary>${key}</details>` : key}`,
    200,
    google ? { "set-cookie": google.cookie } : {},
    pair,
  );
}

async function authorizeAnswer(d: Db, req: Request) {
  const form = new URLSearchParams(await req.text());
  const p = Object.fromEntries([...form.entries()].filter(([k]) => k !== "key" && k !== "answer" && k !== "as"));
  const origin = originOf(req);
  const read = await readAuthorize(d, p, origin);
  if (!read.ok) return "redirect" in read ? seeOther(read.redirect) : new Response(read.show, { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  const { ask } = read;
  if (form.get("answer") === "deny") return seeOther(back(ask.redirectUri, { error: "access_denied", error_description: "the person declined", state: ask.state }));
  const page = (error: string) => {
    const again = new URL(`${origin}/oauth/authorize`);
    for (const [k, v] of Object.entries(p)) again.searchParams.set(k, v);
    again.searchParams.set("error", error);
    return seeOther(again.toString());
  };
  // A typed key first; else the member this browser is signed in as (the cookie is read here again: SameSite=Lax
  // keeps it off another site's form).
  const key = form.get("key")?.trim();
  const who = key ? await verifyKey(d, key) : await signedIn(d, req);
  if (!who?.member) return page(key ? "key" : "signed_out");
  // Allow grants what the page showed: another tab may have changed who this browser is.
  const shown = form.get("as");
  if (!key && shown !== null && shown !== `${who.workspace}:${who.member}`) return page("changed");
  const code = await issueOAuthCode(d, { clientId: ask.clientId, workspace: who.workspace, member: who.member, redirectUri: ask.redirectUri, codeChallenge: ask.codeChallenge, resource: ask.resource });
  // A key typed here also signs this browser in: the next connector is one click.
  return seeOther(back(ask.redirectUri, { code, state: ask.state }), key ? { "set-cookie": sessionCookie(who) } : {});
}

/** The hosted connector's client on this app (`apps/mcp`), and the secret it trades a code with. */
const bridgeClient = () => process.env.MCP_BRIDGE_CLIENT ?? "";

/**
 * THE HOSTED CONNECTOR'S TRADE (`apps/mcp`): the worker that is the OAuth server of its own address sends the person to
 * the consent page above as its client, then trades the one-use code (its PKCE verifier, the bridge secret) for a
 * personal key of the member who allowed: the key its grant acts with, listed and revocable in Settings like any.
 */
async function bridge(d: Db, req: Request) {
  const secret = process.env.MCP_BRIDGE_SECRET ?? "";
  const sent = Buffer.from(req.headers.get("x-bridge-secret") ?? "");
  if (!secret || !bridgeClient() || sent.length !== Buffer.byteLength(secret) || !timingSafeEqual(sent, Buffer.from(secret))) return oauthError(401, "invalid_client", "not the connector");
  const form = await formOf(req);
  const [clientId, code, redirectUri, verifier] = [form.get("client_id"), form.get("code"), form.get("redirect_uri"), form.get("code_verifier")];
  if (clientId !== bridgeClient() || !code || !redirectUri || !verifier) return oauthError(400, "invalid_request", "client_id, code, redirect_uri and code_verifier are required");
  const g = await redeemOAuthCode(d, { code, clientId, redirectUri, codeVerifier: verifier });
  const w = g ? await workspace(d, g.workspace) : null;
  if (!g || !w) return oauthError(400, "invalid_grant", "the code is unknown, used, expired, or its verifier does not match");
  const label = `Assistant: ${(form.get("label") ?? "").trim().slice(0, 60) || "connector"}`;
  return json({ key: await createKey(d, g.workspace, g.member, label), workspace: g.workspace, slug: w.slug, member: g.member });
}

/** Every OAuth address; null when the path is not one. */
export async function oauth(d: Db, req: Request, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const get = req.method === "GET" || req.method === "HEAD";
  if (path.startsWith("/.well-known/oauth-protected-resource")) return cjson(protectedResource(originOf(req)), 200, { "cache-control": "public, max-age=3600" });
  if (path.startsWith("/.well-known/oauth-authorization-server")) return cjson(authorizationServer(originOf(req)), 200, { "cache-control": "public, max-age=3600" });
  if (path === "/oauth/authorize" && get) return authorizePage(d, req, url);
  if (req.method !== "POST") return null;
  if (path === "/oauth/register") return register(d, req);
  if (path === "/oauth/token") return token(d, req);
  if (path === "/oauth/revoke") return revoke(d, req);
  if (path === "/oauth/authorize/answer") return authorizeAnswer(d, req);
  if (path === "/oauth/bridge") return bridge(d, req);
  return null;
}
