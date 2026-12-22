import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { createWorkspace } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import type { Caller } from "@gtmsync/db";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { ctxOf, handle, screen } from "../src/http/app.ts";
import { peopleAct } from "../src/http/people.ts";
import type { PeopleAction } from "../src/http/people.ts";
import { sessionCookie } from "../src/http/session.ts";
import { bookHref, bookQuery } from "../src/view/book.ts";

// The People page's server side: the list ordered and narrowed by its address, several people changed at once by the
// member looking (never by a read key), and the list as a file.
process.env.SECRETS_KEY = "test";

async function team() {
  const d = await testDb();
  const slug = `p-${randomBytes(6).toString("hex")}`;
  const id = await createWorkspace(d, {
    slug,
    name: slug,
    config: { actor: "alex", timezone: "Europe/Paris" },
    members: [
      { key: "ben", name: "Ben", emails: [`ben-${slug}@acme.example`], avatar: null },
      { key: "alex", name: "Alex", emails: [`alex-${slug}@acme.example`], avatar: null },
    ],
  });
  const jar = (who: Caller) => sessionCookie(who).split(";")[0]!;
  const t = { d, id, alex: jar({ workspace: id, member: "alex" }), reader: jar({ workspace: id, member: null }) };
  const call = (cookie: string, path: string) => handle(new Request(`https://book.example.com${path}`, { headers: { cookie } }), d);
  const c = (await ctxOf(d, { workspace: id, member: "alex" }))!;
  const tool = (args: LogArgs) => log(c.store, c.cfg, args, "alex", new Date()) as Promise<{ ok?: boolean }>;
  const list = async (address: string) => {
    const s = await screen("people", new URLSearchParams(address), t.alex, d);
    assert.ok("tab" in s && s.tab === "people");
    return s.book;
  };
  return { ...t, call, tool, list };
}

describe("the People page", () => {
  it("reads its filters, its order and its length from the address, and writes them back", () => {
    const q = bookQuery(new URLSearchParams("q=maya&stage=talking&owner=ben&next=late&sort=company&dir=flip&shown=120&nonsense=1"));
    assert.deepEqual(q, { q: "maya", stage: "talking", owner: "ben", next: "late", way: null, sort: "company", flip: true, shown: 150 });
    assert.equal(bookHref(q), "/people?q=maya&stage=talking&owner=ben&next=late&sort=company&dir=flip&shown=150");
    assert.equal(bookHref(q, { p: "k1" }), "/people?q=maya&stage=talking&owner=ben&next=late&sort=company&dir=flip&shown=150&p=k1", "opening a person keeps the rows drawn");
    assert.equal(bookHref(q, { stage: null, next: null, q: "", owner: null, sort: "last", flip: false, p: "k1" }), "/people?p=k1", "a new filter draws the first page again");
    assert.deepEqual(bookQuery(new URLSearchParams("stage=nowhere&sort=money&shown=-3")), bookQuery(""));
  });

  it("changes several people at once, signed by the member, and refuses a read key", async () => {
    const t = await team();
    for (const [name, company] of [["Maya Okafor", "Harbor Goods"], ["Tom Becker", "Kessel Works"], ["Ada Stone", null]] as const) {
      const res = await t.tool({ lead: { name, email: `${name.split(" ")[0]!.toLowerCase()}@${(company ?? "solo").replace(/\s/g, "").toLowerCase()}.example`, ...(company ? { company } : {}) }, done: { channel: "email", outcome: "sent", note: `Wrote to ${name}` } });
      assert.notEqual(res.ok, false);
    }
    const before = await t.list("sort=name");
    assert.deepEqual(before.rows.map((r) => [r.name, r.stage, r.next]), [["Ada Stone", "Contacted", null], ["Maya Okafor", "Contacted", null], ["Tom Becker", "Contacted", null]]);
    // No company comes last, whichever way the order is turned.
    assert.deepEqual((await t.list("sort=company")).rows.map((r) => r.company), ["Harbor Goods", "Kessel Works", null]);
    assert.deepEqual((await t.list("sort=company&dir=flip")).rows.map((r) => r.company), ["Kessel Works", "Harbor Goods", null]);
    assert.equal(before.counts.missing, 3);
    const [ada, maya, tom] = before.rows.map((r) => r.key) as [string, string, string];

    const remind: PeopleAction = { do: "remind", keys: [ada, maya], channel: "call", due: "2030-01-15", what: "Call about the pilot", owner: null };
    assert.equal((await peopleAct(t.reader, remind, t.d)).ok, false);
    assert.equal((await peopleAct(null, remind, t.d)).ok, false);
    assert.equal((await peopleAct(t.alex, { ...remind, keys: [] }, t.d)).ok, false);
    assert.equal((await peopleAct(t.alex, { ...remind, due: "soon" }, t.d)).ok, false);
    assert.equal((await t.list("")).counts.missing, 3);
    assert.deepEqual(await peopleAct(t.alex, remind, t.d), { ok: true, said: "Reminder set for 2 people." });
    const reminded = await t.list("next=missing");
    assert.deepEqual(reminded.rows.map((r) => r.name), ["Tom Becker"]);

    // Handing over: the reminder that stands becomes the member's; nobody without one is touched.
    const handed = await peopleAct(t.alex, { do: "assign", keys: [ada, tom], owner: "ben" }, t.d);
    assert.deepEqual(handed, { ok: true, said: "1 person is now Ben\u2019s. 1 person left as is (no reminder to hand over: set one and pick whose it is)." });
    const bens = await t.list("owner=ben");
    assert.deepEqual(bens.rows.map((r) => [r.name, r.next?.note, r.next?.at.slice(0, 10)]), [["Ada Stone", "Call about the pilot", "2030-01-15"]]);

    // A stage follows from a line: moving somebody writes it.
    assert.equal((await peopleAct(t.alex, { do: "move", keys: [tom], to: "nowhere", channel: "email" }, t.d)).ok, false);
    assert.equal((await peopleAct(t.alex, { do: "move", keys: [tom], to: "meeting", channel: "call" }, t.d)).ok, true);
    assert.deepEqual((await t.list("stage=meeting")).rows.map((r) => r.name), ["Tom Becker"]);
    // Done on somebody who wrote in a chat: the line is written where it happened.
    assert.equal((await peopleAct(t.alex, { do: "move", keys: [tom], to: "contacted", channel: "chat" }, t.d)).ok, true);

    // The file: the address's own filters, every column, and only whoever is asked for.
    const file = await t.call(t.reader, `/view/people.csv?sort=name&keys=${maya},${tom}`);
    assert.match(file.headers.get("content-disposition") ?? "", /^attachment; filename="people-\d{4}-\d\d-\d\d\.csv"$/);
    const rows = (await file.text()).trim().split("\r\n");
    assert.equal(rows[0], "Name,Email,Company,Role,Stage,Reminder due,Reminder,Owner,Last contact,Last line,Channels,Lines");
    assert.deepEqual(rows.slice(1).map((r) => r.split(",").slice(0, 7).join(",")), ["Maya Okafor,maya@harborgoods.example,Harbor Goods,,Contacted,2030-01-15,Call about the pilot", "Tom Becker,tom@kesselworks.example,Kessel Works,,Meeting,,"]);
    assert.equal((await t.call("", "/view/people.csv")).status, 401);
  });

  it("settles two rows with one name: one person, or two for good", async () => {
    const t = await team();
    const add = async (email: string) => ((await t.tool({ lead: { name: "Tom Becker", email } })) as { person?: string }).person!;
    const [a, b, c] = [await add("tom@kessel.example"), await add("tom.becker@mail.example"), await add("t.becker@other.example")];
    assert.equal((await peopleAct(t.reader, { do: "same", key: a, other: b, apart: false }, t.d)).ok, false);
    assert.deepEqual(await peopleAct(t.alex, { do: "same", key: a, other: c, apart: true }, t.d), { ok: true, said: "Two people: the book will not ask again." });
    assert.equal((await t.list("")).total, 3);
    assert.deepEqual(await peopleAct(t.alex, { do: "same", key: a, other: b, apart: false }, t.d), { ok: true, said: "One person now: the two rows are joined." });
    assert.deepEqual((await t.list("sort=name")).rows.map((r) => r.key).sort(), [a, c].sort());
  });
});
