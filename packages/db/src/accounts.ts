import { createHash, randomBytes } from "node:crypto";
import { transaction } from "./pool.ts";
import type { Db } from "./pool.ts";
import { seal, unseal } from "./secrets.ts";

// WORKSPACES, THEIR MEMBERS, KEYS, SECRETS AND FILES. A key is shown once, when it is made; only its SHA-256 is kept.
//   bk_…   a member's personal key: acts as that member (the two tools, the views, the screens)
//   br_…   a workspace's read key: the views only, for a customer's own admin, server to server
export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
const now = () => new Date().toISOString();

/** `owner`: runs the workspace (its team, the daily caps, its name and time zone). Every workspace has one. */
export type Role = "owner" | "member";
export type Member = { key: string; name: string; emails: string[]; avatar: string | null; role?: Role };
export type Workspace = { id: string; slug: string; name: string; config: Record<string, unknown>; members: Member[]; /** Removed: no sign-in, no key; their name stays on what they wrote, and their key is never given again. */ former?: Member[] };
/** Who a request is: a member of a workspace, or (`member: null`) a reader of its views. */
/** `from`: what proved it, when that can be taken back (a key, an app's grant): a session made from it ends with it (`grantStands`). */
export type Caller = { workspace: string; member: string | null; from?: string };

export async function createWorkspace(d: Db, w: { slug: string; name: string; config: Record<string, unknown>; members: Member[] }): Promise<string> {
  const made = await d.pool.query<{ id: string }>("INSERT INTO workspace(id,slug,name,config,created_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, config=excluded.config RETURNING id", [`w_${randomBytes(8).toString("hex")}`, w.slug, w.name, JSON.stringify(w.config), now()]);
  const id = made.rows[0]!.id;
  for (const [i, m] of w.members.entries()) {
    await d.pool.query("INSERT INTO member(workspace_id,key,name,emails,avatar,position,role) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(workspace_id,key) DO UPDATE SET name=excluded.name, emails=excluded.emails, avatar=excluded.avatar, position=excluded.position", [id, m.key, m.name, m.emails.map((e) => e.toLowerCase()), m.avatar, i, m.role ?? "member"]);
  }
  // A workspace without an owner gets one: its actor, else its first member (the same rule as the schema's step).
  await d.pool.query(
    `UPDATE member SET role='owner' WHERE workspace_id=$1 AND NOT EXISTS (SELECT 1 FROM member WHERE workspace_id=$1 AND role='owner')
      AND key = coalesce((SELECT key FROM member WHERE workspace_id=$1 AND key=$2), (SELECT key FROM member WHERE workspace_id=$1 ORDER BY position, key LIMIT 1))`,
    [id, typeof w.config.actor === "string" ? w.config.actor : null],
  );
  return id;
}

/**
 * A workspace nobody holds yet, made by whoever signs up: its one member is its owner. Null when the slug is taken
 * (the database decides: two sign-ups at the same moment never share one). Never updates anything.
 */
export async function openWorkspace(d: Db, w: { slug: string; name: string; config: Record<string, unknown>; owner: { key: string; name: string; email: string } }): Promise<string | null> {
  const id = `w_${randomBytes(8).toString("hex")}`;
  return transaction(d, async (c) => {
    const made = await c.query("INSERT INTO workspace(id,slug,name,config,created_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(slug) DO NOTHING", [id, w.slug, w.name, JSON.stringify(w.config), now()]);
    if (made.rowCount !== 1) return null;
    await c.query("INSERT INTO member(workspace_id,key,name,emails,avatar,position,role) VALUES($1,$2,$3,$4,NULL,0,'owner')", [id, w.owner.key, w.owner.name, w.owner.email ? [w.owner.email.toLowerCase()] : []]);
    return id;
  });
}

export async function workspace(d: Db, idOrSlug: string): Promise<Workspace | null> {
  const row = (await d.pool.query<{ id: string; slug: string; name: string; config: Record<string, unknown> }>("SELECT id, slug, name, config FROM workspace WHERE id=$1 OR slug=$1 OR id=(SELECT workspace_id FROM workspace_alias WHERE slug=$1) ORDER BY (slug=$1 OR id=$1) DESC LIMIT 1", [idOrSlug])).rows[0];
  if (!row) return null;
  const all = (await d.pool.query<Member & { removed_at: string | null }>("SELECT key, name, emails, avatar, role, removed_at FROM member WHERE workspace_id=$1 ORDER BY position, key", [row.id])).rows;
  const members: Member[] = [], former: Member[] = [];
  for (const { removed_at, ...m } of all) (removed_at ? former : members).push(m);
  return { ...row, members, former };
}

export const workspaceIds = async (d: Db): Promise<string[]> => (await d.pool.query<{ id: string }>("SELECT id FROM workspace ORDER BY created_at")).rows.map((r) => r.id);

/** A new key: a member's own (`member`), or the workspace's read key (`member: null`). Answered once in clear. */
export async function createKey(d: Db, workspaceId: string, member: string | null, label: string): Promise<string> {
  const key = `${member ? "bk" : "br"}_${randomBytes(20).toString("hex")}`;
  await d.pool.query("INSERT INTO api_key(hash,workspace_id,member,label,hint,created_at) VALUES($1,$2,$3,$4,$5,$6)", [hashKey(key), workspaceId, member, label, key.slice(-4), now()]);
  return key;
}

/** The labels of the workspace's read keys that still open. */
export async function readKeys(d: Db, workspaceId: string): Promise<string[]> {
  return (await d.pool.query<{ label: string }>("SELECT label FROM api_key WHERE workspace_id=$1 AND member IS NULL AND revoked_at IS NULL GROUP BY label ORDER BY label", [workspaceId])).rows.map((r) => r.label);
}

/** Every read key stops and each label gets one new key, answered once in clear. */
export async function replaceReadKeys(d: Db, workspaceId: string): Promise<{ label: string; key: string }[]> {
  const labels = await readKeys(d, workspaceId);
  await d.pool.query("UPDATE api_key SET revoked_at=$2 WHERE workspace_id=$1 AND member IS NULL AND revoked_at IS NULL", [workspaceId, now()]);
  const made: { label: string; key: string }[] = [];
  for (const label of labels) made.push({ label, key: await createKey(d, workspaceId, null, label) });
  return made;
}

/**
 * The key an install was given (`OWNER_KEY`), as the member's own: the same one again changes nothing, one revoked in
 * Settings stays revoked, and a new one closes the one before it. False when it does not have a key's shape.
 */
export async function giveKey(d: Db, workspaceId: string, member: string, label: string, key: string): Promise<boolean> {
  if (!/^bk_[0-9a-f]{40}$/.test(key)) return false;
  await d.pool.query("UPDATE api_key SET revoked_at=$4 WHERE workspace_id=$1 AND label=$2 AND hash<>$3 AND revoked_at IS NULL", [workspaceId, label, hashKey(key), now()]);
  await d.pool.query("INSERT INTO api_key(hash,workspace_id,member,label,hint,created_at) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(hash) DO NOTHING", [hashKey(key), workspaceId, member, label, key.slice(-4), now()]);
  return true;
}

/** Who a key is; its use is dated, at most once a minute (Settings shows when a key was last used). */
export async function verifyKey(d: Db, key: string): Promise<Caller | null> {
  if (!/^b[kr]_[0-9a-f]{40}$/.test(key)) return null;
  const at = new Date();
  const row = (
    await d.pool.query<{ workspace_id: string; member: string | null }>(
      `WITH k AS (SELECT workspace_id, member FROM api_key WHERE hash=$1 AND revoked_at IS NULL),
        u AS (UPDATE api_key SET used_at=$2 WHERE hash=$1 AND revoked_at IS NULL AND (used_at IS NULL OR used_at < $3) RETURNING 1)
       SELECT workspace_id, member FROM k`,
      [hashKey(key), at.toISOString(), new Date(at.getTime() - 60_000).toISOString()],
    )
  ).rows[0];
  return row ? { workspace: row.workspace_id, member: row.member, from: `k:${hashKey(key)}` } : null;
}

/** Whether what a session was made from still opens: the key not revoked, or the app's grant (`o:<client>:<member>`) still held. */
export async function grantStands(d: Db, workspaceId: string, from: string): Promise<boolean> {
  const [kind, id, member] = from.split(":");
  const held = kind === "k"
    ? await d.pool.query("SELECT 1 FROM api_key WHERE hash=$2 AND workspace_id=$1 AND revoked_at IS NULL", [workspaceId, id])
    : await d.pool.query("SELECT 1 FROM oauth_token WHERE workspace_id=$1 AND client_id=$2 AND member=$3 AND kind='refresh' AND revoked_at IS NULL AND expires_at > $4 LIMIT 1", [workspaceId, id, member, now()]);
  return held.rows.length > 0;
}

export async function keys(d: Db, workspaceId: string): Promise<{ member: string | null; label: string; hint: string; created_at: string; revoked_at: string | null }[]> {
  return (await d.pool.query("SELECT member, label, hint, created_at, revoked_at FROM api_key WHERE workspace_id=$1 ORDER BY created_at", [workspaceId])).rows;
}

export async function revokeKeys(d: Db, workspaceId: string, label: string): Promise<number> {
  return (await d.pool.query("UPDATE api_key SET revoked_at=$3 WHERE workspace_id=$1 AND label=$2 AND revoked_at IS NULL", [workspaceId, label, now()])).rowCount ?? 0;
}

/** A member's own keys that still open: `id` names one to revoke (its SHA-256; the key itself is never kept). */
export type KeyRow = { id: string; label: string; hint: string; createdAt: string; usedAt: string | null };
/** A member's keys that still open; null: the workspace's read keys. */
export async function memberKeys(d: Db, workspaceId: string, member: string | null): Promise<KeyRow[]> {
  return (await d.pool.query<KeyRow>(`SELECT hash AS id, label, hint, created_at AS "createdAt", used_at AS "usedAt" FROM api_key WHERE workspace_id=$1 AND member IS NOT DISTINCT FROM $2 AND revoked_at IS NULL ORDER BY created_at DESC`, [workspaceId, member])).rows;
}

/** Revokes one of a member's own keys (null: a read key); false when it is not theirs or already revoked. */
export async function revokeMemberKey(d: Db, workspaceId: string, member: string | null, id: string): Promise<boolean> {
  return ((await d.pool.query("UPDATE api_key SET revoked_at=$4 WHERE workspace_id=$1 AND member IS NOT DISTINCT FROM $2 AND hash=$3 AND revoked_at IS NULL", [workspaceId, member, id, now()])).rowCount ?? 0) > 0;
}

/** A member's assistant called /mcp: dated at most once a minute. True on the member's first call ever counted. */
export async function seenOnMcp(d: Db, workspaceId: string, member: string, at = new Date()): Promise<boolean> {
  // `before` reads the row as it stood: a call that set the first date answers true; a second call racing it finds the
  // date set (not a minute old) and updates nothing.
  const rows = await d.pool.query<{ first: boolean }>(
    "WITH before AS (SELECT mcp_at FROM member WHERE workspace_id=$1 AND key=$2) UPDATE member SET mcp_at=$3 WHERE workspace_id=$1 AND key=$2 AND (mcp_at IS NULL OR mcp_at < $4) RETURNING (SELECT mcp_at FROM before) IS NULL AS first",
    [workspaceId, member, at.toISOString(), new Date(at.getTime() - 60_000).toISOString()],
  );
  return rows.rows[0]?.first === true;
}

/** When each member's assistant last called /mcp (null: never since it was counted). */
export async function mcpSeen(d: Db, workspaceId: string): Promise<Record<string, string | null>> {
  const rows = (await d.pool.query<{ key: string; mcp_at: string | null }>("SELECT key, mcp_at FROM member WHERE workspace_id=$1", [workspaceId])).rows;
  return Object.fromEntries(rows.map((r) => [r.key, r.mcp_at]));
}

/** Changes a workspace's name and sets keys of its config (the rest kept as written, in its order). */
export async function updateWorkspace(d: Db, workspaceId: string, change: { name?: string; config?: Record<string, unknown> }) {
  if (change.name !== undefined) await d.pool.query("UPDATE workspace SET name=$2 WHERE id=$1", [workspaceId, change.name]);
  if (!change.config) return;
  const held = (await d.pool.query<{ config: Record<string, unknown> }>("SELECT config FROM workspace WHERE id=$1", [workspaceId])).rows[0];
  if (held) await d.pool.query("UPDATE workspace SET config=$2 WHERE id=$1", [workspaceId, JSON.stringify({ ...held.config, ...change.config })]);
}

/** Whether a short name is free: no workspace holds it, as its own or as an old one (`workspace_alias`). */
export async function slugFree(d: Db, slug: string): Promise<boolean> {
  return !(await d.pool.query("SELECT 1 FROM workspace WHERE slug=$1 UNION ALL SELECT 1 FROM workspace_alias WHERE slug=$1", [slug])).rowCount;
}

/**
 * A new short name. The old one stays the workspace's as an alias, so every address made with it keeps answering;
 * going back to an old name of its own takes it out of the aliases. False when another workspace holds it.
 */
export async function changeSlug(d: Db, workspaceId: string, slug: string): Promise<boolean> {
  return transaction(d, async (c) => {
    const held = (await c.query<{ slug: string }>("SELECT slug FROM workspace WHERE id=$1 FOR UPDATE", [workspaceId])).rows[0];
    const other = await c.query("SELECT 1 FROM workspace WHERE slug=$1 AND id<>$2 UNION ALL SELECT 1 FROM workspace_alias WHERE slug=$1 AND workspace_id<>$2", [slug, workspaceId]);
    if (!held || other.rowCount) return false;
    if (held.slug !== slug) {
      await c.query("DELETE FROM workspace_alias WHERE slug=$1", [slug]);
      await c.query("INSERT INTO workspace_alias(slug,workspace_id,created_at) VALUES($1,$2,$3) ON CONFLICT(slug) DO NOTHING", [held.slug, workspaceId, now()]);
      await c.query("UPDATE workspace SET slug=$2 WHERE id=$1", [workspaceId, slug]);
    }
    return true;
  });
}

/** A member's name as the board and the lines show it. */
export async function renameMember(d: Db, workspaceId: string, member: string, name: string) {
  await d.pool.query("UPDATE member SET name=$3 WHERE workspace_id=$1 AND key=$2", [workspaceId, member, name]);
}

/** A member's Google emails, as given (lowercased). */
export async function setMemberEmails(d: Db, workspaceId: string, member: string, emails: string[]) {
  await d.pool.query("UPDATE member SET emails=$3 WHERE workspace_id=$1 AND key=$2", [workspaceId, member, [...new Set(emails.map((e) => e.trim().toLowerCase()))]]);
}

/** A new member, last in the board's order. */
export async function addMember(d: Db, workspaceId: string, m: { key: string; name: string; emails: string[] }) {
  await d.pool.query("INSERT INTO member(workspace_id,key,name,emails,avatar,position,role) VALUES($1,$2,$3,$4,NULL,(SELECT coalesce(max(position),-1)+1 FROM member WHERE workspace_id=$1),'member')", [workspaceId, m.key, m.name, m.emails.map((e) => e.trim().toLowerCase())]);
}

/**
 * A member leaves the workspace: no sign-in, every key and connected app stopped, in one transaction. What they wrote
 * stays in the book under their name (the row stays, marked). The owner is never removed: false, as for somebody gone.
 */
export async function removeMember(d: Db, workspaceId: string, member: string, now = new Date()): Promise<boolean> {
  return transaction(d, async (c) => {
    const at = now.toISOString();
    const gone = await c.query("UPDATE member SET removed_at=$3 WHERE workspace_id=$1 AND key=$2 AND role<>'owner' AND removed_at IS NULL", [workspaceId, member, at]);
    if (!gone.rowCount) return false;
    await c.query("UPDATE api_key SET revoked_at=$3 WHERE workspace_id=$1 AND member=$2 AND revoked_at IS NULL", [workspaceId, member, at]);
    await c.query("UPDATE oauth_token SET revoked_at=$3 WHERE workspace_id=$1 AND member=$2 AND revoked_at IS NULL", [workspaceId, member, at]);
    await c.query("DELETE FROM oauth_code WHERE workspace_id=$1 AND member=$2", [workspaceId, member]);
    return true;
  });
}

/** The members an email signs in as: one per workspace it belongs to. */
export async function membersOfEmail(d: Db, email: string): Promise<{ workspace: string; member: string }[]> {
  return (await d.pool.query<{ workspace: string; member: string }>("SELECT m.workspace_id AS workspace, m.key AS member FROM member m JOIN workspace w ON w.id=m.workspace_id WHERE m.emails @> ARRAY[$1] AND m.removed_at IS NULL ORDER BY w.created_at, m.key", [email.trim().toLowerCase()])).rows;
}

export async function setSecret(d: Db, workspaceId: string, name: string, value: string) {
  await d.pool.query("INSERT INTO secret(workspace_id,name,cipher) VALUES($1,$2,$3) ON CONFLICT(workspace_id,name) DO UPDATE SET cipher=excluded.cipher", [workspaceId, name, seal(value)]);
}

/** Keeps `value` only when the workspace has no such secret: of two first needs at the same moment, one value stands. */
export async function keepSecret(d: Db, workspaceId: string, name: string, value: string) {
  await d.pool.query("INSERT INTO secret(workspace_id,name,cipher) VALUES($1,$2,$3) ON CONFLICT(workspace_id,name) DO NOTHING", [workspaceId, name, seal(value)]);
}

/** A workspace's secrets, by name, in clear: what its connectors and its notifier read as their environment. */
export async function secrets(d: Db, workspaceId: string): Promise<Record<string, string>> {
  const rows = (await d.pool.query<{ name: string; cipher: string }>("SELECT name, cipher FROM secret WHERE workspace_id=$1", [workspaceId])).rows;
  return Object.fromEntries(rows.map((r) => [r.name, unseal(r.cipher)]));
}

/**
 * Seals again under SECRETS_KEY what one of `former` had sealed (a copy that ran with a key of this repository, then got
 * its own). False, and nothing written, when a secret opens under none of them.
 */
export async function resealSecrets(d: Db, former: readonly string[]): Promise<boolean> {
  const rows = (await d.pool.query<{ workspace_id: string; name: string; cipher: string }>("SELECT workspace_id, name, cipher FROM secret")).rows;
  const moved: [string, string, string][] = [];
  for (const r of rows) {
    let value: string | undefined;
    let under = -1;
    for (const [i, k] of [undefined, ...former].entries()) {
      try {
        value = unseal(r.cipher, k);
        under = i;
        break;
      } catch {} // Another key sealed it: the next one.
    }
    if (value === undefined) return false;
    if (under > 0) moved.push([r.workspace_id, r.name, value]);
  }
  for (const [workspaceId, name, value] of moved) await setSecret(d, workspaceId, name, value);
  return true;
}

export async function putAsset(d: Db, workspaceId: string, path: string, type: string, bytes: Buffer) {
  await d.pool.query("INSERT INTO asset(workspace_id,path,type,bytes) VALUES($1,$2,$3,$4) ON CONFLICT(workspace_id,path) DO UPDATE SET type=excluded.type, bytes=excluded.bytes", [workspaceId, path, type, bytes]);
}

export async function asset(d: Db, workspaceSlug: string, path: string): Promise<{ type: string; bytes: Buffer } | null> {
  return (await d.pool.query<{ type: string; bytes: Buffer }>("SELECT a.type, a.bytes FROM asset a JOIN workspace w ON w.id=a.workspace_id WHERE (w.slug=$1 OR w.id=(SELECT workspace_id FROM workspace_alias WHERE slug=$1)) AND a.path=$2", [workspaceSlug, path])).rows[0] ?? null;
}

const LINK_MS = 15 * 60_000;

/** A sign-in link's token for `email` (answered once in clear): one use, fifteen minutes. */
export async function issueLoginLink(d: Db, email: string, next: string, at = Date.now()): Promise<string> {
  const token = `bl_${randomBytes(24).toString("hex")}`;
  await d.pool.query("INSERT INTO login_link(hash,email,next,expires_at,created_at) VALUES($1,$2,$3,$4,$5)", [hashKey(token), email, next, new Date(at + LINK_MS).toISOString(), new Date(at).toISOString()]);
  return token;
}

/** The address a link proves while it is unused and alive, without using it (the page that asks to confirm). */
export async function loginLink(d: Db, token: string): Promise<{ email: string; next: string } | null> {
  if (!/^bl_[0-9a-f]{48}$/.test(token)) return null;
  return (await d.pool.query<{ email: string; next: string }>("SELECT email, next FROM login_link WHERE hash=$1 AND used_at IS NULL AND expires_at > $2 AND email NOT LIKE 'open:%'", [hashKey(token), now()])).rows[0] ?? null;
}

/** The link used: the address it proves, once; a second use, an expired or unknown link, null. */
export async function redeemLoginLink(d: Db, token: string): Promise<{ email: string; next: string } | null> {
  return /^bl_[0-9a-f]{48}$/.test(token) ? redeemLoginHash(d, hashKey(token)) : null;
}

/** The same, by the link's hash: for the code typed where the link was asked for. */
export async function redeemLoginHash(d: Db, hash: string): Promise<{ email: string; next: string } | null> {
  return (await d.pool.query<{ email: string; next: string }>("UPDATE login_link SET used_at=$2 WHERE hash=$1 AND used_at IS NULL AND expires_at > $2 AND email NOT LIKE 'open:%' RETURNING email, next", [hash, now()])).rows[0] ?? null;
}

/** Whose a link was and where it led, dead or alive: the page that says it no longer works sends back there. */
export async function pastLoginLink(d: Db, token: string): Promise<{ email: string; next: string } | null> {
  return (await d.pool.query<{ email: string; next: string }>("SELECT email, next FROM login_link WHERE hash=$1 AND email NOT LIKE 'open:%'", [hashKey(token)])).rows[0] ?? null;
}

/** Codes tried on one link, and on one address in a day, whatever link it asked for. */
const LINK_TRIES = 5;
const ADDRESS_TRIES = 10;

/** One try at the code of a link (by its hash), counted before it is judged; null when the link is dead or no try is left. */
export async function tryLoginCode(d: Db, hash: string): Promise<{ email: string; next: string } | null> {
  return transaction(d, async (c) => {
    const held = (await c.query<{ email: string }>("SELECT email FROM login_link WHERE hash=$1 AND email NOT LIKE 'open:%'", [hash])).rows[0];
    if (!held) return null;
    // One address at a time: two links tried at once would each read the other's count as it was.
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`code:${held.email}`]);
    const since = new Date(Date.now() - 86_400_000).toISOString();
    return (await c.query<{ email: string; next: string }>("UPDATE login_link SET tries=tries+1 WHERE hash=$1 AND used_at IS NULL AND expires_at > $2 AND tries < $3 AND (SELECT COALESCE(SUM(tries), 0) FROM login_link WHERE email=$4 AND created_at > $5) < $6 RETURNING email, next", [hash, now(), LINK_TRIES, held.email, since, ADDRESS_TRIES])).rows[0] ?? null;
  });
}

const TICKET_MS = 60_000;

/**
 * A TICKET THAT OPENS A WORKSPACE'S PAGES FOR READING, ONCE: a server that holds a key asks for one and sends a
 * browser to it, so the key itself never rides in an address. One minute, one use. Kept beside the sign-in links
 * under a name no email has (`open:<workspace>`): a sign-in link never redeems one, nor the other way round.
 */
export async function issueOpenTicket(d: Db, by: Caller, at = Date.now()): Promise<string> {
  const token = `bt_${randomBytes(24).toString("hex")}`;
  await d.pool.query("INSERT INTO login_link(hash,email,next,expires_at,created_at) VALUES($1,$2,'',$3,$4)", [hashKey(token), `open:${by.workspace} ${by.from}`, new Date(at + TICKET_MS).toISOString(), new Date(at).toISOString()]);
  return token;
}

/** The reader a ticket opens, once, tied to what asked for it; a second use, a late or unknown ticket, null. */
export async function redeemOpenTicket(d: Db, token: string, at = Date.now()): Promise<Caller | null> {
  if (!/^bt_[0-9a-f]{48}$/.test(token)) return null;
  const row = (await d.pool.query<{ email: string }>("UPDATE login_link SET used_at=$2 WHERE hash=$1 AND used_at IS NULL AND expires_at > $2 AND email LIKE 'open:%' RETURNING email", [hashKey(token), new Date(at).toISOString()])).rows[0];
  const [workspace, from] = row?.email.slice("open:".length).split(" ") ?? [];
  return workspace && from ? { workspace, member: null, from } : null;
}
