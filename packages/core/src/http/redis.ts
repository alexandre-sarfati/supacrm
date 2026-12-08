// UPSTASH REDIS OVER ITS REST DOOR, and only for what may be lost: the last good board of a workspace, a book's
// revision counter, a caller's request count. No client library: one POST a command. Without its two variables
// (a laptop) every call answers null and the caller does the work itself. A test never reaches it, whatever the
// shell holds: the production counters and boards are not a test's to read or to fill (node sets NODE_TEST_CONTEXT).
const at = () => {
  if (process.env.NODE_TEST_CONTEXT) return null;
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
};

/** Whether this deployment has a Redis at all. */
export const redisOn = () => at() !== null;

export async function redis<T = unknown>(...command: (string | number)[]): Promise<T | null> {
  const r = at();
  if (!r) return null;
  try {
    const res = await fetch(r.url, { method: "POST", headers: { authorization: `Bearer ${r.token}` }, body: JSON.stringify(command), signal: AbortSignal.timeout(1500) });
    return res.ok ? ((await res.json()) as { result: T }).result : null;
  } catch {
    return null;
  }
}

/** False when `who` passed `max` calls of `what` in the running window (a minute unless said). Without Redis nobody is counted. */
export async function allowed(what: string, who: string, max: number, seconds = 60): Promise<boolean> {
  const key = `rate:${what}:${who}:${Math.floor(Date.now() / (seconds * 1000))}`;
  const n = await redis<number>("INCR", key);
  if (n === 1) void redis("EXPIRE", key, Math.ceil(seconds * 1.5));
  return n === null || n <= max;
}

/** A workspace's book changed: what was kept of it is stale. */
export const touched = (workspace: string) => redis<number>("INCR", `rev:${workspace}`);

/**
 * LAST GOOD (in one function): the answer kept for this revision of the book is
 * served for `freshSeconds`; past it, or after a write, it is computed again and kept; when computing fails, the last
 * one kept is served, however old, with `stale: true`.
 */
export async function lastGood<T extends object>(workspace: string, name: string, freshSeconds: number, compute: () => Promise<T>): Promise<T & { stale?: true }> {
  const key = `good:${workspace}:${name}`;
  const [rev, kept] = at() ? await Promise.all([redis<number>("GET", `rev:${workspace}`), redis<string>("GET", key)]) : [null, null];
  const held = kept ? (JSON.parse(kept) as { rev: number | null; at: number; value: T }) : null;
  if (held && String(held.rev) === String(rev) && Date.now() - held.at < freshSeconds * 1000) return held.value;
  try {
    const value = await compute();
    void redis("SET", key, JSON.stringify({ rev, at: Date.now(), value }), "EX", 7 * 86_400);
    return value;
  } catch (err) {
    if (held) return { ...held.value, stale: true };
    throw err;
  }
}
