/**
 * THE HOSTED CONNECTOR, https://mcp.supacrm.ai/mcp: a Cloudflare Worker in front of the app. It is the OAuth 2.1
 * authorization server an assistant registers with (dynamic client registration, PKCE S256, refresh tokens; the grants
 * in KV, `@cloudflare/workers-oauth-provider`), and it forwards each MCP call to the app's own `/mcp`, as one member of
 * one workspace. Nothing about the book lives here: who may read what is the app's, on every call.
 *
 *   GET  /authorize    the assistant's sign-in: sent on to the app's consent page (Google or an email link there)
 *   GET  /callback     the app's answer: its one-use code traded, with the bridge secret, for that member's key
 *   POST /mcp          a JSON-RPC call, forwarded with the member's key
 *   POST /mail         the app's sign-in letters, sent from the product's own address (Cloudflare Email Sending)
 *   GET  /health
 *   cron, every 5 min  THE WATCH from outside the app: the app's `/health` (its database, schema, Redis, mail) and the
 *                      addresses in `WATCH_URLS` (the site); a letter to `ALERT_TO` when one stays down, once an hour
 *                      while it lasts, and one when it is back. The app watches this worker in turn (`/jobs/watch`).
 *
 * The consent is tied to the browser that started it: a random state, kept here an hour with the assistant's
 * request, and the same state in an httpOnly cookie of this host, one a sign-in (two assistants connected at once do
 * not overwrite each other); the callback takes it once. The code the app hands
 * back is bound to this worker's PKCE verifier, which never leaves it. A key the member revokes in the app ends the
 * grant: the next call answers 401 and the grant is removed, so the assistant signs in again.
 */
import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { challenge, registrationProblem } from "./edge.ts";

interface Mailer {
  send(m: { to: string; from: { email: string; name: string }; subject: string; text: string }): Promise<{ messageId: string }>;
}

interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
  EMAIL: Mailer;
  APP_BASE: string;
  MCP_ORIGIN: string;
  /** The app's OAuth client this worker is (registered once on the app, redirect `<MCP_ORIGIN>/callback`). */
  APP_CLIENT_ID: string;
  /** Secrets. */
  BRIDGE_SECRET: string;
  MAIL_SECRET: string;
  MAIL_FROM: string;
  MAIL_FROM_NAME: string;
  /** The watch: who is told, and what else is read beside the app's health (comma-separated). Neither set: no watch. */
  ALERT_TO?: string;
  WATCH_URLS?: string;
}

/**
 * What a call carries: the member's key on the app, and the grant's own user id (to end it). A personal key sent as is
 * (an assistant that cannot open a sign-in page) passes through with no grant: the app checks it on every call.
 */
interface Props { key: string; user: string | null }

const SCOPE = "book";
/** A first sign-in waits for an email and names a workspace: an hour, not the ten minutes of a click. */
const CONSENT_S = 3600;
const cookieName = (state: string) => `__Host-consent-${state.slice(0, 16)}`;
const HSTS = "max-age=63072000; includeSubDomains";

const hex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

/** Two secrets compared without telling how much of them matched. */
async function same(a: string | null, b: string): Promise<boolean> {
  if (!a || !b) return false;
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

const cookieOf = (req: Request, name: string) => {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
};

const page = (title: string, text: string, status: number) =>
  new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · supacrm</title></head><body style="font:16px/24px system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 16px;color:#141311;background:#fbfaf7"><h1 style="font-weight:500">${title}</h1><p>${text}</p></body></html>`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });

/** The assistant's request kept, and the browser sent to the app's consent page as this worker's client. */
async function authorize(req: Request, env: Env): Promise<Response> {
  let auth: AuthRequest;
  try {
    auth = await env.OAUTH_PROVIDER.parseAuthRequest(req);
  } catch (err) {
    return page("This sign-in link does not work", `Add the connector again from your assistant. (${String(err instanceof Error ? err.message : err).replace(/[<>&]/g, "")})`, 400);
  }
  const client = await env.OAUTH_PROVIDER.lookupClient(auth.clientId);
  if (!client) return page("This assistant is not registered", "Add the connector again from your assistant.", 400);
  const state = hex(32);
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await env.OAUTH_KV.put(`consent:${state}`, JSON.stringify({ auth, verifier, name: client.clientName ?? null }), { expirationTtl: CONSENT_S });
  const to = new URL("/oauth/authorize", env.APP_BASE);
  const q: Record<string, string> = {
    client_id: env.APP_CLIENT_ID,
    redirect_uri: `${env.MCP_ORIGIN}/callback`,
    response_type: "code",
    code_challenge: b64url(await sha256(verifier)),
    code_challenge_method: "S256",
    scope: SCOPE,
    state,
  };
  // The page names where the access goes: the name alone is whatever the client said.
  q.to = auth.redirectUri;
  if (client.clientName) q.for = client.clientName.slice(0, 80);
  for (const [k, v] of Object.entries(q)) to.searchParams.set(k, v);
  return new Response(null, { status: 302, headers: { location: to.toString(), "set-cookie": `${cookieName(state)}=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${CONSENT_S}`, "cache-control": "no-store" } });
}

/** The app's answer: its code traded for the member's key, then the grant made and the assistant called back. */
async function callback(req: Request, env: Env, url: URL): Promise<Response> {
  const state = url.searchParams.get("state");
  const again = "Go back to your assistant and press Connect again.";
  if (!state || !/^[0-9a-f]{64}$/.test(state) || cookieOf(req, cookieName(state)) !== state) return page("Start again from your assistant", `This sign-in was started in another browser, or already finished. ${again} If the email opens somewhere else, type its code on the page where you asked for it.`, 400);
  const held = await env.OAUTH_KV.get<{ auth: AuthRequest; verifier: string; name: string | null }>(`consent:${state}`, "json");
  await env.OAUTH_KV.delete(`consent:${state}`);
  if (!held) return page("Start again from your assistant", `This sign-in took more than an hour, or already finished. ${again}`, 400);
  const dropCookie = `${cookieName(state)}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
  const back = (params: Record<string, string>) => {
    const u = new URL(held.auth.redirectUri);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    if (held.auth.state) u.searchParams.set("state", held.auth.state);
    return new Response(null, { status: 302, headers: { location: u.toString(), "set-cookie": dropCookie } });
  };
  const code = url.searchParams.get("code");
  if (!code) return back({ error: url.searchParams.get("error") === "access_denied" ? "access_denied" : "server_error", error_description: "the person did not allow" });
  const res = await fetch(new URL("/oauth/bridge", env.APP_BASE), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-bridge-secret": env.BRIDGE_SECRET },
    body: new URLSearchParams({ client_id: env.APP_CLIENT_ID, code, redirect_uri: `${env.MCP_ORIGIN}/callback`, code_verifier: held.verifier, label: held.name ?? "An assistant" }),
  });
  if (!res.ok) return back({ error: "access_denied", error_description: "the sign-in did not hold: start again" });
  const grant = (await res.json()) as { key: string; member: string; slug: string };
  // Opaque: the library writes the grant's user id into every code and token it hands out, so it names nobody.
  const user = hex(16);
  const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
    request: held.auth,
    userId: user,
    scope: held.auth.scope.length ? held.auth.scope : [SCOPE],
    metadata: { workspace: grant.slug, member: grant.member },
    props: { key: grant.key, user } satisfies Props,
  });
  return new Response(null, { status: 302, headers: { location: redirectTo, "set-cookie": dropCookie } });
}

/** One MCP call, forwarded to the app as the grant's member. The app is stateless (no session, no stream): only POST is a call. */
async function mcp(req: Request, env: Env, ctx: ExecutionContext & { props: Props }): Promise<Response> {
  if (req.method !== "POST") return Response.json({ jsonrpc: "2.0", error: { code: -32000, message: "method not allowed: send JSON-RPC with POST" }, id: null }, { status: 405, headers: { allow: "POST" } });
  const p = ctx.props;
  const headers = new Headers({ authorization: `Bearer ${p.key}`, accept: req.headers.get("accept") ?? "application/json, text/event-stream" });
  for (const h of ["content-type", "mcp-protocol-version"]) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  const up = await fetch(new URL("/mcp", env.APP_BASE), { method: "POST", headers, body: await req.text() });
  if (up.status === 401) {
    // The key was revoked, or the member left the workspace: the grant ends here too. A personal key has no grant.
    const user = p.user;
    if (user) ctx.waitUntil(env.OAUTH_PROVIDER.listUserGrants(user).then((list) => Promise.all(list.items.map((g) => env.OAUTH_PROVIDER.revokeGrant(g.id, user)))).then(() => undefined));
    return new Response(JSON.stringify({ error: "invalid_token", error_description: user ? "this connection was revoked: sign in again" : "this key is unknown or revoked: sign in again" }), {
      status: 401,
      headers: { "content-type": "application/json", "www-authenticate": challenge(env.MCP_ORIGIN) },
    });
  }
  const out = new Headers();
  for (const h of ["content-type", "retry-after"]) {
    const v = up.headers.get(h);
    if (v) out.set(h, v);
  }
  out.set("cache-control", "no-store");
  return new Response(up.body, { status: up.status, headers: out });
}

const EMAIL = /^[^\s@<>()",;]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/i;

/** A sign-in letter from the app: one address, plain text, from the product's own address only. */
async function mail(req: Request, env: Env): Promise<Response> {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1] ?? null;
  if (!(await same(bearer, env.MAIL_SECRET))) return new Response(null, { status: 401 });
  let m: { to?: unknown; subject?: unknown; text?: unknown };
  try {
    m = await req.json();
  } catch {
    return Response.json({ ok: false, error: "json" }, { status: 400 });
  }
  if (typeof m.to !== "string" || !EMAIL.test(m.to) || typeof m.subject !== "string" || !m.subject || m.subject.length > 200 || /[\r\n]/.test(m.subject) || typeof m.text !== "string" || !m.text || m.text.length > 5000)
    return Response.json({ ok: false, error: "invalid" }, { status: 400 });
  try {
    const sent = await env.EMAIL.send({ to: m.to, from: { email: env.MAIL_FROM, name: env.MAIL_FROM_NAME }, subject: m.subject, text: m.text });
    return Response.json({ ok: true, id: sent.messageId });
  } catch (err) {
    console.error(`mail not sent: ${err}`);
    return Response.json({ ok: false, error: "not_sent" }, { status: 502 });
  }
}

const authHandler = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/authorize" && req.method === "GET") return authorize(req, env);
    if (url.pathname === "/callback" && req.method === "GET") return callback(req, env, url);
    if (url.pathname === "/mail" && req.method === "POST") return mail(req, env);
    if (url.pathname === "/health") return Response.json({ status: "ok", server: "supacrm-mcp" });
    if (url.pathname === "/") return Response.redirect("https://supacrm.ai/docs", 302);
    return new Response("Not found", { status: 404 });
  },
};

let provider: OAuthProvider<Env> | undefined;
const providerOf = (env: Env) =>
  (provider ??= new OAuthProvider<Env>({
    apiRoute: "/mcp",
    apiHandler: { fetch: mcp as never },
    defaultHandler: authHandler as never,
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/token",
    clientRegistrationEndpoint: "/register",
    scopesSupported: [SCOPE],
    resourceMetadata: { resource: `${env.MCP_ORIGIN}/mcp` },
    resolveExternalToken: async ({ token, env: e }) => (/^bk_[0-9a-f]{40}$/.test(token) ? { props: { key: token, user: null } satisfies Props, audience: `${e.MCP_ORIGIN}/mcp` } : null),
    refreshTokenTTL: undefined,
    clientRegistrationTTL: undefined,
  }));

/** Null when the address answers well (a health document must also say it is up), else what it said. */
async function reach(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "cache-control": "no-cache" } });
    const said = url.endsWith("/health") ? ((await res.json().catch(() => null)) as { status?: string; checks?: unknown } | null) : null;
    if (said && said.status !== "up") return `${url} says ${JSON.stringify(said.checks ?? said)}`;
    return res.ok ? null : `${url} answered ${res.status}`;
  } catch (err) {
    return `${url} did not answer (${(err as Error).message})`;
  }
}

async function watch(env: Env): Promise<void> {
  if (!env.ALERT_TO) return;
  const urls = [`${env.APP_BASE}/health`, ...(env.WATCH_URLS ?? "").split(",").map((u) => u.trim()).filter(Boolean)];
  const read = async () => (await Promise.all(urls.map(reach))).filter((r) => r !== null);
  let down = await read();
  // One lost request is not an outage: asked again before anybody is woken.
  if (down.length) {
    await new Promise((r) => setTimeout(r, 15_000));
    down = await read();
  }
  const letter = (subject: string, text: string) =>
    env.EMAIL.send({ to: env.ALERT_TO!, from: { email: env.MAIL_FROM, name: env.MAIL_FROM_NAME }, subject: `${env.MAIL_FROM_NAME}: ${subject}`, text }).catch((err) => console.error(`watch: letter not sent: ${err}`));
  const saidAt = Number(await env.OAUTH_KV.get("watch:down"));
  if (!down.length) {
    if (!saidAt) return;
    await env.OAUTH_KV.delete("watch:down");
    await letter("back up", `Everything watched answers again.\n\n${urls.join("\n")}`);
  } else if (!saidAt || Date.now() - saidAt > 3_600_000) {
    console.error(`watch: down: ${down.join("; ")}`);
    await env.OAUTH_KV.put("watch:down", String(Date.now()));
    await letter("down", `${down.join("\n")}\n\nRunbook: docs/runbook.md. Said again in an hour if it lasts.`);
  }
}

export default {
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(watch(env));
  },
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.protocol === "http:" && url.hostname !== "localhost") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }
    if (url.pathname === "/register" && req.method === "POST") {
      const raw = await req.text();
      const problem = registrationProblem(raw);
      if (problem) return Response.json({ error: "invalid_client_metadata", error_description: problem }, { status: 400, headers: { "access-control-allow-origin": "*", "strict-transport-security": HSTS } });
      req = new Request(req, { body: raw });
    }
    // RFC 9728 at the root too: a client that probes it before reading the 401's resource_metadata finds the one resource, /mcp.
    const asked = url.pathname === "/.well-known/oauth-protected-resource" ? new Request(new URL("/.well-known/oauth-protected-resource/mcp", url), req) : req;
    const res = await providerOf(env).fetch(asked, env, ctx);
    const out = new Response(res.body, res);
    out.headers.set("strict-transport-security", HSTS);
    return out;
  },
};
