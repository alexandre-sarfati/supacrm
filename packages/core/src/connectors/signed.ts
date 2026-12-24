/**
 * THE SIGNATURES A TOOL PUTS ON ITS OWN CALLS, each with the moment it was signed. Standard Webhooks
 * (https://www.standardwebhooks.com/): `webhook-id`, `webhook-timestamp`, `webhook-signature`
 * (`v1,<base64 HMAC-SHA256 of "id.timestamp.body">`, keyed with the secret's base64 after `whsec_`), for a LinkedIn
 * account's push and a preset's signed channel. Chatwoot: `X-Chatwoot-Timestamp`, `X-Chatwoot-Signature`
 * (`sha256=<hex HMAC-SHA256 of "timestamp.body">`, keyed with the secret as written).
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** How far the signed moment may stand from our clock, as the scheme says. */
const TOLERANCE_S = 300;

/** Whether two secrets or signatures are the same, compared in constant time whatever their lengths. */
export const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

const fresh = (ts: number, now: Date) => Number.isFinite(ts) && Math.abs(now.getTime() / 1000 - ts) <= TOLERANCE_S;

/** True when the body is signed as Chatwoot signs it, within the tolerance. */
export function chatwootSigned(secret: string, h: { timestamp: string | null; signature: string | null }, body: string, now: Date): boolean {
  if (!h.signature || !fresh(Number(h.timestamp), now)) return false;
  return same(h.signature, `sha256=${createHmac("sha256", secret).update(`${h.timestamp}.${body}`).digest("hex")}`);
}

/** True when one of the `v1` signatures of the header is the body's, signed within the tolerance. */
export function signedBy(secret: string, h: { id: string | null; timestamp: string | null; signature: string | null }, body: string, now: Date): boolean {
  const ts = Number(h.timestamp);
  if (!h.id || !h.signature || !fresh(ts, now)) return false;
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = `v1,${createHmac("sha256", key).update(`${h.id}.${ts}.${body}`).digest("base64")}`;
  return h.signature.split(" ").some((sig) => same(sig, expected));
}
