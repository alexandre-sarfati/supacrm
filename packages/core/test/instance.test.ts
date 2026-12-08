import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import { readBook } from "../src/book/people.ts";
import { configOf, loadInstance } from "../src/config.ts";
import { notify } from "../src/notify/notify.ts";
import type { Message } from "../src/notify/notify.ts";
import { boardQuery, boardView } from "../src/view/board.ts";
import { whoseFilter } from "../src/web/page.ts";
import { personView } from "../src/view/person.ts";
import { account, book, config, NOW } from "./connectors/book.ts";

// What one instance says without touching code, shown on the example instance (instances/example/).
const INSTANCE = join(import.meta.dirname, "..", "..", "..", "instances", "example");
const inst = loadInstance(INSTANCE, "example");
const cfg = configOf(inst);
const write = async (store: Awaited<ReturnType<typeof book>>, args: LogArgs, actor = "alexandre", now = NOW) => assert.equal(((await log(store, cfg, args, actor, now)) as { ok: boolean }).ok, true, JSON.stringify(args));

describe("an instance's config", () => {
  it("reads its catalogue and its sources from the files beside it", () => {
    assert.deepEqual(cfg.sources.map((s) => s.type), ["feed", "instantly", "calcom", "instantly", "calls", "calls", "linkedin"]);
    assert.deepEqual([cfg.sources[1]!.include, cfg.sources[1]!.exclude], [["acme"], ["partner"]]);
    assert.ok(Object.keys(cfg.catalogue).length > 0);
  });

  // The page and the HTTP half of this test (the filter's order, the photos served, /health) wait in http.todo.ts.
  it("lists the owners in its own order, with their full names and photos", async () => {
    const store = await book([account("a1"), account("a2")]);
    await write(store, { person: "a1@acme.fr", next: { channel: "call", due: "2026-12-04", what: "Call" } }, "alexandre");
    await write(store, { person: "a2@acme.fr", next: { channel: "call", due: "2026-12-04", what: "Call" } }, "ben");
    const q = { ...boardQuery(new URLSearchParams()), p: null };
    const view = await boardView(store, cfg, q, NOW);
    assert.deepEqual(view.owners, [{ key: "ben", name: "Ben Second", avatar: "/static/example/team/ben-avatar.webp", handle: "ben" }, { key: "alexandre", name: "Alex Founder", avatar: "/static/example/team/alex-avatar.webp", handle: "alex" }]);
    assert.deepEqual(whoseFilter(view.owners, null).map((o) => o.label), ["All", "Ben", "Alex"], "the filter reads Ben, Alex");
  });

  it("words the team's posts in its language: English unless it says another", async () => {
    const french = config({ notify: { webhookEnv: "HOOK", language: "fr" } });
    const store = await book([account("a1"), account("a2")]);
    await store.setMeta("notify:since", "2026-12-01T00:00:00.000Z");
    const before = new Date("2026-11-25T10:00:00Z");
    assert.equal(((await log(store, french, { person: "a1@acme.fr", next: { channel: "call", due: "2026-12-01", what: "Call back" } }, "alexandre", before)) as { ok: boolean }).ok, true);
    assert.equal(((await log(store, french, { person: "a2@acme.fr", done: { channel: "email", outcome: "replied", at: "2026-12-03T06:00:00Z" } }, "alexandre", new Date("2026-12-03T06:30:00Z"))) as { ok: boolean }).ok, true);
    const said: Message[] = [];
    await notify(store, french, new Date("2026-12-03T07:05:00Z"), async (m) => (said.push(m), true));
    assert.match(said[0]!.content, /^💬 \*\*Réponse reçue \(E-mail\)\*\* : \[Person a2\]/);
    const morning = said.at(-1)!;
    assert.equal(morning.content, "**Pipeline, jeu. 3 déc.** · à faire aujourd'hui : 0 · en retard : 1 · nouveaux, sans prochaine action : 0");
    assert.match(morning.description!, /\[Person a1\]\([^)]+\) \(Acme, FR\) : Appel prévu, 2 jours de retard/);
    assert.match(morning.description!, /À contacter \d+ · Contacté \d+ · .* · En attente \d+$/);
  });
});

describe("a tie has one order", () => {
  it("two people equal on focus, score and deadline come by key, whatever order the book read them in", async () => {
    const hot = [{ kind: "checkout_opened", source: "product", at: "2026-12-02T08:00:00Z", count: 2 }];
    const keysOf = async (ids: string[]) => (await readBook(await book(ids.map((id) => account(id, { signals: hot }))), cfg, NOW)).pipeline.rows.map((r) => r.key);
    // A key is drawn when a person enters the book: each book has its own, and each lists its tie by them.
    for (const ids of [["b2", "a1", "c3"], ["c3", "b2", "a1"]]) {
      const keys = await keysOf(ids);
      assert.deepEqual(keys, [...keys].sort());
    }
  });

  it("two lines logged for the same instant stay in the order they were written", async () => {
    const store = await book([account("a1")]);
    const at = "2026-12-01T09:00:00Z";
    await write(store, { person: "a1@acme.fr", done: { channel: "email", outcome: "sent", note: "First written", at } });
    await write(store, { person: "a1@acme.fr", done: { channel: "email", outcome: "proposed", proposal: { amount: 500, currency: "EUR", per: "month", scope: "Second written" }, at } });
    const view = (await personView(store, cfg, "a1@acme.fr", NOW))!;
    assert.deepEqual(view.proposal!.lines.map((l) => l.title.split(":")[0]), ["Email sent", "Proposal sent"], "oldest first: as written");
    assert.deepEqual(view.timeline.filter((l) => l.kind === "touch").map((l) => l.title.split(":")[0]), ["Proposal sent", "Email sent"], "newest first: the later written on top");
  });
});
