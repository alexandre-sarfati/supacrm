import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// A WORKSPACE'S SECRETS (a source's token, a channel's webhook) AT REST: AES-256-GCM under one key the deployment
// holds (`SECRETS_KEY`, any text: its SHA-256 is the key), a fresh nonce a value, stored as `v1.<nonce>.<tag>.<cipher>`
// in base64url. The database alone gives nothing away; a copy of it without the environment reads no token.
/** Keys printed in this repository: what any of them signed or sealed is anybody's. */
export const PUBLIC_KEYS: readonly string[] = ["only-for-a-local-try", "change-me-openssl-rand-hex-32", "your-own-key"];

const key = (text = process.env.SECRETS_KEY) => {
  if (!text) throw new Error("SECRETS_KEY is not set: the key a workspace's secrets are encrypted under");
  return createHash("sha256").update(text).digest();
};

export function seal(value: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function unseal(sealed: string, under?: string): string {
  const [version, nonce, tag, body] = sealed.split(".");
  if (version !== "v1" || !nonce || !tag || body === undefined) throw new Error("not a sealed value");
  const decipher = createDecipheriv("aes-256-gcm", key(under), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}
