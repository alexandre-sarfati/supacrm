import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { boardQuery, boardView } from "../src/view/board.ts";
import { testStore } from "@gtmsync/db/testing";
import type { Config } from "../src/config.ts";

const NOW = new Date("2026-12-08T10:00:00Z");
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
type Res = { ok?: boolean; error?: string; person?: string; linesTakenOut?: number; personal?: unknown; next?: unknown; unchanged?: string; history?: { new: number } };
type Person = { key: string; done: string[]; next: unknown; personal?: { what: unknown; decidedBy: string; on: string } };
type Store = Awaited<ReturnType<typeof testStore>>;
const write = (store: Store, args: LogArgs, at = NOW) => log(store, cfg, args, "nora", at) as Promise<Res>;
const read = async (store: Store, ref: string) => (await ask(store, cfg, { person: ref }, "nora", NOW)) as Person;
/** The whole to-do: the short list and the reminders of a later day it only counts. */
const todo = async (store: Store) => (await Promise.all([{}, { lane: "later" as const }].map(async (a) => ((await ask(store, cfg, a, "nora", NOW)) as { todo: { key: string }[] }).todo))).flat().map((p) => p.key);
const chat = (id: string, at: string, outcome: "sent" | "replied", note: string) => ({ channel: "whatsapp" as const, outcome, note, at, externalId: `whatsapp:${id}`, collected: true as const });

/** A friend the collector copied: a chat of small talk, one mail, and a reminder an assistant planned on the chat. */
async function friend(store: Store) {
  const leo = await write(store, { lead: { name: "Leo Marsh", email: "leo@marsh.test", phone: "+41770000001" }, done: [chat("a1", "2026-12-06T09:00:00Z", "replied", 'They wrote: "Ski on Sunday?"'), chat("a2", "2026-12-06T09:05:00Z", "sent", 'The founder wrote: "Yes, 9 am"'), { channel: "email", outcome: "replied", note: "Subject \"Fwd: a newsletter\"", at: "2026-12-04T08:00:00Z", externalId: "gmail:m1", collected: true }] });
  const briefed = await write(store, { person: leo.person!, brief: { who: "Leo Marsh, a friend.", register: "language: French\naddress: tu\ngreeting: Salut\nthey write: short\nwe wrote: short", read: "whatsapp 2026-12-08: ski plans", why_now: "The ski date is unanswered." } as LogArgs["brief"] });
  assert.equal(briefed.ok, true, JSON.stringify(briefed));
  assert.notEqual(((await ask(store, cfg, { person: leo.person! }, "nora", NOW)) as { brief?: unknown }).brief, "none");
  await write(store, { person: leo.person!, next: { channel: "whatsapp", due: "2026-12-11", what: "WhatsApp: ask Leo when he wants the 30 minutes." } });
  return leo.person!;
}

describe("a conversation a member says is personal", () => {
  it("is his word alone, with a person, alone in its call", async () => {
    const store = (await testStore()).as("nora");
    const leo = await friend(store);
    assert.equal((await write(store, { person: leo, personal: { channel: "all" } })).error, "human_only", "an assistant's own idea is refused");
    assert.equal((await write(store, { person: leo, personal: { channel: "all" }, by: "human", done: { channel: "call", outcome: "talked" } })).error, "personal_alone");
    assert.equal((await write(store, { lead: { name: "New One", email: "new@one.test" }, personal: { channel: "all" }, by: "human" })).error, "personal_alone");
    assert.equal((await read(store, leo)).done.length, 3, "every refusal left him as he was");
  });

  it("the whole person: the story and the reminder go, nothing is deleted, he leaves the to-do and the board, and the answer says who decided", async () => {
    const store = (await testStore()).as("nora");
    const leo = await friend(store);
    const omar = (await write(store, { lead: { name: "Omar Haddad", email: "omar@finch.test" }, next: { channel: "email", due: "2026-12-08", what: "Email Omar the price." } })).person!;
    assert.deepEqual((await todo(store)).sort(), [leo, omar].sort());
    const lines = async () => ((await ask(store, cfg, { sql: `SELECT count(*)::int AS n FROM touch WHERE person='${leo}'` }, "nora", NOW)) as { rows: { n: number }[] }).rows[0]!.n;
    const before = await lines();

    const said = await write(store, { person: "Leo Marsh", personal: { channel: "all", because: "a friend" }, by: "human" });
    assert.equal(said.ok, true);
    assert.equal(said.linesTakenOut, 4, "three collected lines and the reminder");
    assert.equal(said.next, "none");
    assert.equal(await lines(), before + 4, "the ledger kept every line and gained the four that supersede them");

    const after = await read(store, leo);
    assert.deepEqual(after.done, []);
    assert.equal((after as { brief?: unknown }).brief, "none", "the brief that quoted the chat is no longer shown");
    assert.equal(after.next, "none");
    assert.deepEqual({ what: after.personal?.what, decidedBy: after.personal?.decidedBy, on: after.personal?.on }, { what: "the whole person", decidedBy: "nora", on: "2026-12-08" });
    assert.deepEqual(await todo(store), [omar], "a friend is not worked");
    const board = await boardView(store, cfg, boardQuery(new URLSearchParams()), NOW);
    assert.ok(!JSON.stringify(board).includes("Leo Marsh"), "no card on the board");
    assert.ok(JSON.stringify(board).includes("Omar Haddad"));
    assert.equal((await write(store, { person: leo, personal: { channel: "all" }, by: "human" })).unchanged !== undefined, true, "said twice, written once");
  });

  it("the readers' writes are dropped from then on, and an assistant plans and briefs nothing", async () => {
    const store = (await testStore()).as("nora");
    const leo = await friend(store);
    await write(store, { person: leo, personal: { channel: "all" }, by: "human" });
    const later = new Date("2026-12-08T11:00:00Z");
    const again = await write(store, { person: leo, done: [chat("a1", "2026-12-06T09:00:00Z", "replied", 'They wrote: "Ski on Sunday?"'), chat("a3", "2026-12-08T10:30:00Z", "replied", 'They wrote: "Bring the wax"')], history: [{ channel: "whatsapp", account: "whatsapp:+33600000000", checkpoint: "whatsapp:a3", through: "2026-12-08T10:30:00Z", messages: 3 }] }, later);
    assert.equal(again.ok, true);
    assert.deepEqual(again.personal, { leftOut: 3, why: "Personal, not business (nora said so on 2026-12-08): what was read there is not written." });
    assert.equal(again.history?.new, 0);
    assert.deepEqual((await read(store, leo)).done, [], "the same messages read again, and a new one, write nothing");
    assert.equal((await write(store, { person: leo, next: { channel: "whatsapp", due: "2026-12-12", what: "WhatsApp: ask Leo about the setup." } }, later)).error, "personal");
    assert.equal((await write(store, { person: leo, next: { channel: "email", due: "2026-12-12", what: "Email Leo the invoice he asked for." }, by: "human" }, later)).ok, true, "the member himself may still set a reminder");
  });

  it("one channel only: its lines go, the business channel stays and keeps them on the to-do; taken back, it is read again", async () => {
    const store = (await testStore()).as("nora");
    const leo = await friend(store);
    const said = await write(store, { person: leo, personal: { channel: "whatsapp" }, by: "human" });
    assert.equal(said.linesTakenOut, 3, "two chat lines and the reminder planned on the chat");
    const after = await read(store, leo);
    assert.equal(after.done.length, 1);
    assert.match(after.done[0]!, /email replied/);
    assert.deepEqual(after.personal?.what, ["whatsapp"]);
    await write(store, { person: leo, next: { channel: "email", due: "2026-12-08", what: "Email Leo the quote." } });
    assert.deepEqual(await todo(store), [leo], "a business channel still stands");
    const mail = await write(store, { person: leo, done: [chat("a4", "2026-12-08T09:00:00Z", "replied", 'They wrote: "Fondue?"'), { channel: "email", outcome: "replied", note: "Subject \"Re: quote\"", at: "2026-12-08T09:30:00Z", externalId: "gmail:m2", collected: true }] });
    assert.deepEqual((mail.personal as { leftOut: number }).leftOut, 1);
    assert.equal((await read(store, leo)).done.length, 2, "the mail is written, the chat is not");

    assert.equal((await write(store, { person: leo, personal: { channel: "whatsapp", off: true }, by: "human" })).personal, "none");
    assert.equal((await read(store, leo)).personal, undefined);
    await write(store, { person: leo, done: chat("a5", "2026-12-08T09:45:00Z", "replied", 'They wrote: "Send me the contract"') });
    const back = await read(store, leo);
    assert.equal(back.done.length, 3, "read again from now on");
    assert.ok(!back.done.some((l) => l.includes("Ski")), "what was taken out stays out");
  });
});
