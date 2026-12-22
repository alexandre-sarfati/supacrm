import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { migrateOnDeploy } from "../src/migrate-on-deploy.ts";
import { closeDb, migrate, openDb, stepsRan } from "../src/pool.ts";
import { BOOK_TABLES, STEPS } from "../src/schema.ts";
import { createWorkspace } from "../src/accounts.ts";
import { Store } from "../src/store.ts";
import { alone, testDb } from "../src/testing.ts";

describe("the schema at a deploy", () => {
  it("applies every step once on a scratch database, whoever else deploys at the same moment, and refuses an older tree", async () => {
    const base = await testDb();
    const name = `book_scratch_${randomBytes(5).toString("hex")}`;
    await base.pool.query(`CREATE DATABASE ${name}`);
    const url = new URL(base.url);
    url.pathname = `/${name}`;
    await alone(async () => {
      try {
        // A deploy of an earlier commit, then two deploys of this one at once: each step ran once.
        const early = STEPS.slice(0, STEPS.length - 2);
        assert.deepEqual(await migrateOnDeploy(url.toString(), early), { ran: early.length, steps: early.length });
        const both = await Promise.all([migrateOnDeploy(url.toString()), migrateOnDeploy(url.toString())]);
        assert.deepEqual(both.map((b) => b.ran).sort(), [0, 2], "the lock: one applies, the other finds nothing left");
        assert.deepEqual(await migrateOnDeploy(url.toString()), { ran: 0, steps: STEPS.length }, "again changes nothing");
        const d = openDb(url.toString(), 1);
        try {
          assert.equal(await stepsRan(d), STEPS.length);
          assert.equal((await d.pool.query("SELECT amount, currency FROM signal")).rowCount, 0, "the last step's columns are there");
        } finally {
          await closeDb(d);
        }
        await assert.rejects(migrateOnDeploy(url.toString(), early), /older than what is live/, "a stale tree never builds over a newer schema");
      } finally {
        await base.pool.query(`DROP DATABASE ${name}`);
        // The cluster's one reader role took the scratch database's password: back to the tests' own.
        await migrate(base);
      }
    });
  });
});

describe("the books' revision", () => {
  it("moves at every write to any table a book is read from, whoever writes it", async () => {
    const d = await testDb();
    const { rows } = await d.pool.query<{ t: string }>(
      "SELECT event_object_table AS t FROM information_schema.triggers WHERE trigger_name = 'book_changed' GROUP BY event_object_table",
    );
    assert.deepEqual(rows.map((r) => r.t).sort(), [...BOOK_TABLES].sort(), "a new book table needs its trigger, in a step of its own");
    const store = new Store(d, await createWorkspace(d, { slug: `t-${randomBytes(6).toString("hex")}`, name: "rev", config: {}, members: [] }));
    const before = await store.revision();
    await d.pool.query("UPDATE touch SET note = note WHERE false");
    assert.ok((await store.revision()) > before, "even a statement that changes no row: a writer outside the store too");
  });
});
