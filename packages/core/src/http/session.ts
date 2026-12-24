import { createHmac, timingSafeEqual } from "node:crypto";
import type { Caller } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";

// A BROWSER'S SESSION: who it is (a workspace and a member, or a reader of the views), signed with the deployment's
// key and kept in one cookie for thirty days. Nothing is stored: the cookie is the session. The short tickets the
// sign-in pages hand a browser between two steps are signed the same way (`signed`, `opened`), each kind under its own
// purpose: a value opens the one door it was made for, and no other.
const COOKIE = `${PRODUCT.name}_session`;
const DAYS = 30;
/**
 * What a signed value is for. `session2`: the browser's session (the name changed on 24 December 2026, which ended
 * every session opened before it, v0.2.6); `embed`: the reader's session of a framed page; `pick`: one of the
 * workspaces of a proven email; `create`: a new workspace for a proven email.
 */
export type Purpose = "session3" | "embed2" | "pick" | "create";
const mac = (purpose: Purpose, body: string) => createHmac("sha256", `${purpose}:${process.env.SECRETS_KEY ?? ""}`).update(body).digest("base64url");

/** `<body>.<mac>`: a JSON value, its expiry (`x`, ms) inside, signed for one purpose. */
export function signed(purpose: Purpose, value: Record<string, unknown>, ms: number, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...value, x: now + ms })).toString("base64url");
  return `${body}.${mac(purpose, body)}`;
}

/** The value of a string `signed` for this purpose, whose signature holds and that has not expired; else null. */
export function opened<T>(purpose: Purpose, value: string | null | undefined, now = Date.now()): T | null {
  if (!process.env.SECRETS_KEY) return null;
  const [body, sig] = (value ?? "").split(".");
  if (!body || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(mac(purpose, body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { x: number };
  return s.x > now ? s : null;
}

const first = (header: string | null) => (header ?? "").split(",")[0]!.trim();
export const hostOf = (req: Request) => first(req.headers.get("x-forwarded-host") ?? req.headers.get("host"));

/**
 * A form posted by another site's page. It would act in this browser as its author chose: sign it into his account,
 * whose book the person then fills. A browser says where the page was (`Sec-Fetch-Site`); where it does not (an old
 * one, a copy over plain http), it names the page's origin, held against the host that was asked.
 */
export function fromElsewhere(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "cross-site" || site === "same-site";
  const origin = req.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host !== new URL(askedOrigin(req)).host;
}

/**
 * The address the caller typed: the host and scheme the request names (a proxy's `x-forwarded-*` first). Never
 * `req.url` alone: behind a published port or a proxy that is the address the server listens on (`localhost:3405`
 * inside its container), which no browser and no assistant can reach.
 */
export function askedOrigin(req: Request): string {
  const url = new URL(req.url);
  const scheme = first(req.headers.get("x-forwarded-proto"));
  try {
    return new URL(`${scheme === "http" || scheme === "https" ? scheme : url.protocol.slice(0, -1)}://${hostOf(req) || url.host}`).origin;
  } catch {
    return url.origin;
  }
}

/**
 * Every cookie here is written `Secure`. A browser keeps such a cookie over https and on localhost only, so on a copy
 * somebody reaches over plain http (a machine on their network, a server before its certificate) the sign-in would
 * answer and the next page would ask for it again. There the cookies go out without it. One place: the door (`handle`).
 */
export function cookiesOver(req: Request, res: Response): Response {
  const cookies = res.headers.getSetCookie();
  if (!cookies.length || askedOrigin(req).startsWith("https:")) return res;
  const headers = new Headers(res.headers);
  headers.delete("set-cookie");
  for (const c of cookies) headers.append("set-cookie", c.replace("; Secure", ""));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/** `google`: the member signed in with his Google account here, a person at a browser: only such a session approves an offer (`approve.ts`). */
export function sessionCookie(caller: Caller, now = Date.now(), google = false): string {
  return `${COOKIE}=${signed("session3", { w: caller.workspace, m: caller.member, ...(caller.from ? { f: caller.from } : {}), ...(google ? { g: 1 } : {}) }, DAYS * 86_400_000, now)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DAYS * 86_400}`;
}

/**
 * A READER'S SESSION INSIDE ANOTHER SITE'S PAGE (`/open?ticket=…&embed=1`): its own cookie, partitioned to the site
 * that frames the app (CHIPS), so it exists nowhere else and the browser's own session here is untouched. It only
 * reads, eight hours.
 */
const EMBED = `${COOKIE}_embed`;
const EMBED_HOURS = 8;
export function embedCookie(reader: Caller, now = Date.now()): string {
  return `${EMBED}=${signed("embed2", { w: reader.workspace, m: null, f: reader.from }, EMBED_HOURS * 3_600_000, now)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${EMBED_HOURS * 3600}`;
}

export const noCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;

export const cookieOf = (req: Request, name: string) => new RegExp(`(?:^|; )${name}=([^;]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;

/** `embed`: the reader's session of a framed page, which never names a member whatever its cookie says. Whether it still opens is `ctxOf`'s. */
export function sessionOf(req: Request, now = Date.now()): (Caller & { google: boolean; embed: boolean }) | null {
  const s = opened<{ w: string; m: string | null; f?: string; g?: 1; x: number }>("session3", cookieOf(req, COOKIE), now);
  if (s) return { workspace: s.w, member: s.m, from: s.f, google: s.g === 1, embed: false };
  const e = opened<{ w: string; f: string; x: number }>("embed2", cookieOf(req, EMBED), now);
  return e ? { workspace: e.w, member: null, from: e.f, google: false, embed: true } : null;
}

/** The session of a cookie header read outside a request (a Next page). */
export const sessionOfCookie = (cookie: string | null) => sessionOf(new Request("http://local/", { headers: cookie ? { cookie } : {} }));
