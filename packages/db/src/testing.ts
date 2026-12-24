import { createHash, randomBytes } from "node:crypto";
import { createWorkspace } from "./accounts.ts";
import { migrate, openDb } from "./pool.ts";
import type { Db } from "./pool.ts";
import { STEPS } from "./schema.ts";
import { Store } from "./store.ts";

// THE TESTS' DATABASE: a real Postgres (`TEST_DATABASE_URL`, by default the local `book_test` that `pnpm db:local`
// makes). The tests run in `book_test_<schema fingerprint>`, made beside it on first use: two checkouts whose steps
// differ never migrate one database under each other (a step numbered alike in both ran once, for one of them). Each
// test takes a workspace of its own: what isolates two customers isolates two tests. Every such database keeps the
// door secret of `book_test`, so the one reader role of the cluster has the same password whichever migrated last.
let held: Promise<Db> | undefined;
const baseDb = () => openDb(process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/book_test", 1);

/** One test process at a time: a migration sets the password of the cluster's one reader role, and two at once is "tuple concurrently updated". */
export async function alone<T>(run: () => Promise<T>): Promise<T> {
  const base = baseDb();
  try {
    await base.pool.query("SELECT pg_advisory_lock(1)"); // held by the pool's one connection, let go when it ends
    return await run();
  } finally {
    await base.pool.end();
  }
}

export function testDb(): Promise<Db> {
  return (held ??= (async () => {
    const base = baseDb();
    const name = `book_test_${createHash("sha256").update(STEPS.join("\n")).digest("hex").slice(0, 12)}`;
    let secret: string | null = null;
    try {
      // 42P04: it exists; 23505: another process made it at the same moment.
      await base.pool.query(`CREATE DATABASE ${name}`).catch((e: { code?: string }) => { if (e.code !== "42P04" && e.code !== "23505") throw e; });
      // A refused value is written whole in the server's log: one test's is a 50 MB line, and GitHub never finished reading it.
      await base.pool.query(`ALTER DATABASE ${name} SET log_min_messages = fatal`).catch((e: { code?: string }) => { if (e.code !== "42501" && e.code !== "XX000") throw e; });
      secret = (await base.pool.query<{ secret: string }>("SELECT secret FROM door").catch(() => ({ rows: [] }))).rows[0]?.secret ?? null;
    } finally {
      await base.pool.end();
    }
    const url = new URL(base.url);
    url.pathname = `/${name}`;
    const d = openDb(url.toString());
    await alone(async () => {
      await migrate(d);
      if (secret && (await d.pool.query("UPDATE door SET secret = $1 WHERE secret <> $1", [secret])).rowCount) await migrate(d);
    });
    return d;
  })());
}

/** An empty book in a new workspace. */
export async function testStore(): Promise<Store> {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  return new Store(d, await createWorkspace(d, { slug, name: slug, config: {}, members: [] }));
}
