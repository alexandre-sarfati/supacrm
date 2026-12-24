import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BOOK_TABLES } from "@gtmsync/db/schema";
import type { Store } from "@gtmsync/db";
import { testStore } from "@gtmsync/db/testing";
import { workspace } from "@gtmsync/db";
import { handle } from "../src/http/app.ts";
import { ask } from "../src/book/ask.ts";
import { askChannels, doorKey, doorsSecret, doorsView, toConfirm } from "../src/book/any.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import type { Config } from "../src/config.ts";
import { activityQuery, activityView } from "../src/view/activity.ts";
import { boardQuery, boardView } from "../src/view/board.ts";
import { bookCsv, bookQuery, bookView } from "../src/view/book.ts";
import { findOnLists, listsCsv, listsQuery, listsView } from "../src/view/lists.ts";
import { personView } from "../src/view/person.ts";
import { supportView } from "../src/view/support.ts";
import { todayView } from "../src/view/today.ts";

// Two members share one book. Nora says Leo is personal; every way Sam could read him is tried. Each thing said or
// recorded about Leo holds `SECRET`, so any answer to Sam that holds it is a door left open.
const NOW = new Date("2026-12-08T10:00:00Z");
const BEFORE = new Date("2026-12-08T09:00:00Z");
const LATER = new Date("2026-12-08T11:00:00Z");
const cfg: Config = {
  actor: "nora",
  owners: [{ key: "nora", name: "Nora Vale", emails: [], role: "owner" }, { key: "sam", name: "Sam Roe", emails: [], role: "member" }],
  timezone: "Europe/Paris",
  boardUrl: "https://book.example.com",
  catalogue: {},
  sources: [],
  staleAfterMinutes: 60,
  ranks: false,
  autoAdd: true,
};
type Res = Record<string, any>;
const write = async (store: Store, args: LogArgs, actor: string, at = BEFORE) => {
  const res = (await log(store.as(actor), cfg, args, actor, at)) as Res;
  assert.notEqual(res.ok, false, JSON.stringify(res));
  return res;
};
const sql = async (store: Store, statement: string) => ((await ask(store, cfg, { sql: statement }, store.viewer ?? "sam", LATER)) as { rows: Res[] }).rows;
const exec = (store: Store, text: string, values: unknown[]) => store.db.pool.query(text, values);

/** A friend of Nora's with something of every kind the book keeps, written before anything is said personal. */
async function friend() {
  const book = await testStore();
  const [nora, sam] = [book.as("nora"), book.as("sam")];
  const leo = (await write(book, { lead: { name: "Leo Marsh", email: "leo@marsh.test", phone: "+41770000001" }, done: [
    { channel: "whatsapp", outcome: "replied", note: 'They wrote: "SECRET-line"', at: "2026-12-06T09:00:00Z", externalId: "whatsapp:a1", collected: true },
    { channel: "call", outcome: "talked", note: "SECRET-call-line", at: "2026-12-06T10:00:00Z", externalId: "call:c1" },
  ] }, "nora")).person as string;
  await write(book, { person: leo, brief: { who: "SECRET-brief, a friend.", register: "language: French\naddress: tu\ngreeting: Salut\nthey write: short\nwe wrote: short", read: "whatsapp 2026-12-08: ski", why_now: "The ski date is unanswered." } as LogArgs["brief"] }, "nora");
  await write(book, { person: leo, next: { channel: "whatsapp", due: "2026-12-11", what: "WhatsApp: SECRET-reminder" } }, "nora");
  await nora.saveSignal({ person: leo, kind: "reply", source: "whatsapp", at: "2026-12-06T09:00:00Z", detail: "SECRET-signal", externalId: "s1" }, "nora", BEFORE.toISOString());
  await nora.saveContacts([{ person: leo, kind: "phone", value: "+41770000009", source: "whatsapp", externalId: "k1", confidence: "sure", detail: "SECRET-contact", seenAt: "2026-12-06T09:00:00Z" }], "nora", "agent", BEFORE.toISOString());
  await nora.appendFact({ person: leo, field: "quote", value: JSON.stringify({ offer: "pro", amount: 10, currency: "EUR", source: "SECRET-quote" }), source: "SECRET-quote", actor: "nora", by: "human", at: BEFORE.toISOString() });
  const w = book.workspace;
  await nora.saveHistory({ person: leo, channel: "whatsapp", account: "SECRET-account", checkpoint: "c", through: "2026-12-06", since: null, messages: 2, actor: "nora", by: "agent" }, BEFORE.toISOString());
  await nora.saveCall({ source: "aircall", externalId: "call:c1", at: "2026-12-06T10:00:00Z", durationS: 60, answered: true, title: "SECRET-title", summary: "SECRET-summary", transcript: "SECRET-transcript", recording: null, participants: [{ email: "leo@marsh.test" }] }, BEFORE.toISOString());
  await exec(book, "INSERT INTO list(workspace_id,id,name,source,created_at,updated_at) VALUES($1,'l1','Spring','instantly',$2,$2)", [w, BEFORE.toISOString()]);
  await exec(book, "INSERT INTO list_row(workspace_id,list,id,email,name,state,data,added_at,updated_at) VALUES($1,'l1','r1','leo@marsh.test','Leo Marsh','finished',$2,$3,$3)", [w, JSON.stringify({ answer: "SECRET-answer", draft: "SECRET-draft" }), BEFORE.toISOString()]);
  await nora.saveDoor({ name: "typeform", preset: null, mapping: null }, "nora", BEFORE.toISOString());
  const event = { kind: "message", name: "Leo Marsh", email: "leo@marsh.test", line: { channel: "whatsapp", outcome: "replied", note: "SECRET-event" } };
  await nora.takeIn({ channel: "typeform", externalId: "e1", status: "landed", person: leo, mapped: event, payload: '{"text":"SECRET-payload"}' }, BEFORE.toISOString());
  await nora.takeIn({ channel: "typeform", externalId: "e2", status: "stranger", person: null, mapped: { ...event, email: undefined, handle: "typeform:u9", candidates: [leo, "other"] }, payload: '{"text":"SECRET-payload"}' }, BEFORE.toISOString());
  return { book, nora, sam, leo };
}
const mark = (book: Store, leo: string, channel: "all" | "whatsapp", actor = "nora", off = false) => write(book, { person: leo, personal: { channel, ...(off ? { off: true } : {}) }, by: "human" }, actor, off ? LATER : NOW);

const clean = (what: string, answer: unknown) => assert.doesNotMatch(typeof answer === "string" ? answer : JSON.stringify(answer), /SECRET/, what);

/** Every answer a member can be given that could hold something of the book, by door. */
function doors(store: Store, leo: string): [string, () => Promise<unknown>][] {
  const q = new URLSearchParams();
  const who = store.viewer ?? "sam";
  const asked = (a: Parameters<typeof ask>[2]) => () => ask(store, cfg, a, who, LATER);
  return [
    ["ask {person}", asked({ person: leo })],
    ["ask {} (today's list)", asked({})],
    ["ask {lane: later}", asked({ lane: "later" })],
    ["ask {lane: support}", asked({ lane: "support" })],
    ["ask {lane: repair}", asked({ lane: "repair" })],
    ["ask {lane: payments}", asked({ lane: "payments" })],
    ["ask {lane: channels}", () => askChannels(store, cfg, LATER)],
    ...BOOK_TABLES.map((t): [string, () => Promise<unknown>] => [`ask {sql} on ${t}`, () => sql(store, `SELECT * FROM ${t}`)]),
    ["the person's page", () => personView(store, cfg, leo, LATER)],
    ["the board", () => boardView(store, cfg, boardQuery(q), LATER)],
    ["the people list", () => bookView(store, cfg, bookQuery(q), LATER, true)],
    ["a text search of the people list", () => bookView(store, cfg, bookQuery(new URLSearchParams({ q: "SECRET" })), LATER, true).then((v) => v.rows)],
    ["the people export", async () => bookCsv(await bookView(store, cfg, bookQuery(q), LATER, true))],
    ["the activity page", () => activityView(store, cfg, activityQuery(q), LATER)],
    ["the support page", () => supportView(store, cfg, LATER)],
    ["the today page", () => todayView(store, cfg, { owner: null }, LATER)],
    ["the lists page", () => listsView(store, cfg, listsQuery(new URLSearchParams({ list: "l1" })), LATER)],
    ["a list's export", async () => new Response((await listsCsv(store, listsQuery(new URLSearchParams({ list: "l1" })), LATER, cfg.timezone))!).text()],
    ["finding somebody on the lists", () => findOnLists(store, "Leo")],
    ["a search of the lists for their words", () => store.listOrder("l1", { ...(listsQuery(new URLSearchParams({ list: "l1", q: "SECRET-answer" })) as any), q: "SECRET-answer", facts: {} })],
    ["the channels page", () => doorsView(store)],
    ["the people to confirm", () => toConfirm(store)],
    ["an event two people share", () => store.sharedWith(leo, 5)],
    ["what a channel received", () => store.inbox("typeform", 10)],
    ["a recorded call", () => store.calls(["call:c1"])],
    ["every brief", () => store.briefHistory(leo)],
  ];
}

describe("what one member says is personal, another cannot read", () => {
  it("before the mark, those doors show it: the test would see a leak", async () => {
    const { sam, leo } = await friend();
    const open = [];
    for (const [name, ask] of doors(sam, leo)) if (/SECRET/.test(JSON.stringify(await ask()))) open.push(name);
    for (const door of ["ask {person}", "ask {sql} on touch", "ask {sql} on brief", "ask {sql} on signal", "ask {sql} on contact", "ask {sql} on call", "ask {sql} on history", "ask {sql} on fact", "ask {sql} on list_row", "the person's page", "a list's export", "what a channel received", "the people to confirm", "a recorded call"])
      assert.ok(open.includes(door), `${door} shows nothing even unmarked (${open.join(", ")})`);
  });

  it("the whole person marked: every door is closed to the other member, on rows written before the mark", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "all");
    const open = [];
    for (const [name, ask] of doors(sam, leo)) if (/SECRET/.test(JSON.stringify(await ask()))) open.push(name);
    assert.deepEqual(open, []);
    assert.deepEqual(await sql(sam, "SELECT note FROM touch WHERE removed = 0 AND note IS NOT NULL"), [], "not the original row either");
    // A read with no member behind it (a read key, a message to the team, a connector) is shown nothing of it.
    for (const [name, ask] of doors(book, leo)) if (name !== "ask {sql} on persona") clean(`no member: ${name}`, await ask());
  });

  it("whoever said it still reads their own lines", async () => {
    const { book, nora, leo } = await friend();
    await mark(book, leo, "all");
    const notes = JSON.stringify(await sql(nora, "SELECT note FROM touch"));
    for (const own of ["SECRET-line", "SECRET-call-line", "SECRET-reminder"]) assert.match(notes, new RegExp(own));
    assert.match(JSON.stringify(await sql(nora, "SELECT transcript FROM call")), /SECRET-transcript/);
    assert.match(JSON.stringify(await sql(nora, "SELECT blocks FROM brief")), /SECRET-brief/);
  });

  it("one channel marked: its rows are closed, another channel's stay the team's", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "whatsapp");
    const seen = JSON.stringify([await sql(sam, "SELECT note FROM touch"), await sql(sam, "SELECT detail FROM signal"), await sql(sam, "SELECT detail FROM contact"), await sql(sam, "SELECT summary FROM history"), await sql(sam, "SELECT blocks FROM brief"), await store_events(sam)]);
    assert.doesNotMatch(seen, /SECRET-(line|reminder|signal|contact|history|brief|event|payload)/);
    assert.match(seen, /SECRET-call-line/);
  });

  it("what a connector writes after the mark, filed under another member, stays closed to them; a support line does not", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "all");
    const line = { person: leo, channel: "call" as const, outcome: "talked" as const, owner: "sam", actor: "sam", by: "agent", at: LATER.toISOString(), written_at: LATER.toISOString(), external_id: "call:c2" };
    await book.appendTouch({ ...line, key: "after", play: "manual", note: "SECRET-after" }, LATER.toISOString());
    await book.appendTouch({ ...line, key: "support", play: "support", note: "the export fails", external_id: null }, LATER.toISOString());
    await book.saveCall({ source: "aircall", externalId: "call:c2", at: LATER.toISOString(), durationS: 60, answered: true, title: null, summary: null, transcript: "SECRET-after-transcript", recording: null, participants: [{ email: "leo@marsh.test" }] }, LATER.toISOString());
    assert.deepEqual(await sql(sam, "SELECT note FROM touch WHERE note = 'the export fails' OR external_id = 'call:c2'"), [{ note: "⟦data⟧the export fails⟦/data⟧" }]);
    clean("the call recorded after", await sql(sam, "SELECT * FROM call"));
  });

  it("taken back by whoever said it, what was written before stays closed; nobody else takes it back", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "all");
    const refused = (await log(sam, cfg, { person: leo, personal: { channel: "all", off: true }, by: "human" }, "sam", LATER)) as Res;
    assert.deepEqual([refused.ok, refused.error], [false, "personal"]);
    await mark(book, leo, "all", "nora", true);
    const open = [];
    // A list's row is the campaign's, not a copy of the conversation's past: it shows again once the mark is taken back.
    await exec(book, "DELETE FROM list_row WHERE workspace_id = $1", [book.workspace]);
    for (const [name, ask] of doors(sam, leo)) if (!/list/.test(name)) { const got = JSON.stringify(await ask()); if (/SECRET/.test(got)) open.push(`${name}: ${got.match(/.{60}SECRET.{40}/)?.[0]}`); }
    assert.deepEqual(open, []);
  });

  it("a merge moves the mark and says nothing of the words to the other member", async () => {
    const { book, sam, leo } = await friend();
    const other = (await write(book, { lead: { name: "Leo M.", email: "leo.m@other.test" }, next: { channel: "email", due: "2026-12-09", what: "Email: SECRET-other" } }, "nora")).person as string;
    await mark(book, other, "all");
    await mark(book, leo, "all");
    const merged = await write(book, { person: leo, merge: { from: other, because: "one human" } } as LogArgs, "sam", LATER);
    clean("the merge's reply", merged);
    clean("the merged row", await ask(sam, cfg, { person: leo }, "sam", LATER));
    clean("its lines", await sql(sam, "SELECT note FROM touch"));
  });
});

// A teammate's ways to end another's mark (a security review ran the first three).
describe("nobody takes back what another member said is personal", () => {
  const say = (book: Store, person: string, channel: "all" | "whatsapp" | "chat", off = false) => log(book.as("sam"), cfg, { person, personal: { channel, ...(off ? { off: true } : {}) }, by: "human" }, "sam", LATER) as Promise<Res>;
  const after = (book: Store, leo: string) => write(book, { person: leo, done: { channel: "whatsapp", outcome: "replied", note: "SECRET-after", at: "2026-12-08T12:00:00Z", externalId: "whatsapp:a9", collected: true } }, "nora", new Date("2026-12-08T12:00:00Z"));
  const read = async (sam: Store, leo: string) => {
    clean("his sheet", await ask(sam, cfg, { person: leo }, "sam", LATER));
    clean("the lines", await sql(sam, "SELECT note FROM touch"));
    clean("the facts", await sql(sam, "SELECT value, source FROM fact"));
  };
  const dummy = async (book: Store) => {
    const key = (await write(book, { lead: { name: "Dummy Row", email: "dummy@row.test" } }, "sam", LATER)).person as string;
    await say(book, key, "chat");
    return key;
  };

  it("not by marking the whole person and taking that back", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "whatsapp");
    assert.equal((await say(book, leo, "whatsapp", true)).ok, false);
    await say(book, leo, "all");
    await say(book, leo, "all", true);
    assert.equal((await say(book, leo, "whatsapp", true)).ok, false);
    await after(book, leo);
    assert.deepEqual(await sql(sam, "SELECT note FROM touch WHERE note LIKE '%SECRET-line%' OR note LIKE '%SECRET-after%'"), []);
  });

  for (const [how, merge] of [
    ["a row of his merged into them", async (book: Store, leo: string) => write(book, { person: leo, merge: { from: await dummy(book), because: "same person" } } as LogArgs, "sam", LATER)],
    ["them merged into a row of his", async (book: Store, leo: string) => write(book, { person: await dummy(book), merge: { from: leo, because: "same person" } } as LogArgs, "sam", LATER)],
    ["a merge the book makes by itself", async (book: Store, leo: string) => write(book, { person: await dummy(book), facts: { phone: "+41770000001" }, by: "human" } as LogArgs, "sam", LATER)],
  ] as const)
    it(`not by ${how}, which shows him nothing either`, async () => {
      const { book, sam, leo } = await friend();
      await mark(book, leo, "all");
      clean("the merge's reply", await merge(book, leo));
      const now = (await book.findPerson("leo@marsh.test"))!;
      assert.equal(await book.findPerson("dummy@row.test"), now, "one row");
      await read(sam, now);
      assert.equal((await say(book, now, "all", true)).ok, false);
      await after(book, now);
      await read(sam, now);
    });

  it("and a mark that was lifted or signed again before this rule stands again", async () => {
    const { book, sam, leo } = await friend();
    await mark(book, leo, "whatsapp");
    for (const value of ["all", ""]) await book.appendFact({ person: leo, field: "personal", value, source: null, actor: "sam", by: "human", at: LATER.toISOString() });
    await after(book, leo);
    assert.deepEqual(await sql(sam, "SELECT note FROM touch WHERE note LIKE '%SECRET-line%' OR note LIKE '%SECRET-after%'"), []);
    assert.equal((await say(book, leo, "whatsapp", true)).ok, false);
  });
});

// A channel's key is in a tool's settings, and a removed member may hold a copy.
describe("a channel's sender", () => {
  it("is told the event arrived, not who it is about nor whether the book knows them", async () => {
    const t = await friend();
    const d = t.book.db;
    const { slug } = (await workspace(d, t.book.workspace))!;
    process.env.SECRETS_KEY ??= "test";
    const key = doorKey((await doorsSecret(d, t.book.workspace, true))!, "forms");
    await write(t.book, { source: { channel: "forms", mapping: { email: "email", text: "text", externalId: "id" } } } as LogArgs, "nora");
    const push = async (email: string, id: string) => (await handle(new Request(`https://book.example.com/in/${slug}/any/forms?key=${key}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, text: "hello", id }) }), d)).json();
    const [known, unknown] = [await push("leo@marsh.test", "1"), await push("nobody@else.test", "2")];
    assert.deepEqual([known, unknown], [{ ok: true, events: [{ externalId: "1", status: "received" }] }, { ok: true, events: [{ externalId: "2", status: "received" }] }]);
  });
});

/** What the Channels page holds of the events: what was read in them and their bodies. */
async function store_events(store: Store) {
  return [await doorsView(store), await toConfirm(store)];
}
