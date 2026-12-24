import { createHmac, timingSafeEqual } from "node:crypto";
import type { Caller } from "@gtmsync/db";
import { PRODUCT } from "@gtmsync/rules/product";

// A BROWSER'S SESSION: who it is (a workspace and a member, or a reader of the views), signed with the deployment's
// key and kept in one cookie for thirty days. Nothing is stored: the cookie is the session. The same signature makes
// the short tickets the sign-in pages hand a browser between two steps (`signed`, `opened`).
const COOKIE = `${PRODUCT.name}_session`;
const DAYS = 30;
// `session2`: the name changed on 24 December 2026, which ended every session opened before it (v0.2.6).
const mac = (body: string) => createHmac("sha256", `session2:${process.env.SECRETS_KEY ?? ""}`).update(body).digest("base64url");

/** `<body>.<mac>`: a JSON value, its expiry (`x`, ms) inside, signed. */
export function signed(value: Record<string, unknown>, ms: number, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...value, x: now + ms })).toString("base64url");
  return `${body}.${mac(body)}`;
}

/** The value of a `signed` string whose signature holds and that has not expired; else null. */
export function opened<T>(value: string | null | undefined, now = Date.now()): T | null {
  if (!process.env.SECRETS_KEY) return null;
  const [body, sig] = (value ?? "").split(".");
  if (!body || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(mac(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { x: number };
  return s.x > now ? s : null;
}

const first = (header: string | null) => (header ?? "").split(",")[0]!.trim();
export const hostOf = (req: Request) => first(req.headers.get("x-forwarded-host") ?? req.headers.get("host"));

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
  return `${COOKIE}=${signed({ w: caller.workspace, m: caller.member, ...(google ? { g: 1 } : {}) }, DAYS * 86_400_000, now)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DAYS * 86_400}`;
}

/**
 * A READER'S SESSION INSIDE ANOTHER SITE'S PAGE (`/open?ticket=…&embed=1`): its own cookie, partitioned to the site
 * that frames the app (CHIPS), so it exists nowhere else and the browser's own session here is untouched. It only
 * reads, eight hours.
 */
const EMBED = `${COOKIE}_embed`;
const EMBED_HOURS = 8;
export function embedCookie(workspace: string, now = Date.now()): string {
  return `${EMBED}=${signed({ w: workspace, m: null }, EMBED_HOURS * 3_600_000, now)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${EMBED_HOURS * 3600}`;
}

export const noCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;

export const cookieOf = (req: Request, name: string) => new RegExp(`(?:^|; )${name}=([^;]+)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;

/** `embed`: the reader's session of a framed page, which never names a member whatever its cookie says. */
export function sessionOf(req: Request, now = Date.now()): (Caller & { google: boolean; embed: boolean }) | null {
  const s = opened<{ w: string; m: string | null; g?: 1 }>(cookieOf(req, COOKIE), now);
  if (s) return { workspace: s.w, member: s.m, google: s.g === 1, embed: false };
  const e = opened<{ w: string }>(cookieOf(req, EMBED), now);
  return e ? { workspace: e.w, member: null, google: false, embed: true } : null;
}

/** The session of a cookie header read outside a request (a Next page). */
export const sessionOfCookie = (cookie: string | null) => sessionOf(new Request("http://local/", { headers: cookie ? { cookie } : {} }));
