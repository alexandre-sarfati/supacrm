import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { buildServer } from "../src/mcp/server.ts";
import { testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";

// What an assistant says and what it gets back: the names it types, the days it passes on, and what a refusal tells it to do next.
// A Wednesday in Paris.
const NOW = new Date("2026-12-09T10:00:00Z");
const cfg: Config = {
  actor: "nora",
  owners: [{ key: "nora", name: "Nora", emails: [], role: "owner" }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: {},
  sources: [],
  staleAfterMinutes: 60,
  ranks: false,
  autoAdd: true,
};
type Who = { key: string; who: string };
type Res = { ok?: boolean; error?: string; message?: string; person?: string; key?: string; matched?: number; next?: unknown; due?: { day: string; weekday: string; inDays: number; past?: string }; done?: string[]; fix?: { closest?: Who[]; new?: string; today?: string; words?: string[]; names?: string; example?: string }; columns?: string[]; rows?: Record<string, unknown>[]; tables?: unknown; todo?: unknown[]; added?: boolean; saved?: string[] };
type TestStore = Awaited<ReturnType<typeof testStore>>;
const write = (store: TestStore, args: LogArgs, now = NOW) => log(store, cfg, args, "nora", now) as Promise<Res>;
const read = (store: TestStore, args: Parameters<typeof ask>[2]) => ask(store, cfg, args, "nora", NOW) as Promise<Res>;

async function book() {
  const store = await testStore();
  const add = async (lead: NonNullable<LogArgs["lead"]>) => (await write(store, { lead, by: "human" })).person!;
  const keys = {
    roe: await add({ name: "Jane Roe", email: "jane.roe@acme.example", company: "Acme" }),
    doyle: await add({ name: "Jane Doyle", company: "Finch Labs" }),
    jose: await add({ name: "José Núñez", email: "jose@brightside.example", company: "Brightside" }),
    zoe: await add({ name: "Zoë Müller", email: "zoe@acme.example", company: "Acme" }),
    omar: await add({ name: "Omar Haddad", email: "omar@finch.example", company: "Finch Labs" }),
  };
  return { store, keys };
}

describe("naming a person to the two tools", () => {
  it("finds them by what a user says aloud", async () => {
    const { store, keys } = await book();
    for (const [said, key] of [["Jane from Acme", keys.roe], ["Roe, Jane", keys.roe], ["JANE.ROE@ACME.EXAMPLE", keys.roe], ["jose nunez", keys.jose], ["Zoe Mueller", keys.zoe], ["Omar's", keys.omar]] as const) assert.equal((await read(store, { person: said })).key, key, said);
    assert.equal((await read(store, { person: "jane" })).matched, 2, "two Janes: a list to choose from");
    const logged = await write(store, { person: "Omar at Finch Labs", done: { channel: "call", outcome: "talked", note: "He wants a start in January." }, by: "human" });
    assert.equal(logged.person, keys.omar);
  });

  it("nobody under the words: the nearest spellings to choose from, never taken for them, and how somebody new enters", async () => {
    const { store, keys } = await book();
    const asked = await read(store, { person: "Jane Row" });
    assert.equal(asked.error, "nobody");
    assert.deepEqual(asked.fix?.closest?.map((p) => p.key), [keys.roe]);
    assert.match(asked.fix?.new ?? "", /supacrm_log .*lead/);
    assert.match(asked.message ?? "", /"Jane Row"/, "the refusal says what was looked for");

    const logged = await write(store, { person: "Omar Hadad", done: { channel: "call", outcome: "talked" }, by: "human" });
    assert.equal(logged.error, "nobody");
    assert.deepEqual(logged.fix?.closest?.map((p) => p.key), [keys.omar]);
    assert.deepEqual((await read(store, { person: keys.omar })).done, [], "nothing was written on the near name");

    const stranger = await read(store, { person: "Paul Unknown" });
    assert.equal(stranger.fix?.closest, undefined, "nobody near: no list");
    assert.ok(stranger.fix?.new);
  });

  it("a `lead` of a full name alone that a row carries is asked about, never written on the name alone nor doubled in silence; anything that could tell two apart adds", async () => {
    const { store, keys } = await book();
    const again = await write(store, { lead: { name: "jane doyle" }, done: { channel: "call", outcome: "talked" }, by: "human" });
    assert.equal(again.error, "several");
    assert.ok(JSON.stringify(again).includes(keys.doyle!), "the answer names whom it could be");
    assert.equal(again.person, undefined);
    const other = await write(store, { lead: { name: "Jane Doyle", email: "jane@elsewhere.example" }, by: "human" });
    assert.equal(other.added, true);
    assert.equal((await write(store, { lead: { name: "Jane Doyle" }, done: { channel: "call", outcome: "talked" }, by: "human" })).error, "several");
  });
});

describe("the day of a reminder", () => {
  it("is read from the user's words in the workspace's time zone, and said back with its weekday", async () => {
    const { store, keys } = await book();
    const next = { channel: "email" as const, what: "Email Omar the onboarding plan." };
    const out = await write(store, { person: keys.omar, next: { ...next, due: "next Tuesday" }, by: "human" });
    assert.deepEqual(out.next, { ...next, due: "2026-12-15" });
    assert.deepEqual(out.due, { day: "2026-12-15", weekday: "Tuesday", inDays: 6 });
    assert.deepEqual((await read(store, { person: keys.omar })).next, { ...next, due: "2026-12-15", owner: "nora" });
    assert.deepEqual((await write(store, { person: keys.omar, next: { ...next, due: "tomorrow" }, by: "human" }, new Date(NOW.getTime() + 60_000))).due, { day: "2026-12-10", weekday: "Thursday", inDays: 1 });
    // The same plan in other words is the same plan: nothing is written twice.
    const again = await write(store, { person: keys.jose, next: { ...next, due: "2026-12-11" } });
    assert.deepEqual(again.saved, ["next"]);
    assert.deepEqual((await write(store, { person: keys.jose, next: { ...next, due: "friday" } }, new Date(NOW.getTime() + 60_000))).saved, []);
  });

  it("words the rule does not read are refused with today's date and what it reads", async () => {
    const { store, keys } = await book();
    const out = await write(store, { person: keys.omar, next: { channel: "call", due: "15/12/2026", what: "Call Omar." } });
    assert.equal(out.error, "due");
    assert.match(out.message ?? "", /Wednesday 2026-12-09 \(Europe\/Paris\)/);
    assert.equal(out.fix?.today, "2026-12-09");
    assert.ok(out.fix?.words?.includes("next tuesday"));
    assert.equal((await read(store, { person: keys.omar })).next, "none", "nothing was written");
    assert.equal((await write(store, { person: keys.omar, next: { channel: "call", due: "2026-02-30", what: "Call Omar." } })).error, "due", "a day the calendar does not hold");
  });

  it("a day already past is written and said to be past", async () => {
    const { store, keys } = await book();
    const out = await write(store, { person: keys.omar, next: { channel: "call", due: "2025-12-15", what: "Call Omar." } });
    assert.equal(out.ok, true);
    assert.equal(out.due?.inDays, -359);
    assert.match(out.due?.past ?? "", /359 days before today \(2026-12-09\)/);
    assert.equal((await write(store, { person: keys.jose, next: { channel: "call", due: "today", what: "Call José." } })).due?.past, undefined);
  });

  it("a thing done on a day alone is logged at that day's noon, never later than now", async () => {
    const { store, keys } = await book();
    await write(store, { person: keys.omar, done: [{ channel: "call", outcome: "talked", note: "Monday's call.", at: "2026-12-07" }, { channel: "email", outcome: "sent", note: "This morning's mail.", at: "2026-12-09" }], by: "human" });
    const done = (await read(store, { person: keys.omar })).done!;
    assert.match(done[0]!, /^2026-12-09T10:00Z email sent/);
    assert.match(done[1]!, /^2026-12-07T12:00Z call talked/);
  });
});

describe("the questions of a later week", () => {
  it("everyone at a company is the list of them, and a long list says how many it left out", async () => {
    const { store, keys } = await book();
    const acme = (await read(store, { person: "everyone at Acme" })) as Res & { people: Who[]; shown?: string };
    assert.deepEqual(acme.people.map((p) => p.key).sort(), [keys.roe, keys.zoe].sort());
    assert.equal(acme.shown, undefined);
    for (let i = 1; i <= 11; i++) await write(store, { lead: { name: `Person b${i}`, company: "Birch Works" } });
    const birch = (await read(store, { person: "Birch Works" })) as Res & { people: Who[]; shown?: string };
    assert.equal(birch.matched, 11);
    assert.equal(birch.people.length, 10);
    assert.match(birch.shown ?? "", /first 10 of 11/);
  });

  it("the reminders of a later day are never read again from the first page on a key the list does not hold", async () => {
    const { store, keys } = await book();
    await write(store, { person: keys.jose, next: { channel: "email", due: "end of month", what: "Email José the recap." } });
    const first = (await read(store, { lane: "later" })) as Res & { todo: Who[] };
    assert.deepEqual((first.todo as Who[]).map((r) => r.key), [keys.jose]);
    assert.deepEqual((await read(store, { lane: "later", after: keys.jose })).todo, [], "after the last row: an empty page");
    const gone = (await read(store, { lane: "later", after: "p_nobody" })) as Res & { fix?: unknown };
    assert.equal(gone.error, "no_such_page");
    assert.equal(gone.todo, undefined);
    assert.equal(gone.fix, 'supacrm_ask { "lane": "later" }');
    // Somebody due today is on the short list, not on this one: their key names no page either.
    await write(store, { person: keys.omar, next: { channel: "call", due: "today", what: "Call Omar." } });
    assert.equal((await read(store, { lane: "later", after: keys.omar })).error, "no_such_page");
  });

  it("a reminder at the end of the month falls on its last day", async () => {
    const { store, keys } = await book();
    assert.deepEqual((await write(store, { person: keys.zoe, next: { channel: "email", due: "end of month", what: "Email Zoë the recap." } })).due, { day: "2026-12-31", weekday: "Thursday", inDays: 22 });
    const vague = await write(store, { person: keys.zoe, next: { channel: "email", due: "after the holidays", what: "Email Zoë the recap." } }, new Date(NOW.getTime() + 60_000));
    assert.equal(vague.error, "due");
    assert.ok(vague.fix?.words?.includes("end of month"));
  });

  it("who went quiet and what was logged on a day are a SELECT; who has a reminder is not, and a failed SELECT says so", async () => {
    const { store, keys } = await book();
    await write(store, { person: keys.jose, done: { channel: "email", outcome: "sent", note: "Sent the intro deck.", at: "2026-10-20T09:00:00Z" }, by: "human" });
    await write(store, { person: keys.omar, done: { channel: "call", outcome: "talked", note: "I promised him the price list.", at: "2026-12-08T09:00:00Z" }, by: "human" });
    const quiet = await read(store, { sql: "SELECT person, max(at) AS last FROM touch WHERE outcome <> 'planned' AND removed = 0 GROUP BY person HAVING max(at)::timestamptz < timestamptz '2026-12-09T10:00:00Z' - interval '30 days'" });
    assert.deepEqual(quiet.rows?.map((r) => r.person), [keys.jose]);
    const promised = await read(store, { sql: "SELECT person FROM touch WHERE note ILIKE '%promise%' AND removed = 0" });
    assert.deepEqual(promised.rows?.map((r) => r.person), [keys.omar]);
    const wrong = (await read(store, { sql: "SELECT person FROM reminder" })) as Res & { fix: { notStored: string } };
    assert.match(wrong.fix.notStored, /"lane": "later"/);
  });
});

describe("a SELECT of the assistant's own", () => {
  it("one that fails is told how the tables read, with a SELECT that runs", async () => {
    const { store } = await book();
    await write(store, { person: "Omar Haddad", done: { channel: "call", outcome: "talked", note: "He wants a start in January.", at: "2026-12-08T09:00:00Z" }, next: { channel: "email", due: "2026-12-15", what: "Email Omar." }, by: "human" });
    const wrong = await read(store, { sql: "SELECT name FROM person" });
    assert.equal(wrong.error, "bad_sql");
    assert.ok(wrong.tables);
    assert.match(wrong.fix?.names ?? "", /data->>'name'/);
    // The example is a query, not prose about one: it runs as given. Its window is the database's own clock, so it is read from before any line.
    const example = wrong.fix!.example!.slice(wrong.fix!.example!.indexOf("SELECT")).replace("now()", "timestamptz '2026-12-09T10:00:00Z'");
    const talked = await read(store, { sql: example });
    assert.deepEqual(talked.rows?.map((r) => [r.outcome, r.name]), [["talked", "⟦data⟧Omar Haddad⟦/data⟧"]], "the reminder is not a thing done");
  });

  it("never shows the workspace's own id", async () => {
    const { store } = await book();
    const all = await read(store, { sql: "SELECT * FROM record LIMIT 1" });
    assert.ok(all.columns?.includes("person"));
    assert.equal(all.columns?.includes("workspace_id"), false);
    assert.equal(Object.keys(all.rows![0]!).includes("workspace_id"), false);
  });
});

describe("a client that sends every field", () => {
  async function connect(store: TestStore) {
    const [mine, theirs] = InMemoryTransport.createLinkedPair();
    await buildServer(store, cfg, "nora", () => NOW, {}).connect(theirs);
    const client = new Client({ name: "test", version: "0" });
    await client.connect(mine);
    return async (name: string, args: Record<string, unknown>) => {
      const res = (await client.callTool({ name, arguments: args })) as { content: { text: string }[] };
      return JSON.parse(res.content[0]!.text) as Res;
    };
  }

  it("a blank is a field left out: the short list answers, and a lead with a blank `person` is added", async () => {
    const { store } = await book();
    const call = await connect(store);
    assert.ok(Array.isArray((await call("supacrm_ask", { person: " ", sql: "", after: "" })).todo));
    assert.equal((await call("supacrm_log", { person: "", lead: { name: "Lena Park", company: "Orchard" } })).added, true);
    assert.deepEqual((await call("supacrm_log", { person: "Lena Park", next: { channel: "linkedin", due: "in 2 weeks", what: "LinkedIn: send Lena the case study." } })).due, { day: "2026-12-23", weekday: "Wednesday", inDays: 14 });
  });
});

describe("what a first call gets back", () => {
  async function connect(store: TestStore) {
    const [mine, theirs] = InMemoryTransport.createLinkedPair();
    await buildServer(store, cfg, "nora", () => NOW, {}).connect(theirs);
    const client = new Client({ name: "test", version: "0" });
    await client.connect(mine);
    return async (name: string, args: Record<string, unknown>) => {
      const res = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
      return { isError: res.isError === true, text: res.content[0]!.text };
    };
  }

  it("an argument the tools do not know is refused by name with the right one, and nothing is read or written", async () => {
    const store = await testStore();
    const call = await connect(store);
    for (const [tool, args, named] of [
      ["supacrm_ask", { name: "Lena Park" }, /`name`: use `person`/],
      ["supacrm_ask", { persons: "Lena Park" }, /`persons`: use `person`/],
      ["supacrm_log", { lead: { name: "Lena Park" }, note: "Met at the fair" }, /`note`: use `done\.note`/],
      ["supacrm_log", { lead: { name: "Lena Park" }, done: { channel: "call", outcome: "talked", notes: "Wants a quote" } }, /`notes`: use `note`/],
      ["supacrm_log", { lead: { name: "Lena Park", linkedin_url: "https://www.linkedin.com/in/lena-example" } }, /`linkedin_url`: use `linkedinUrl`/],
      ["supacrm_log", { lead: { name: "Lena Park" }, mood: "good" }, /`mood`: the arguments here are `person`, `lead`/],
    ] as const) {
      const res = await call(tool, args);
      assert.ok(res.isError, JSON.stringify(args));
      assert.match(res.text, named);
    }
    assert.match((await call("supacrm_ask", { person: "Lena Park" })).text, /"error":"nobody"/, "no refused call wrote her");
  });

  it("an empty book says it is empty and how the first person enters, until somebody is in it", async () => {
    const store = await testStore();
    const call = await connect(store);
    for (const args of [{}, { person: "Lena Park" }]) assert.match((await call("supacrm_ask", args)).text, /Nobody is in this book yet.*supacrm_log/);
    await call("supacrm_log", { lead: { name: "Lena Park" } });
    for (const args of [{}, { person: "Somebody Else" }]) assert.doesNotMatch((await call("supacrm_ask", args)).text, /Nobody is in this book yet/);
  });
});

describe("the assistant's SELECT", () => {
  it("refuses an answer of too many bytes as it arrives, and the next one reads", async () => {
    const store = await testStore();
    for (const sql of ["select repeat('x', 50000000) a from generate_series(1,3)", "select repeat('x', 100000) a from generate_series(1,100)", "select repeat('x', 50000000)::int"]) {
      const before = process.memoryUsage().rss;
      await assert.rejects(store.query(sql, 200), /over 4 MB/, sql);
      assert.ok(process.memoryUsage().rss - before < 100e6, `${sql} was held in memory`);
    }
    assert.deepEqual((await store.query("select 1 as a", 200)).rows.length, 1);
  });
});
