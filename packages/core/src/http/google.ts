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
import { esc } from "./pages.ts";
import { askedOrigin, cookieOf } from "./session.ts";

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
 * Google's button and One Tap for a page, and the cookie the page's response sets: a new nonce's hash and `next`, where
 * the browser goes once signed in. Google posts back to the page's own host (not `PUBLIC_URL`): the nonce cookie is
 * that host's, so each domain the app answers on signs in on itself (each is listed on Google's client, as an origin
 * and with its `/login/google`). Null without a client id.
 */
export function googleButton(req: Request, next: string): { html: string; cookie: string } | null {
  const clientId = googleClientId();
  if (!clientId) return null;
  const here = askedOrigin(req);
  const nonce = randomBytes(24).toString("base64url");
  const cookie = `${NONCE_COOKIE}=${nonceHash(nonce)}.${Buffer.from(next).toString("base64url")}; HttpOnly; Secure; SameSite=Lax; Path=/login; Max-Age=${NONCE_S}`;
  // `hl=en`, `data-locale="en"`: Google's words follow the page, never the browser's language. Never signed in
  // without a tap: `auto_select` is off.
  const html = `<script src="https://accounts.google.com/gsi/client?hl=en" async></script>
<div id="g_id_onload" data-client_id="${esc(clientId)}" data-login_uri="${esc(`${here}/login/google`)}" data-nonce="${nonce}" data-ux_mode="popup" data-context="signin" data-auto_prompt="true" data-auto_select="false" data-itp_support="true" data-use_fedcm_for_prompt="true" data-use_fedcm_for_button="true" data-cancel_on_tap_outside="false"></div>
<div class="google"><div class="g_id_signin wide" data-type="standard" data-theme="filled_black" data-size="large" data-text="continue_with" data-shape="rectangular" data-logo_alignment="center" data-locale="en" data-width="320"></div><div class="g_id_signin narrow" data-type="standard" data-theme="filled_black" data-size="large" data-text="continue_with" data-shape="rectangular" data-logo_alignment="center" data-locale="en" data-width="280"></div></div>`;
  return { html, cookie };
}

/** The Google identity a posted `credential` proves for this browser and where it goes next; the nonce is used once. */
export async function googleSignIn(req: Request, credential: string | null): Promise<{ id: GoogleId | null; next: string | null }> {
  const [nonce, next] = (cookieOf(req, NONCE_COOKIE) ?? "").split(".");
  const path = next ? Buffer.from(next, "base64url").toString("utf8") : null;
  const clientId = googleClientId();
  if (!clientId || !credential || !nonce) return { id: null, next: path };
  return { id: readGoogleToken(credential, { clientId, nonce, keys: await googleKeys() }), next: path };
}

/** Spends the nonce: set on the answer to `/login/google`, whatever it was. */
export const noNonce = `${NONCE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/login; Max-Age=0`;
