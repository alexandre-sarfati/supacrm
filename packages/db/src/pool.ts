import pg from "pg";
import { hashKey as sha } from "./accounts.ts";
import { READER, STEPS } from "./schema.ts";

// A count and a line's id are whole numbers far below 2^53: read as numbers, as the rules expect them.
pg.types.setTypeParser(20, Number);

/** The database a process talks to: the owner's pool, and (opened at the first SELECT of an assistant) the reader's. */
export type Db = { pool: pg.Pool; url: string; reader?: Promise<{ pool: pg.Pool; sign: (workspace: string) => string; signViewer: (workspace: string, member: string) => string }> };

const HOLDER = Symbol.for("book.db");
type Holder = { [HOLDER]?: Db };

const databaseUrl = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set: the address of a Postgres database (a local one, or Neon's pooled address)");
  return url;
};

/** pg reads sslmode `require`, `prefer` and `verify-ca` as `verify-full` and warns at every start: said as it is read. */
export const sslAsRead = (url: string) => url.replace(/([?&]sslmode=)(?:require|prefer|verify-ca)(?=&|$)/, "$1verify-full");

export const openDb = (url: string, max = 5): Db => {
  const said = sslAsRead(url);
  return { url: said, pool: new pg.Pool({ connectionString: said, max, allowExitOnIdle: true }) };
};

/** The process's one database, built on first use (`DATABASE_URL`). */
export function db(): Db {
  const g = globalThis as Holder;
  return (g[HOLDER] ??= openDb(databaseUrl()));
}

export async function closeDb(d: Db) {
  await d.pool.end();
  if (d.reader) await (await d.reader).pool.end();
}

/** The reader's own connection: the same database as the role that only reads; its password is derived from the door's secret. */
export function reader(d: Db): NonNullable<Db["reader"]> {
  return (d.reader ??= (async () => {
    const { rows } = await d.pool.query<{ secret: string }>("SELECT secret FROM door");
    const secret = rows[0]!.secret;
    const url = new URL(d.url);
    url.username = READER;
    url.password = sha(`${secret}:reader`);
    return { pool: new pg.Pool({ connectionString: url.toString(), max: 3, allowExitOnIdle: true }), sign: (workspace: string) => `${workspace}.${sha(`${secret}:${workspace}`)}`, signViewer: (workspace: string, member: string) => `${member}.${sha(`${secret}:${workspace}:${member}`)}` };
  })());
}

/** One transaction on its own connection: committed when `run` returns, rolled back when it throws. */
export async function transaction<T>(d: Db, run: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await d.pool.connect();
  try {
    await c.query("BEGIN");
    const out = await run(c);
    await c.query("COMMIT");
    return out;
  } catch (err) {
    await c.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

/**
 * Applies the steps this database has not seen, each in its own transaction, one process at a time (an advisory lock:
 * two deploys at once wait for each other, and the second finds nothing left). Safe to run at every deploy.
 */
export async function migrate(d: Db, steps: readonly string[] = STEPS): Promise<number> {
  const c = await d.pool.connect();
  try {
    await c.query("SELECT pg_advisory_lock(hashtext('book.migrate'))");
    await c.query("CREATE TABLE IF NOT EXISTS schema_step (n INTEGER PRIMARY KEY, at TEXT NOT NULL)");
    const done = new Set((await c.query<{ n: number }>("SELECT n FROM schema_step")).rows.map((r) => r.n));
    let ran = 0;
    for (const [n, sql] of steps.entries()) {
      if (done.has(n)) continue;
      await c.query("BEGIN");
      try {
        await c.query(sql);
        await c.query("INSERT INTO schema_step VALUES ($1, $2)", [n, new Date().toISOString()]);
        await c.query("COMMIT");
        ran++;
      } catch (err) {
        await c.query("ROLLBACK");
        throw err;
      }
    }
    // The reader's password follows the door's secret (a role is the cluster's, the secret is this database's).
    const { rows } = await c.query<{ secret: string }>("SELECT secret FROM door");
    await c.query(`ALTER ROLE ${READER} PASSWORD '${sha(`${rows[0]!.secret}:reader`)}'`);
    // A role made by hand before a restore (docs/self-host.md) lacks the limits the first step set, and a dump carries none.
    const limits = (await c.query<{ rolconfig: string[] | null }>("SELECT rolconfig FROM pg_roles WHERE rolname = $1", [READER])).rows[0]!.rolconfig ?? [];
    if (!limits.includes("statement_timeout=5s")) await c.query(`ALTER ROLE ${READER} SET statement_timeout = '5s'`);
    if (!limits.includes("default_transaction_read_only=on")) await c.query(`ALTER ROLE ${READER} SET default_transaction_read_only = on`);
    return ran;
  } finally {
    await c.query("SELECT pg_advisory_unlock(hashtext('book.migrate'))").catch(() => {});
    c.release();
  }
}

/** How many steps this database ran; null when it cannot be asked (down, or never migrated). */
export const stepsRan = (d: Db): Promise<number | null> =>
  d.pool.query<{ n: number }>("SELECT count(*)::int AS n FROM schema_step").then((r) => r.rows[0]!.n, () => null);
