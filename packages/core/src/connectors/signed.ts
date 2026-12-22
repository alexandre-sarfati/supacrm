/**
 * THE STANDARD WEBHOOKS VERIFIER (https://www.standardwebhooks.com/): `webhook-id`, `webhook-timestamp`,
 * `webhook-signature` (`v1,<base64 HMAC-SHA256 of "id.timestamp.body">`, keyed with the secret's base64 after
 * `whsec_`). Every door a tool signs this way reads it here: a LinkedIn account's push and a preset's signed channel.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** How far the signed moment may stand from our clock, as the scheme says. */
const TOLERANCE_S = 300;

/** Whether two secrets or signatures are the same, compared in constant time whatever their lengths. */
export const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

/** True when one of the `v1` signatures of the header is the body's, signed within the tolerance. */
export function signedBy(secret: string, h: { id: string | null; timestamp: string | null; signature: string | null }, body: string, now: Date): boolean {
  const ts = Number(h.timestamp);
  if (!h.id || !h.signature || !Number.isFinite(ts) || Math.abs(now.getTime() / 1000 - ts) > TOLERANCE_S) return false;
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = `v1,${createHmac("sha256", key).update(`${h.id}.${ts}.${body}`).digest("base64")}`;
  return h.signature.split(" ").some((sig) => same(sig, expected));
}
