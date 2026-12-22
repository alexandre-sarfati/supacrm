import assert from "node:assert/strict";
import { describe, it } from "node:test";
import pg from "pg";
import { testStore } from "../src/testing.ts";

// A STATEMENT'S SHAPE: the reads that run once a person (who else holds their email, who already has their name) must
// be answered by an index, or a book of thousands is read whole for each person written or opened. The planner is
// asked with sequential scans priced out, so the plan names the index that fits the statement, or none does.

/** Every statement the run sends, with its values. */
async function sent(run: () => Promise<unknown>): Promise<{ text: string; values: unknown[] }[]> {
  const seen: { text: string; values: unknown[] }[] = [];
  const query = pg.Client.prototype.query;
  pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
    const [first, second] = args as [string | { text: string; values?: unknown[] }, unknown];
    if (typeof first === "string") seen.push({ text: first, values: Array.isArray(second) ? second : [] });
    else if (first && typeof first.text === "string") seen.push({ text: first.text, values: first.values ?? [] });
    return (query as (...a: unknown[]) => unknown).apply(this, args);
  } as typeof query;
  try {
    await run();
  } finally {
    pg.Client.prototype.query = query;
  }
  return seen;
}

/** The indexes the planner reads for a statement when a sequential scan is priced out. */
async function indexesOf(pool: pg.Pool, { text, values }: { text: string; values: unknown[] }): Promise<string[]> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL enable_seqscan = off");
    const plan = JSON.stringify((await c.query(`EXPLAIN (FORMAT JSON) ${text}`, values)).rows);
    return [...plan.matchAll(/"Index Name":\s*"([^"]+)"/g)].map((m) => m[1]!);
  } finally {
    await c.query("ROLLBACK");
    c.release();
  }
}

describe("a statement that runs once a person reads an index", () => {
  it("who else holds a person's email, phone or LinkedIn address: each kind by its own index", async () => {
    const store = await testStore();
    const now = new Date().toISOString();
    const a = await store.saveLead({ source: "own", sourceId: "a", name: "Ada Brandt", email: "ada@juniper-labs.example", phone: "+447700900111" }, now);
    const b = await store.saveLead({ source: "other", sourceId: "b", name: "A. Brandt", linkedinUrl: "https://www.linkedin.com/in/ada-brandt" }, now);
    await store.saveContacts([{ person: b, kind: "email", value: "ada@juniper-labs.example", source: "gmail", externalId: "m1", confidence: "likely", seenAt: now }], "t", "human", now);
    // A book big enough for the planner to tell an index that finds the row from one that lists the workspace.
    await store.tx(async () => {
      for (let i = 0; i < 300; i++) {
        const person = await store.saveLead({ source: "file", sourceId: `row-${i}`, name: `Person ${i}`, email: `person.${i}@pebble-works.example`, phone: `+4477009${String(10000 + i)}`, linkedinUrl: `https://www.linkedin.com/in/person-${i}` }, now);
        await store.saveContacts([{ person, kind: "email", value: `second.${i}@pebble-works.example`, source: "gmail", externalId: `row-${i}`, confidence: "likely", seenAt: now }], "t", "human", now);
      }
    });
    await store.db.pool.query("ANALYZE record, contact");
    const points = [{ kind: "email", value: "ada@juniper-labs.example" }, { kind: "phone", value: "+447700900111" }, { kind: "linkedin", value: "ada-brandt" }];
    let held = new Map<string, string[]>();
    const [statement] = (await sent(async () => { held = await store.holders(points, b); })).filter((s) => s.text.includes("SELECT DISTINCT k, person"));
    // The answer first: the record that holds the email and the phone is the other person's; her own point is not "somebody else".
    assert.deepEqual(Object.fromEntries(held), { "email\nada@juniper-labs.example": [a], "phone\n+447700900111": [a] });
    assert.deepEqual(Object.fromEntries(await store.holders(points, a)), { "email\nada@juniper-labs.example": [b], "linkedin\nada-brandt": [b] });
    const read = await indexesOf(store.db.pool, statement!);
    for (const index of ["record_email", "record_phone", "record_linkedin", "contact_value"]) assert.ok(read.includes(index), `${index} is not read: ${read.join(", ")}`);
    assert.ok(!read.includes("record_pkey") && !read.includes("record_person"), `every record of the workspace is read: ${read.join(", ")}`);
  });

  it("who already has a new person's full name: the name's own index, accents and case aside", async () => {
    const store = await testStore();
    const now = new Date().toISOString();
    const first = await store.saveLead({ source: "own", sourceId: "zoe", name: "Zoé Moreau", company: "Lantern Studio" }, now);
    let second = "";
    const statements = await sent(async () => { second = await store.saveLead({ source: "file", sourceId: "row-7", name: "ZOE MOREAU", company: "Lantern Studio" }, now); });
    assert.equal(second, first);
    const twin = statements.find((s) => s.text.includes("lower(translate("));
    assert.ok(twin, "the name was not looked for");
    assert.deepEqual(await indexesOf(store.db.pool, twin), ["record_name"]);
  });
});
