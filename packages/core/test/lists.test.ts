import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Store } from "@gtmsync/db";
import { testStore } from "@gtmsync/db/testing";
import { pullInstantly } from "../src/connectors/instantly.ts";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { loadPeople } from "../src/book/people.ts";
import { pullAll } from "../src/book/pull.ts";
import { takePush } from "../src/book/push.ts";
import { boardQuery, boardView } from "../src/view/board.ts";
import { emailGate, listStrip, listsCsv, listsQuery, listsView } from "../src/view/lists.ts";
import { personView } from "../src/view/person.ts";
import { personasView } from "../src/view/personas.ts";
import { account, config, NOW } from "./connectors/book.ts";

// Who is written to is held beside the book: nobody is a person of it before they answer, sign up or are talked to.
const sent = (email: string, over: Record<string, unknown> = {}) => ({ id: `l-${email}`, campaign: "c1", email, first_name: "Person", last_name: email.split("@")[0], company_name: "Acme", status: 3, timestamp_created: "2026-11-01T08:00:00Z", timestamp_last_contact: "2026-11-12T08:00:00Z", status_summary: { lastStep: { from: "us@ours.example", stepID: "0_2_1", timestampExecuted: "2026-11-12T08:00:00Z" } }, ...over });
const LEADS = [
  sent("quiet@acme.example"),
  sent("a1@acme.fr"),
  sent("bounced@acme.example", { status: -1 }),
  sent("no@acme.example", { email_reply_count: 1, email_replied_step: 1, lt_interest_status: -1 }),
  sent("met@acme.example", { status: -1, email_reply_count: 1, lt_interest_status: 3, timestamp_last_reply: "2025-01-10T09:00:00.000Z" }),
  sent("away@acme.example", { email_reply_count: 1, lt_interest_status: 0 }),
  sent("waiting@acme.example", { status: 1, status_summary: null, timestamp_last_contact: null }),
];
const CAMPAIGN = { id: "c1", name: "Owners FR", status: 2, sequences: [{ steps: [{ delay: 2, variants: [{ subject: "Hello", body: "<div>Hi {{firstName}},</div><div>Two&nbsp;lines &amp; more</div>" }] }, { delay: 3, variants: [{ subject: "", body: "Again" }] }, { delay: 0, variants: [{ subject: "", body: "Last" }] }] }] };
const fetchFn = (async (url: URL | string) => new Response(JSON.stringify({ items: String(url).includes("campaigns") ? [CAMPAIGN] : LEADS }))) as typeof fetch;
const connector = (lists: boolean) => ({ instantly: () => ({ name: "instantly", pull: () => pullInstantly({ apiKey: "k", cursor: null, now: NOW, filter: { include: [], exclude: [] }, source: "instantly", maxPages: 5, lists, fetchFn }) }) }) as never;
const cfg = config({ sources: [{ type: "instantly" }] });
const reply = (email: string) => ({ id: "e1", refs: [email], name: null, done: [{ channel: "email" as const, outcome: "replied" as const, note: "\"Call me\"", at: "2026-12-03T09:30:00.000Z", externalId: `instantly:${email}` }] });

describe("lists and campaigns, beside the book", () => {
  it("a list of the user's takes no one into the book, and says who is already written to or in it", async () => {
    const store = await testStore();
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1"), account("a9")] }, NOW.toISOString());
    await pullAll(store, cfg, NOW, {}, connector(true));
    const before = (await loadPeople(store, NOW)).facts.length;
    const people = [{ email: "Quiet@acme.example", name: "Q" }, { email: "a1@acme.fr" }, { email: "a9@acme.fr" }, { linkedinUrl: "https://www.linkedin.com/in/new-one", name: "New One", persona: "agency" }, {}];
    const add = () => log(store, cfg, { list: { name: "Owners, France", persona: "owner" }, people }, "alexandre", NOW) as Promise<{ ok: boolean; list: { people: number; states: Record<string, number>; inBook: number }; skipped: { row: number }[] }>;
    const first = await add();
    assert.deepEqual(first.list, { id: "owners-france", name: "Owners, France", people: 4, states: { finished: 2, known: 1, ready: 1 }, inBook: 2 });
    assert.deepEqual(first.skipped.map((s: { row: number }) => s.row), [5]);
    const open = (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "owners-france", show: "ready" })), NOW)).open!;
    assert.deepEqual([open.line.counts.ready, open.rows.map((r) => r.name)], [1, ["New One"]], "one already in the book is not to write to");
    assert.deepEqual((await add()).list, first.list, "the same list again adds nobody");
    assert.equal((await loadPeople(store, NOW)).facts.length, before);
    assert.equal(((await log(store, cfg, { list: { name: "X" }, lead: { name: "Y" } }, "alexandre", NOW)) as { error: string }).error, "list");
    const label = (await log(store, cfg, { list: { name: "owners fr" }, people: [{ email: "away@acme.example", persona: "agency" }, { email: "stranger@acme.example", persona: "agency" }] }, "alexandre", NOW)) as { list: { id: string; people: number }; skipped: { row: number }[] };
    assert.deepEqual([label.list.id, label.list.people, label.skipped.map((s: { row: number }) => s.row)], ["c1", 7, [2]], "a campaign takes a persona by email, and nobody new");
    const campaign = (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "c1" })), NOW)).open!;
    assert.deepEqual(campaign.personas.map((p) => [p.persona, p.counts.people]), [["owner", 2], ["agency", 1], [null, 4]], "the campaign's rows take the persona the list gave");
  });

  it("a campaign is read whole: its emails, where each lead is, what came of it after it wrote", async () => {
    const store = await testStore();
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1")] }, NOW.toISOString());
    await pullAll(store, cfg, NOW, {}, connector(true));
    const open = (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "c1" })), NOW)).open!;
    assert.deepEqual(open.line.counts, { people: 7, ready: 1, aside: 0, waiting: 0, emailed: 6, bounced: 1, replied: 2, interested: 1, met: 1, signedUp: 1, paying: 0 });
    assert.equal(open.line.status, "paused");
    assert.deepEqual(open.steps[0], { n: 1, delay: 2, variants: [{ subject: "Hello", body: "Hi {{firstName}},\nTwo lines & more" }], replies: 0 });
    assert.equal(open.steps[1]!.replies, 1, "the email they answered");
    assert.deepEqual((await store.signals("2000", (await store.findPerson("met@acme.example"))!)).map((x) => [x.kind, x.at.slice(0, 10)]), [["cold_email_replied", "2025-01-10"]], "who answered long ago is in the book, on that day");
    assert.deepEqual(open.mailboxes, [{ mailbox: "us@ours.example", emailed: 6, replied: 2, bounced: 1 }]);
    const some = (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "c1", show: "replied" })), NOW)).open!;
    assert.deepEqual(some.rows.map((r) => [r.email, r.state, r.step]), [["met@acme.example", "Interested", 3], ["no@acme.example", "Said no", 3]]);
    const account1 = (await personView(store, cfg, "a1@acme.fr", NOW))!;
    assert.deepEqual(account1.lists.map((l) => [l.name, l.state, l.step, l.steps]), [["Owners FR", "No answer", 3, 3]]);
    assert.equal(account1.timeline.some((l) => l.channel === "email"), false, "a campaign's email is no line of the story");
    const known = (await ask(store, cfg, { person: "quiet@acme.example" }, "alexandre", NOW)) as { kind: string; lists: { state: string }[] };
    assert.equal(known.kind, "on a list, not in the book");
    assert.equal(known.lists[0]!.state, "finished");
  });

  it("who answers enters the book in conversation, with what the list knew; a stranger does not", async () => {
    const store = await testStore();
    await pullAll(store, cfg, NOW, {}, connector(true));
    await log(store, cfg, { list: { name: "Owners", persona: "owner" }, people: [{ email: "quiet@acme.example" }] }, "alexandre", NOW);
    const hit = await takePush(store, cfg, "instantly-replies", reply("quiet@acme.example"), NOW);
    assert.ok(hit.person);
    assert.equal(hit.refused, undefined);
    assert.equal((await takePush(store, cfg, "instantly-replies", reply("stranger@acme.example"), NOW)).person, null);
    const board = await boardView(store, cfg, boardQuery(new URLSearchParams()), NOW);
    assert.deepEqual(board.columns.filter((c) => [...c.shown, ...c.rest].some((x) => x.key === hit.person)).map((c) => c.id), ["talking"]);
    const facts = (await loadPeople(store, NOW)).facts;
    const theirs = facts.find((f) => f.key === hit.person)!;
    assert.deepEqual([theirs.identity.persona, theirs.identity.company], ["owner", "Acme"]);
    // Read again by the pass: nobody twice, and forgetting them takes their rows.
    await pullAll(store, cfg, NOW, {}, connector(true));
    assert.equal((await loadPeople(store, NOW)).facts.length, facts.length);
    await store.forget(hit.person!, "alexandre", NOW.toISOString());
    assert.equal((await store.onLists({ email: "quiet@acme.example" })).length, 0);
  });

  it("without the option nothing is held beside the book", async () => {
    const store = await testStore();
    await pullAll(store, cfg, NOW, {}, connector(false));
    assert.deepEqual(await store.lists(), []);
  });

  const open = async (store: Awaited<ReturnType<typeof testStore>>, params: Record<string, string>) => (await listsView(store, cfg, listsQuery(new URLSearchParams(params)), NOW)).open!;

  it("who wrote to us has answered and waits first; the filters, the report, the file and the personas count the same people", async () => {
    const store = await testStore();
    const row = (name: string, facts: Record<string, unknown>, over: Record<string, unknown> = {}) => ({ name, company: `${name} Co`, country: "FR", persona: "solo_expert", ...over, facts });
    await log(store, cfg, { list: { name: "Invented" }, people: [
      row("Ann", { site_fit: "wrong", site_state: "read", answer: "Send me the price", answer_day: "2026-12-02", asks: "The price", owes: "us", draft: "Here it is", audit: "RIGHT", email_check: "verified", themes: "proof, craft", source: "A post", quote: "=1+1", quote_day: "2026-11-20", fit: 5, rank: 2, group: "A" }),
      row("Bo", { audit: "DOUBT", email_check: "none", quality: 72, missing: "website, size", themes: "craft", from: "A search", quote: "Old words", quote_day: "2024-01-01", fit: 9, rank: 3, group: "C", triggers: [{ what: "Hiring", day: "2026-11-30" }] }),
      row("Di", { email_check: "verified", quote: "More words", quote_day: "2026-10-01", fit: 7, rank: 1, group: "A", talks_about: ["pricing", "hiring"], triggers: [{ what: "Old news", day: "2026-09-01" }, { what: "New office", day: "2026-10-20", link: "https://example.com/a" }] }, { country: "CH", persona: "agency" }),
      row("Cy", { aside: "Too big", source: "A post", audit: "WRONG" }, { state: "skipped" }),
    ] }, "alexandre", NOW);
    const names = async (params: Record<string, string>) => (await open(store, { list: "invented", ...params })).rows.map((r) => r.name);

    const first = await open(store, { list: "invented" });
    assert.deepEqual([first.show, first.rows.map((r) => r.name), first.rows[0]!.state], ["waiting", ["Ann"], "Replied"]);
    assert.deepEqual([first.line.counts.waiting, first.line.counts.replied, first.line.counts.emailed, first.line.counts.ready, first.line.counts.aside], [1, 1, 1, 2, 1], "an answer counts as written to and answered, not as ready");
    assert.deepEqual(await names({ show: "all" }), ["Ann", "Di", "Bo", "Cy"], "who waits, then by rank");
    assert.deepEqual(await names({ show: "ready", sort: "fit" }), ["Bo", "Di"]);
    assert.deepEqual(await names({ show: "all", sort: "latest" }), ["Ann", "Di", "Bo", "Cy"]);
    assert.deepEqual(await names({ show: "all", audit: "DOUBT" }), ["Bo"]);
    assert.deepEqual(await names({ show: "all", email: "verified" }), ["Di", "Ann"].reverse());
    assert.deepEqual(await names({ show: "all", email: "" }), ["Cy"], "not checked");
    assert.deepEqual(await names({ show: "all", theme: "craft" }), ["Ann", "Bo"]);
    assert.deepEqual(await names({ show: "all", source: "A search" }), ["Bo"]);
    assert.deepEqual([await names({ show: "all", site_fit: "wrong" }), await names({ show: "all", site_state: "read" }), await names({ show: "all", site_state: "" })], [["Ann"], ["Ann"], ["Di", "Bo", "Cy"]]);
    assert.deepEqual([await names({ show: "all", fresh: "30" }), await names({ show: "all", fresh: "90" }), await names({ show: "all", fresh: "older" }), await names({ show: "all", fresh: "none" }), await names({ show: "all", fresh: "silent" })], [["Ann"], ["Di"], ["Bo"], [], ["Cy"]]);
    assert.deepEqual(await names({ show: "all", sort: "next" }), ["Di", "Ann", "Bo", "Cy"], "group, then the latest dated reason, then fit");
    assert.deepEqual(await names({ show: "all", has: "dated" }), ["Di", "Bo"]);
    const di = (await open(store, { list: "invented", show: "all", has: "dated" })).rows[0]!;
    assert.deepEqual([di.data.talks_about, di.triggers.map((t) => t.what)], ["pricing, hiring", ["New office", "Old news"]]);

    const work = await open(store, { list: "invented", view: "work", show: "ready", sort: "fit" });
    assert.deepEqual([work.sheet!.member!.name, work.sheet!.position!.at, work.sheet!.position!.total], ["Bo", 1, 2], "working through them starts with the first");
    assert.deepEqual(work.options.persona, [{ value: "agency", n: 1 }, { value: "solo_expert", n: 1 }], "a menu counts the tab shown");

    const report = (await open(store, { list: "invented", view: "report" })).report!;
    assert.deepEqual([report.show, report.people], ["ready", 2]);
    assert.deepEqual(report.matrix, { countries: ["CH", "FR"], rows: [{ persona: "agency", cells: [1, 0], rest: 0, total: 1 }, { persona: "solo_expert", cells: [0, 1], rest: 0, total: 1 }] });
    assert.deepEqual(report.groups, [{ value: "A", n: 1, verified: 1, words: 1 }, { value: "C", n: 1, verified: 0, words: 1 }]);
    assert.deepEqual(report.audit.map((a) => [a.value, a.n]), [["RIGHT", 1], ["DOUBT", 1], ["WRONG", 1]]);
    assert.deepEqual(report.known.map((k) => [k.value, k.n]), [["email", 0], ["words", 2], ["dated", 2], ["sells", 0], ["site", 0], ["size", 0]]);
    assert.deepEqual([report.quality, report.missing, report.reasons], [[{ value: "3", n: 1 }], [{ value: "size", n: 1 }, { value: "website", n: 1 }], [{ value: "Too big", n: 1 }]]);
    assert.deepEqual(report.sources, [{ value: "A post", read: 2, kept: 1, email: 0, right: 1 }, { value: "A search", read: 1, kept: 1, email: 0, right: 0 }]);
    assert.deepEqual(report.themes, [{ persona: "solo_expert", people: 1, top: [{ value: "craft", n: 1 }] }]);

    const csv = (await new Response(await listsCsv(store, listsQuery(new URLSearchParams({ list: "invented", show: "all", theme: "proof" })), NOW, "UTC")).text()).trimEnd().split("\r\n");
    assert.equal(csv.length, 2);
    assert.match(csv[1]!, /^Ann,.*'=1\+1.*Here it is/, "a cell is never a formula");
    assert.equal(await listsCsv(store, listsQuery(new URLSearchParams({ list: "nothing" })), NOW, "UTC"), null);

    const solo = await personasView(store, "solo_expert", "UTC");
    assert.deepEqual([solo.open!.ready, solo.open!.verified, solo.open!.written, solo.open!.interested], [1, 0, 1, 0]);
    assert.deepEqual([solo.open!.next.map((x) => x.member.name), solo.open!.themes, solo.open!.themed], [["Bo"], [{ value: "craft", n: 2 }, { value: "proof", n: 1 }], 2]);
  });

  it("persona cards are replaced whole, signed, read by SQL and by the page with who carries them", async () => {
    const store = await testStore();
    const write = (data: Record<string, unknown>) => log(store, cfg, { personas: [{ id: "solo_expert", name: "Solo expert", data }] }, "alexandre", NOW) as Promise<{ ok: boolean; changed?: number; error?: string }>;
    const first = { line: "Sells their own hours.", wants: ["Fewer quiet months"], words: [{ quote: "I hate selling", who: "An invented coach" }], numbers: [{ label: "People", value: 12 }] };
    assert.deepEqual([(await write(first)).changed, (await write(first)).changed], [1, 0]);
    assert.equal((await write({ line: "New line" })).changed, 1);
    assert.equal((await write({ wantz: [] })).error, "persona_data", "a key nothing reads is refused");
    assert.equal((await write({ verdict: "maybe" })).error, "persona_data");
    assert.equal((await write({ verdict: "test", verdict_why: "Few replies", priority: 2, day: [{ at: "9:00", what: "Calls" }], money: "A client is worth a year", sequence: [{ day: 1, channel: "email", text: "Hello" }], proof: [{ claim: "Ask for referrals", n: 3, of: 8 }] })).changed, 1);
    await write({ line: "New line", proof: [{ claim: "Said yes to our emails", n: 4, of: 200 }, { claim: "Of those we read, are hiring now", n: 30, of: 100, source: "all kinds: 7%" }, { claim: "Post often", n: 31, of: 100, source: "all kinds: 30%" }, { claim: "Have a site", n: 1, of: 10, source: "all kinds: 2,000 of 4,000" }, { claim: "Accounts of this kind that paid at least once", n: 2, of: 9, source: "all kinds: 84 of 657" }] });
    const {
      cards: [compared],
      measured,
    } = await personasView(store, null, "UTC");
    assert.deepEqual([compared!.paid, measured.map((m) => [m.label, m.source])], [{ n: 2, of: 9 }, [["Said yes", null], ["Paid", "all kinds: 84 of 657"]]]);
    assert.deepEqual([compared!.yes, compared!.apart], [{ n: 4, of: 200 }, [{ claim: "Have a site", share: 10, all: 50 }, { claim: "Are hiring now", share: 30, all: 7 }]]);
    await write({ line: "New line" });
    await log(store, cfg, { list: { name: "Coaches" }, people: [{ name: "Ann One", company: "One", persona: "solo_expert" }, { name: "Bo Two", company: "Two", persona: "software_founder", state: "skipped", facts: { aside: "Too big" } }, { name: "Cy Three", company: "Three", persona: "unknown" }] }, "alexandre", NOW);
    const view = await personasView(store, "solo_expert", "UTC");
    assert.deepEqual(view.open!.data, { line: "New line" });
    assert.deepEqual([view.open!.updated!.by, view.open!.total, view.open!.ready], ["alexandre", 1, 1]);
    assert.deepEqual(view.cards.map((c) => [c.id, c.name, c.updated === null, c.ready, c.total]), [["solo_expert", "Solo expert", false, 1, 1], ["software_founder", "Software founder", true, 0, 1]], "a persona only rows name is shown too, and `unknown` is none");
    const sql = (await ask(store, cfg, { sql: "SELECT id, data->>'line' AS line, updated_by FROM persona" }, "alexandre", NOW)) as { rows: unknown };
    assert.match(JSON.stringify(sql.rows), /solo_expert.*New line.*alexandre/);
  });

  it("a row is written set aside and put back, keeps long facts, and one written to keeps its state", async () => {
    const store = await testStore();
    await pullAll(store, cfg, NOW, {}, connector(true));
    const about = "a".repeat(1200);
    const put = (people: unknown[], name = "Coaches") => log(store, cfg, { list: { name }, people: people as never }, "alexandre", NOW) as Promise<{ list: { states: Record<string, number> }; stateKept?: { rows: number[] } }>;
    const aside = await put([{ name: "Ann One", company: "One", city: "Lyon", state: "skipped", facts: { aside: "Too big", about, size: 40 } }]);
    assert.deepEqual(aside.list.states, { skipped: 1 });
    const row = (await open(store, { list: "coaches", show: "aside", r: "ann-one-one" }));
    assert.deepEqual([row.rows[0]!.state, row.rows[0]!.city, row.rows[0]!.data.aside, row.rows[0]!.data.size, String(row.sheet!.member!.data.about).length], ["Set aside", "Lyon", "Too big", 40, 1200]);
    assert.deepEqual((await put([{ name: "Ann One", company: "One" }])).list.states, { skipped: 1 }, "no state said keeps the one it has");
    assert.deepEqual((await put([{ name: "Ann One", company: "One", state: "ready" }])).list.states, { ready: 1 });
    assert.equal((await open(store, { list: "coaches" })).rows[0]!.data.aside, undefined);
    // Somebody a campaign already wrote to, on a list of the user's: set aside is refused, their state stands.
    await put([{ email: "away@acme.example" }]);
    const kept = await put([{ name: "Zed", email: "away@acme.example", state: "skipped" }]);
    assert.deepEqual(kept.stateKept!.rows, [1]);
    assert.equal(kept.list.states.skipped, undefined);
    assert.equal((await open(store, { list: "coaches", show: "all", q: "away@" })).rows[0]!.standing, "finished");
  });

  it("the server narrows and pages a list by persona, country, group, channel, reason and words", async () => {
    const store = await testStore();
    const person = (i: number) => ({ name: `Person ${String(i).padStart(3, "0")}`, company: `Co ${i}`, country: i % 2 ? "FR" : "CH", persona: i % 3 ? "solo_expert" : "outbound_agency", facts: { group: i % 4 ? "B" : "A", channel: i % 5 ? "email" : "linkedin", rank: 200 - i, ...(i === 7 ? { comment: "Cold mail is dead" } : {}) } });
    const people = Array.from({ length: 120 }, (_, i) => person(i));
    await log(store, cfg, { list: { name: "Big" }, people: [...people, { name: "Gone", company: "X", state: "skipped", facts: { aside: "Too big" } }, { name: "Also gone", company: "Y", state: "skipped", facts: { aside: "Not their market" } }] }, "alexandre", NOW);
    const first = await open(store, { list: "big" });
    assert.deepEqual([first.show, first.found, first.pages, first.rows.length, first.rows[0]!.name], ["ready", 120, 3, 50, "Person 119"], "ready people by rank");
    assert.deepEqual([first.sieve.read, first.sieve.aside, first.sieve.ready, first.sieve.reasons.length], [122, 2, 120, 2]);
    assert.deepEqual(first.sieve.split.country, [{ value: "CH", n: 60 }, { value: "FR", n: 60 }]);
    const narrowed = await open(store, { list: "big", persona: "outbound_agency", country: "CH", group: "A", channel: "linkedin" });
    assert.deepEqual(narrowed.rows.map((r) => r.name), ["Person 060", "Person 000"]);
    assert.deepEqual((await open(store, { list: "big", show: "aside", reason: "Too big" })).rows.map((r) => r.name), ["Gone"]);
    assert.deepEqual((await open(store, { list: "big", q: "mail is dead" })).rows.map((r) => [r.name, r.data.quote]), [["Person 007", "Cold mail is dead"]]);
    const last = await open(store, { list: "big", page: "3", r: "person-000-co-0" });
    assert.deepEqual([last.rows.length, last.sheet!.position], [20, { at: 120, total: 120, prev: { row: "person-001-co-1", page: 3 }, next: null }]);
  });
});

describe("the closed facts of a list's rows", () => {
  const facts = (heat: string, complete: string, over: Record<string, unknown> = {}) => ({ heat, complete, ...over });
  const read = async (store: Store, params: Record<string, string>) => (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "facts", show: "all", ...params })), NOW)).open!;

  it("filter together, count each menu under the other filters, sort hottest then fullest, and say how full the records are", async () => {
    const store = await testStore();
    await log(store, cfg, { list: { name: "Facts" }, people: [
      { name: "Cold full", company: "A", country: "FR", facts: facts("Cold", "100", { sector: "Software", team: "Alone", city: "Lyon", own_note: true }) },
      { name: "Hot thin", company: "B", country: "CH", facts: facts("Hot, 14 days", "40", { sector: "Software", team: "Not known" }) },
      { name: "Hot full", company: "C", country: "FR", facts: facts("Hot, 14 days", "90", { sector: "Legal", team: "Alone" }) },
      { name: "No heat", company: "D", country: "FR", facts: { sector: "Legal" } },
    ] }, "alexandre", NOW);
    const all = await read(store, {});
    assert.deepEqual(all.rows.map((r) => r.name), ["Hot full", "Hot thin", "Cold full", "No heat"]);
    assert.deepEqual((await read(store, { sort: "heat" })).rows.map((r) => r.name), ["Hot full", "Hot thin", "Cold full", "No heat"]);
    assert.deepEqual([all.held.includes("heat"), all.held.includes("language")], [true, false]);
    const narrowed = await read(store, { sector: "Software", country: "FR" });
    assert.deepEqual(narrowed.rows.map((r) => r.name), ["Cold full"]);
    // Sector is counted with the country chosen, country with the sector chosen, heat with both.
    assert.deepEqual(narrowed.options.sector, [{ value: "Legal", n: 2 }, { value: "Software", n: 1 }]);
    assert.deepEqual(narrowed.options.country, [{ value: "CH", n: 1 }, { value: "FR", n: 1 }]);
    assert.deepEqual(narrowed.options.heat, [{ value: "Cold", n: 1 }]);
    assert.deepEqual((await read(store, { heat: "" })).rows.map((r) => r.name), ["No heat"]);
    assert.deepEqual(all.options.heat, [{ value: "Hot, 14 days", n: 2 }, { value: "Cold", n: 1 }, { value: "", n: 1 }]);
    assert.deepEqual([all.fill!.rows, all.fill!.full], [4, 1]);
    assert.deepEqual(all.fill!.missing.find((m) => m.label === "Team"), { label: "Team", n: 2 }, "`Not known` is missing too");
    const csv = await new Response(await listsCsv(store, listsQuery(new URLSearchParams({ list: "facts", show: "all", sector: "Software" })), NOW, "UTC")).text();
    const [head, ...lines] = csv.trimEnd().split("\r\n");
    assert.equal(lines.length, 2);
    for (const title of ["Heat", "Sector", "Team", "Record filled", "Own note"]) assert.ok(head!.split(",").includes(title), title);
  });

  it("takes what a row says it misses at its word, and says a published address as such", async () => {
    const store = await testStore();
    await log(store, cfg, { list: { name: "Facts" }, people: [
      { name: "One", company: "A", facts: { still_missing: "LinkedIn About, town", email_check: "published" } },
      { name: "Two", company: "B", facts: { still_missing: "town" } },
      { name: "Full", company: "C", facts: { still_missing: "Nothing", complete: "100" } },
    ] }, "alexandre", NOW);
    const all = await read(store, {});
    assert.deepEqual(all.fill!.missing, [{ label: "Town", n: 2 }, { label: "LinkedIn About", n: 1 }]);
    const csv = await new Response(await listsCsv(store, listsQuery(new URLSearchParams({ list: "facts", show: "all", email: "published" })), NOW, "UTC")).text();
    assert.match(csv, /On their website/);
    assert.equal(csv.trimEnd().split("\r\n").length, 2);
  });
});

describe("a written email and whose address it goes to", () => {
  it("is safe only when the address is proven their own; unproven, another company and none are not", async () => {
    const store = await testStore();
    const at = (name: string, facts: Record<string, string>) => ({ name, email: `${name.toLowerCase()}@acme.example`, facts });
    const email = { email_subject: "An idea", email_text: "Hi,\nshort note." };
    await log(store, cfg, { list: { name: "invented" }, people: [at("Safe", { ...email, email_at: "Their own business" }), at("Unproven", { ...email, email_at: "Not proven" }), at("Unsaid", email), at("Other", { ...email, email_at: "Another company" }), at("Bare", { email_at: "Their own business" })] } as LogArgs, cfg.actor, NOW);
    const view = async (written?: string) => (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "invented", show: "all", ...(written ? { written } : {}) })), NOW)).open!;
    const open = await view();
    assert.deepEqual(Object.fromEntries(open.rows.map((r) => [r.name, emailGate(r.data)])), { Safe: "safe", Unproven: "unproven", Unsaid: "unproven", Other: "other", Bare: null });
    // The filter and the counts say the same of each row as the gate.
    for (const [written, names] of Object.entries({ safe: ["Safe"], unproven: ["Unproven", "Unsaid"], other: ["Other"], none: ["Bare"] })) assert.deepEqual((await view(written)).rows.map((r) => r.name).sort(), names, written);
    assert.deepEqual(open.emails, { safeAddress: 2, written: 4, safeWritten: 1, linkedinOnly: 0 });
    assert.deepEqual(await listStrip(store), [{ id: "invented", name: "invented", ready: 5, written: 4, waiting: 0 }]);
    const csv = await new Response(await listsCsv(store, listsQuery(new URLSearchParams({ list: "invented", show: "all" })), NOW, "UTC")).text();
    assert.match(csv, /Email subject,Email text/);
    assert.doesNotMatch(csv.split("\r\n")[0]!, /email_|_/);
    assert.match(csv, /Written, another company’s address/);
    assert.deepEqual((await store.listPeople("unpro", 5)).map((r) => r.name), ["Unproven"]);
  });

  it("takes a key off a row when it is said as null, and leaves the others and the state", async () => {
    const store = await testStore();
    const who = { name: "Safe", email: "safe@acme.example" };
    const send = (person: Record<string, unknown>) => log(store, cfg, { list: { name: "invented" }, people: [person] } as LogArgs, cfg.actor, NOW);
    const row = async () => (await listsView(store, cfg, listsQuery(new URLSearchParams({ list: "invented", show: "all" })), NOW)).open!;
    await send({ ...who, state: "skipped", facts: { email_subject: "An idea", email_text: "Hi", email_at: "Their own business" } });
    await send({ ...who, data: { email_text: null } });
    const open = await row();
    assert.deepEqual([open.rows[0]!.data.email_text, open.rows[0]!.data.email_subject, open.rows[0]!.data.email_at, open.rows[0]!.standing, open.emails.written], [undefined, "An idea", "Their own business", "skipped", 0]);
  });
});
