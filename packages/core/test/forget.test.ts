import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { testDb, testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";

const NOW = new Date("2026-12-08T10:00:00Z");
const cfg: Config = {
  actor: "nora",
  owners: [
    { key: "nora", name: "Nora", emails: [], role: "owner" },
    { key: "sam", name: "Sam", emails: [] },
  ],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: {},
  sources: [],
  staleAfterMinutes: 60,
  ranks: false,
  autoAdd: true,
};
type Res = { ok?: boolean; error?: string; person?: string; rows?: number; stillAt?: unknown };
const write = (store: Awaited<ReturnType<typeof testStore>>, args: LogArgs, actor = "nora") => log(store, cfg, args, actor, NOW) as Promise<Res>;

describe("forgetting a person", () => {
  it("erases the person and everything under them, keeps the others, and leaves one line that names nobody", async () => {
    const store = await testStore();
    const jane = await write(store, { lead: { name: "Jane Roe", email: "jane.roe@acme.test", company: "Acme" }, done: { channel: "meeting", outcome: "talked", note: "She wants a demo." }, next: { channel: "email", due: "2026-12-14", what: "Email Jane about the demo." }, contact: [{ kind: "phone", value: "+33612345678", source: "founder", seenAt: NOW.toISOString(), confidence: "sure" }], by: "human" });
    const omar = await write(store, { lead: { name: "Omar Haddad", email: "omar@finch.test" }, done: { channel: "call", outcome: "talked", note: "Asked for pricing." }, by: "human" });
    assert.equal(jane.ok, true);
    assert.equal(omar.ok, true);

    const gone = await write(store, { person: "jane.roe@acme.test", forget: true, by: "human" });
    assert.equal(gone.ok, true);
    assert.ok((gone.rows ?? 0) >= 3, "her record, her line, her reminder and her phone went");
    assert.equal(gone.stillAt, undefined, "logged by hand: no source to bring her back");

    for (const ref of ["jane.roe@acme.test", jane.person!, "Jane Roe", "+33612345678"]) assert.equal(((await ask(store, cfg, { person: ref }, "nora", NOW)) as Res).error, "nobody", `nothing answers to ${ref}`);
    const left = (await ask(store, cfg, { sql: "SELECT (SELECT count(*)::int FROM person) AS people, (SELECT count(*)::int FROM touch) AS lines, (SELECT count(*)::int FROM record) AS records, (SELECT count(*)::int FROM contact) AS points" }, "nora", NOW)) as { rows: Record<string, number>[] };
    assert.deepEqual(left.rows[0], { people: 1, lines: 1, records: 1, points: 0 }, "only Omar is left");
    assert.equal(((await ask(store, cfg, { person: "omar@finch.test" }, "nora", NOW)) as { key?: string }).key, omar.person);

    const audit = (await (await testDb()).pool.query<{ value: string }>("SELECT value FROM meta WHERE workspace_id=$1 AND starts_with(key, 'forgotten:')", [store.workspace])).rows;
    assert.equal(audit.length, 1);
    assert.deepEqual(Object.keys(JSON.parse(audit[0]!.value)).sort(), ["at", "by", "rows"]);
    assert.doesNotMatch(JSON.stringify(audit), /jane|roe|acme|3361/i, "the line kept names nobody");

    const again = await write(store, { lead: { name: "Jane Roe", email: "jane.roe@acme.test" }, by: "human" });
    assert.equal(again.ok, true, "she can be met again");
    assert.notEqual(again.person, jane.person, "as somebody new");
  });

  it("is the owner's, on the user's own word, and alone in its call", async () => {
    const store = await testStore();
    const jane = await write(store, { lead: { name: "Jane Roe", email: "jane.roe@acme.test" }, by: "human" });
    assert.equal((await write(store, { person: jane.person!, forget: true })).error, "human_only", "an assistant's own idea is refused");
    assert.equal((await write(store, { person: jane.person!, forget: true, by: "human" }, "sam")).error, "owner_only", "a member who does not run the workspace");
    assert.equal((await write(store, { person: jane.person!, forget: true, by: "human", done: { channel: "call", outcome: "talked" } })).error, "forget_alone");
    assert.equal((await write(store, { lead: { name: "New One", email: "new@one.test" }, forget: true, by: "human" })).error, "forget_alone", "nobody new is forgotten");
    assert.equal(((await ask(store, cfg, { person: jane.person! }, "nora", NOW)) as { key?: string }).key, jane.person, "every refusal left her as she was");
  });
});
