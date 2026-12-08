/**
 * SIGN IN WITH GOOGLE: Google Identity Services' ID-token
 * flow, the "Continue with Google" button and One Tap. The page here is server-rendered, so Google's own HTML API
 * draws them (no script of ours): in a popup, then Google's library posts the signed ID token (a JWT, `credential`)
 * from this page to `/login/google`. It is checked here and nowhere else: RS256 under one of Google's published keys,
 * issued by Google, for this app's client (`GOOGLE_CLIENT_ID`), not expired, its email verified by Google, and minted
 * for this browser: its `nonce` is the one the page asked Google with, whose hash this browser keeps in an httpOnly
 * cookie (with the address to go back to). Nothing is drawn without a client id: the key stays the way in.
 */
import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKeyInput } from "node:crypto";
import { PRODUCT } from "@gtmsync/rules/product";
import { publicOrigins } from "../config.ts";
import { esc } from "./pages.ts";
import { cookieOf } from "./session.ts";

const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS: Record<string, true> = { "accounts.google.com": true, "https://accounts.google.com": true };
/** This browser's nonce and where it goes back to: 10 minutes, the sign-in's own path only. */
const NONCE_COOKIE = `${PRODUCT.name}_google`;
const NONCE_S = 600;
/** A token a few seconds out on the clock of either side is still taken. */
const SKEW_S = 60;

type Jwk = JsonWebKeyInput["key"] & { kid?: string };
let certs: { keys: Jwk[]; until: number } | null = null;

const googleClientId = () => process.env.GOOGLE_CLIENT_ID ?? "";

/** Google's signing keys, kept as long as Google's own cache header says. */
async function googleKeys(): Promise<Jwk[]> {
  const now = Date.now();
  if (certs && certs.until > now) return certs.keys;
  const r = await fetch(CERTS, { cache: "no-store" });
  if (!r.ok) throw new Error(`google certs: ${r.status}`);
  const maxAge = Number(/max-age=(\d+)/.exec(r.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  certs = { keys: ((await r.json()) as { keys: Jwk[] }).keys, until: now + maxAge * 1000 };
  return certs.keys;
}

const part = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString("utf8")) as Record<string, unknown>;

/** What the cookie keeps of a nonce: its hash, so the cookie alone never answers Google's check. */
const nonceHash = (nonce: string) => createHash("sha256").update(nonce).digest("base64url");

type GoogleId = { email: string; name: string | null };

/** The verified email (and name) a Google ID token names, or null when anything does not hold. Pure apart from `keys`. */
export function readGoogleToken(token: string, o: { clientId: string; nonce: string | null; keys: Jwk[]; now?: number }): GoogleId | null {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s || !o.clientId || !o.nonce) return null;
  let head: Record<string, unknown>;
  let claims: Record<string, unknown>;
  try {
    head = part(h);
    claims = part(p);
  } catch {
    return null;
  }
  if (head.alg !== "RS256") return null;
  const jwk = o.keys.find((k) => k.kid === head.kid);
  if (!jwk) return null;
  if (!verify("RSA-SHA256", Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(s, "base64url"))) return null;
  const now = Math.floor((o.now ?? Date.now()) / 1000);
  if (!Object.hasOwn(ISSUERS, String(claims.iss))) return null;
  if (claims.aud !== o.clientId) return null;
  if (typeof claims.exp !== "number" || claims.exp + SKEW_S < now) return null;
  if (claims.email_verified !== true || typeof claims.email !== "string") return null;
  if (typeof claims.nonce !== "string") return null;
  const want = Buffer.from(o.nonce);
  const got = Buffer.from(nonceHash(claims.nonce));
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { email: claims.email.trim().toLowerCase(), name: typeof claims.name === "string" && claims.name.trim() ? claims.name.trim() : null };
}

/**
 * THE ORIGIN GOOGLE DRAWS ITS BUTTON FOR. Google's library refuses a page whose origin the OAuth client does not list
 * (its button frame answers 403). While a domain of the app is not listed yet, its pages send the browser to sign in
 * on the one that is (`GOOGLE_ORIGIN`, a `PUBLIC_URL` origin), which hands the sign-in back (`login.ts`, `/login/handoff`).
 * Google's own answer decides, asked once per origin every ten minutes: the bounce ends by itself the moment the
 * origin is listed. Null when this page's origin signs in on itself.
 */
const GSI_BUTTON = "https://accounts.google.com/gsi/button";
const HOME_CHECK_MS = 600_000;
const listed = new Map<string, { ok: boolean; until: number }>();

export async function googleHome(origin: string, now = Date.now()): Promise<string | null> {
  const home = (process.env.GOOGLE_ORIGIN ?? "").trim().replace(/\/$/, "");
  const all = publicOrigins();
  if (!home || home === origin || !googleClientId() || !all.includes(home) || !all.includes(origin)) return null;
  let seen = listed.get(origin);
  if (!seen || seen.until <= now) {
    let ok = true;
    try {
      // The button frame's own request: 403 for an origin the client does not list, 200 for one it does.
      const r = await fetch(`${GSI_BUTTON}?${new URLSearchParams({ client_id: googleClientId(), type: "standard", iframe_id: "gsi_check", as: "check" })}`, { headers: { referer: `${origin}/login` }, redirect: "manual" });
      ok = r.status !== 403;
    } catch {
      // Google not reached: the page draws its own button, as it would with the origin listed.
    }
    seen = { ok, until: now + HOME_CHECK_MS };
    listed.set(origin, seen);
  }
  return seen.ok ? null : home;
}

/**
 * Google's button and One Tap for a page, and the cookie the page's response sets: a new nonce's hash, `next`, where
 * the browser goes once signed in, and `back`, the app's origin the sign-in is handed back to when it came from there.
 * Google posts back to the page's own host (not `PUBLIC_URL`): the nonce cookie is that host's, so each domain the app
 * answers on signs in on itself, or, while Google does not list it, through `googleHome` (then the page draws a press
 * to go there, and its cookie only drops a nonce). Null without a client id.
 */
export async function googleButton(req: Request, next: string, back: string | null = null): Promise<{ html: string; cookie: string } | null> {
  const clientId = googleClientId();
  if (!clientId) return null;
  const here = new URL(req.url).origin;
  const home = back ? null : await googleHome(here);
  if (home)
    return {
      html: `<form method="get" action="${esc(`${home}/login/google/relay`)}"><input type="hidden" name="to" value="${esc(here)}"><input type="hidden" name="next" value="${esc(next)}"><p><button>Continue with Google</button></p></form>`,
      cookie: noNonce,
    };
  const nonce = randomBytes(24).toString("base64url");
  const cookie = nonceCookie(nonce, next, back, "Lax");
  // `hl=en`, `data-locale="en"`: Google's words follow the page, never the browser's language. Never signed in
  // without a tap: `auto_select` is off.
  const html = `<script src="https://accounts.google.com/gsi/client?hl=en" async></script>
<div id="g_id_onload" data-client_id="${esc(clientId)}" data-login_uri="${esc(`${here}/login/google`)}" data-nonce="${nonce}" data-ux_mode="popup" data-context="signin" data-auto_prompt="true" data-auto_select="false" data-itp_support="true" data-use_fedcm_for_prompt="true" data-use_fedcm_for_button="true" data-cancel_on_tap_outside="false"></div>
<div class="google"><div class="g_id_signin wide" data-type="standard" data-theme="filled_black" data-size="large" data-text="continue_with" data-shape="rectangular" data-logo_alignment="center" data-locale="en" data-width="320"></div><div class="g_id_signin narrow" data-type="standard" data-theme="filled_black" data-size="large" data-text="continue_with" data-shape="rectangular" data-logo_alignment="center" data-locale="en" data-width="280"></div></div>`;
  return { html, cookie };
}

/** The nonce cookie: its hash, `next`, and `back` when the sign-in is handed back to another origin of the app. */
const nonceCookie = (nonce: string, next: string, back: string | null, site: "Lax" | "None") =>
  `${NONCE_COOKIE}=${nonceHash(nonce)}.${Buffer.from(next).toString("base64url")}${back ? `.${Buffer.from(back).toString("base64url")}` : ""}; HttpOnly; Secure; SameSite=${site}; Path=/login; Max-Age=${NONCE_S}`;

/**
 * Google's own account picker for a browser relayed from an origin Google does not list (`googleHome`): no second
 * button on this origin. Google posts the ID token (`id_token`) straight back to this origin's `/login/google`, a
 * redirect address the client lists, from Google's site: the nonce cookie must cross sites (SameSite=None).
 */
export function googleRedirect(req: Request, next: string, back: string): { location: string; cookie: string } | null {
  const clientId = googleClientId();
  if (!clientId) return null;
  const nonce = randomBytes(24).toString("base64url");
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: `${new URL(req.url).origin}/login/google`, response_type: "id_token", response_mode: "form_post", scope: "openid email profile", nonce, prompt: "select_account" });
  return { location: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, cookie: nonceCookie(nonce, next, back, "None") };
}

/** The Google identity a posted `credential` proves for this browser, where it goes next and the origin it is handed back to (null: here); the nonce is used once. */
export async function googleSignIn(req: Request, credential: string | null): Promise<{ id: GoogleId | null; next: string | null; back: string | null }> {
  const [nonce, next, to] = (cookieOf(req, NONCE_COOKIE) ?? "").split(".");
  const path = next ? Buffer.from(next, "base64url").toString("utf8") : null;
  const back = to ? Buffer.from(to, "base64url").toString("utf8") : null;
  const clientId = googleClientId();
  if (!clientId || !credential || !nonce) return { id: null, next: path, back };
  return { id: readGoogleToken(credential, { clientId, nonce, keys: await googleKeys() }), next: path, back };
}

/** Spends the nonce: set on the answer to `/login/google`, whatever it was. */
export const noNonce = `${NONCE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/login; Max-Age=0`;
