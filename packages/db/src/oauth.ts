/**
 * THE MCP CONNECTOR'S OAUTH 2.1 STORE: clients that registered themselves (RFC 7591), one-use codes bound to a PKCE
 * challenge (S256 only), access and refresh tokens. Only the SHA-256 of a secret, a code or a token is kept; each
 * reads as its own prefix, so a leaked one is recognisable and never mistaken for a key (`bk_`, `br_`). A grant acts
 * as one member of one workspace: the one who pressed Allow. Plain SQL.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { hashKey } from "./accounts.ts";
import type { Caller } from "./accounts.ts";
import type { Db } from "./pool.ts";

const CODE_TTL_MS = 5 * 60_000;
const ACCESS_TTL_S = 3_600;
const REFRESH_TTL_MS = 30 * 24 * 3_600_000;
/** The one scope: the workspace's book, through the two tools. */
export const OAUTH_SCOPE = "book";

const secret = (prefix: string, bytes: number) => `${prefix}${randomBytes(bytes).toString("hex")}`;
const iso = (ms: number) => new Date(ms).toISOString();

interface OAuthClientRow { id: string; name: string; redirectUris: string[]; confidential: boolean }

/** Registers a client; a confidential one is answered its secret once. */
export async function registerOAuthClient(d: Db, a: { name: string; redirectUris: string[]; confidential: boolean }): Promise<{ id: string; secret: string | null }> {
  const id = secret("bc_", 12);
  const clientSecret = a.confidential ? secret("bs_", 24) : null;
  await d.pool.query("INSERT INTO oauth_client(id,name,redirect_uris,secret_hash,created_at) VALUES($1,$2,$3,$4,$5)", [id, a.name, a.redirectUris, clientSecret ? hashKey(clientSecret) : null, iso(Date.now())]);
  return { id, secret: clientSecret };
}

export async function oauthClient(d: Db, id: string): Promise<OAuthClientRow | null> {
  const row = (await d.pool.query<{ id: string; name: string; redirect_uris: string[]; secret_hash: string | null }>("SELECT id, name, redirect_uris, secret_hash FROM oauth_client WHERE id=$1", [id])).rows[0];
  return row ? { id: row.id, name: row.name, redirectUris: row.redirect_uris, confidential: row.secret_hash !== null } : null;
}

/** A public client passes with no secret; a confidential one only with its own. */
export async function oauthClientAuthenticates(d: Db, id: string, clientSecret: string | null): Promise<boolean> {
  const row = (await d.pool.query<{ secret_hash: string | null }>("SELECT secret_hash FROM oauth_client WHERE id=$1", [id])).rows[0];
  if (!row) return false;
  if (row.secret_hash === null) return true;
  if (!clientSecret) return false;
  const a = Buffer.from(row.secret_hash);
  const b = Buffer.from(hashKey(clientSecret));
  return a.length === b.length && timingSafeEqual(a, b);
}

interface Grant { clientId: string; workspace: string; member: string; resource: string | null }

/** A one-use code for the consent just given, bound to the client, its redirect and its PKCE challenge. */
export async function issueOAuthCode(d: Db, a: Grant & { redirectUri: string; codeChallenge: string }): Promise<string> {
  const code = secret("bo_", 24);
  await d.pool.query("INSERT INTO oauth_code(hash,client_id,workspace_id,member,redirect_uri,code_challenge,resource,expires_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [hashKey(code), a.clientId, a.workspace, a.member, a.redirectUri, a.codeChallenge, a.resource, iso(Date.now() + CODE_TTL_MS), iso(Date.now())]);
  return code;
}

/** PKCE S256: the challenge is the verifier's SHA-256, base64url without padding (RFC 7636). */
const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

type CodeRow = { client_id: string; workspace_id: string; member: string; redirect_uri: string; code_challenge: string; resource: string | null; expires_at: string; created_at: string };

/**
 * The code traded once: unknown, used, expired, of another client or redirect, or a verifier that does not match its
 * challenge, and nothing is granted (`invalid_grant`). A code tried twice also revokes what it gave the first time
 * (RFC 6749 4.1.2).
 */
export async function redeemOAuthCode(d: Db, a: { code: string; clientId: string; redirectUri: string; codeVerifier: string }): Promise<Grant | null> {
  const hash = hashKey(a.code);
  const row = (await d.pool.query<CodeRow>("SELECT * FROM oauth_code WHERE hash=$1", [hash])).rows[0];
  if (!row) return null;
  const taken = await d.pool.query("UPDATE oauth_code SET used_at=$2 WHERE hash=$1 AND used_at IS NULL", [hash, iso(Date.now())]);
  if (taken.rowCount !== 1) {
    await d.pool.query("UPDATE oauth_token SET revoked_at=$5 WHERE client_id=$1 AND workspace_id=$2 AND member=$3 AND created_at>=$4 AND revoked_at IS NULL", [row.client_id, row.workspace_id, row.member, row.created_at, iso(Date.now())]);
    return null;
  }
  if (row.expires_at < iso(Date.now()) || row.client_id !== a.clientId || row.redirect_uri !== a.redirectUri) return null;
  if (a.codeVerifier && (!/^[A-Za-z0-9._~-]{43,128}$/.test(a.codeVerifier) || pkceChallenge(a.codeVerifier) !== row.code_challenge)) return null;
  return { clientId: row.client_id, workspace: row.workspace_id, member: row.member, resource: row.resource };
}

export interface Tokens { accessToken: string; refreshToken: string; expiresIn: number; scope: string }

export async function issueOAuthTokens(d: Db, g: Grant): Promise<Tokens> {
  const accessToken = secret("ba_", 24);
  const refreshToken = secret("bf_", 32);
  const at = Date.now();
  for (const [token, kind, expires] of [[accessToken, "access", at + ACCESS_TTL_S * 1000], [refreshToken, "refresh", at + REFRESH_TTL_MS]] as const) {
    await d.pool.query("INSERT INTO oauth_token(hash,kind,client_id,workspace_id,member,resource,expires_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", [hashKey(token), kind, g.clientId, g.workspace, g.member, g.resource, iso(expires), iso(at)]);
  }
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL_S, scope: OAUTH_SCOPE };
}

type TokenRow = { kind: string; client_id: string; workspace_id: string; member: string; resource: string | null; expires_at: string };
const tokenRow = async (d: Db, token: string) => (await d.pool.query<TokenRow>("SELECT * FROM oauth_token WHERE hash=$1", [hashKey(token)])).rows[0];
/** A grant lives while its member is still one of the workspace's. */
const memberLive = async (d: Db, workspace: string, member: string) => ((await d.pool.query("SELECT 1 FROM member WHERE workspace_id=$1 AND key=$2 AND removed_at IS NULL", [workspace, member])).rowCount ?? 0) > 0;

/** A refresh token traded once for new tokens (rotation): the old one is revoked in the same step. */
export async function refreshOAuthTokens(d: Db, a: { refreshToken: string; clientId: string }): Promise<Tokens | null> {
  const row = await tokenRow(d, a.refreshToken);
  if (!row || row.kind !== "refresh" || row.client_id !== a.clientId || row.expires_at < iso(Date.now())) return null;
  const taken = await d.pool.query("UPDATE oauth_token SET revoked_at=$2 WHERE hash=$1 AND revoked_at IS NULL", [hashKey(a.refreshToken), iso(Date.now())]);
  if (taken.rowCount !== 1 || !(await memberLive(d, row.workspace_id, row.member))) return null;
  return issueOAuthTokens(d, { clientId: row.client_id, workspace: row.workspace_id, member: row.member, resource: row.resource });
}

/**
 * Revokes a token the client was issued; an unknown one, or another client's, is no error and changes nothing (RFC
 * 7009). A refresh token ends its whole grant: every token of that client for that member (RFC 7009 2.1).
 */
export async function revokeOAuthToken(d: Db, token: string, clientId: string): Promise<void> {
  const row = await tokenRow(d, token);
  if (!row || row.client_id !== clientId) return;
  if (row.kind === "refresh") await d.pool.query("UPDATE oauth_token SET revoked_at=$4 WHERE client_id=$1 AND workspace_id=$2 AND member=$3 AND revoked_at IS NULL", [clientId, row.workspace_id, row.member, iso(Date.now())]);
  else await d.pool.query("UPDATE oauth_token SET revoked_at=$2 WHERE hash=$1 AND revoked_at IS NULL", [hashKey(token), iso(Date.now())]);
}

/** Who an access token acts as, while it lives; else null. */
export async function verifyAccessToken(d: Db, token: string): Promise<(Caller & { member: string; resource: string | null }) | null> {
  if (!/^ba_[0-9a-f]{48}$/.test(token)) return null;
  const row = (await d.pool.query<TokenRow>("SELECT t.* FROM oauth_token t JOIN member m ON m.workspace_id=t.workspace_id AND m.key=t.member WHERE t.hash=$1 AND t.kind='access' AND t.revoked_at IS NULL AND t.expires_at >= $2", [hashKey(token), iso(Date.now())])).rows[0];
  if (!row) return null;
  return { workspace: row.workspace_id, member: row.member, resource: row.resource, from: `o:${row.client_id}:${row.member}` };
}

/** The assistants a member connected by OAuth and still holds a grant for, with when each last signed in or refreshed. */
export async function connectedClients(d: Db, workspace: string, member: string): Promise<{ name: string; lastAt: string }[]> {
  return (
    await d.pool.query<{ name: string; lastAt: string }>(
      `SELECT c.name, max(t.created_at) AS "lastAt" FROM oauth_token t JOIN oauth_client c ON c.id=t.client_id
        WHERE t.workspace_id=$1 AND t.member=$2 AND t.kind='refresh' AND t.revoked_at IS NULL AND t.expires_at > $3
        GROUP BY c.id, c.name ORDER BY 2 DESC`,
      [workspace, member, iso(Date.now())],
    )
  ).rows;
}
