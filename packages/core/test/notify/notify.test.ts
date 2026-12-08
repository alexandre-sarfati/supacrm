import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, it } from "node:test";
import { log } from "../../src/book/log.ts";
import type { LogArgs } from "../../src/book/log.ts";
import { sync } from "../../src/book/sync.ts";
import { alert, health } from "../../src/notify/health.ts";
import { notify, slackText, webhookBody, webhookPost } from "../../src/notify/notify.ts";
import type { Message } from "../../src/notify/notify.ts";
import { isWorkingHour, plain, supportLine } from "../../src/notify/posts.ts";
import type { Store } from "@gtmsync/db";
import { account, book, config, NOW } from "../connectors/book.ts";

const cfg = config({ notify: { webhookEnv: "HOOK", alertsWebhookEnv: "ALERTS" } });
const at = (iso: string) => new Date(iso);

/** A book installed yesterday, and a channel that keeps what it is told. */
async function setup(accept = true, people = [account("a1"), account("a2"), account("a3")]) {
  const store = await book(people);
  await store.setMeta("notify:since", "2026-12-01T00:00:00.000Z");
  const said: { channel: string; m: Message }[] = [];
  const state = { accept };
  const post = async (m: Message, channel: "team" | "alerts") => (state.accept ? (said.push({ channel, m }), true) : false);
  const write = async (args: LogArgs, now = NOW, actor = "alexandre") => assert.equal(((await log(store, cfg, args, actor, now)) as { ok: boolean }).ok, true);
  return { store, said, post, write, state };
}

describe("an instance that has turned its channel off", () => {
  it("posts nothing, alerts included, and says so in its health", async () => {
    const off = config({ notify: { enabled: false, webhookEnv: "HOOK" } });
    const env = { HOOK: "https://discord.example/hook" };
    let calls = 0;
    const post = webhookPost(off, env, (async () => (calls++, new Response())) as typeof fetch);
    assert.equal(await post({ content: "x" }, "team"), false);
    assert.equal(await post({ content: "x" }, "alerts"), false);
    assert.equal(calls, 0);
    assert.deepEqual((await health(await book([account("a1")]), off, NOW, env)).notify, { team: false, alerts: false });
    assert.deepEqual((await health(await book([account("a1")]), config({ notify: { webhookEnv: "HOOK" } }), NOW, env)).notify, { team: true, alerts: true });
  });
});

describe("a strong signal and a thing done are told once", () => {
  it("a hand raised is one line with the link, the score and the short list; a weak signal and our own act are none", async () => {
    const { store, said, post, write } = await setup();
    await write({ lead: { id: "c-1", name: "Zoé [x](http://evil) @here", email: "zoe@firm.ch", company: "Firm", country: "ch" }, signal: { source: "instantly", kind: "cold_email_replied", at: "2026-12-03T08:00:00Z" } });
    await write({ person: "a1@acme.fr", signal: { source: "signal", kind: "public_comment", at: "2026-12-03T08:00:00Z" } });
    await write({ person: "a2@acme.fr", signal: { source: "founder", kind: "we_reached_out", at: "2026-12-03T08:00:00Z" } });
    await write({ person: "a3@acme.fr", signal: { source: "calendar", kind: "call_booked", at: "2026-11-20T08:00:00Z" } });
    assert.deepEqual(await notify(store, cfg, NOW, post), { signals: 1, done: 0, support: 0, morning: false, evening: false });
    const key = (await store.findPerson("zoe@firm.ch"))!;
    assert.equal(said[0]!.m.content, `🔥 **Replied to the cold email**: [Zoé x http://evil here](https://book.example.com/pipeline?p=${key}) (Firm, CH) · cold lead, seen in instantly · score 35 · on the short list`);
    assert.deepEqual(await notify(store, cfg, new Date(NOW.getTime() + 3_600_000), post), { signals: 0, done: 0, support: 0, morning: false, evening: false }, "the next pass, and the next day's, tell nothing again");
    assert.equal((await notify(store, cfg, at("2026-12-04T09:30:00Z"), post)).signals, 0);
    assert.equal(said.length, 1);
  });

  it("the product's own strong signal is told from the feed; a billing state is not", async () => {
    const { store, said, post } = await setup();
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1", { signals: [{ kind: "checkout_opened", source: "product", at: "2026-12-03T09:00:00Z", detail: "pro" }, { kind: "card_failed", source: "billing", at: "2026-12-03T09:00:00Z" }] })] }, NOW.toISOString());
    assert.equal((await notify(store, cfg, NOW, post)).signals, 1);
    assert.match(said[0]!.m.content, /^🔥 \*\*Opened the checkout\*\*: \[Person a1\]\(https:\/\/book\.example\.com\/pipeline\?p=[^)]+\) \(Acme, FR\) · seen in product · score \d+ · /);
  });

  it("a reply logged with its signal is one post; a proposal says its amount; a message sent says nothing", async () => {
    const { store, said, post, write } = await setup();
    await write({ person: "a1@acme.fr", signal: { source: "founder", kind: "wrote_to_us", at: "2026-12-03T08:00:00Z" }, done: { channel: "email", outcome: "replied", at: "2026-12-03T08:00:00Z", note: "A secret a customer wrote" } });
    await write({ person: "a2@acme.fr", done: [{ channel: "meeting", outcome: "talked", at: "2026-12-02T15:00:00Z" }, { channel: "email", outcome: "proposed", at: "2026-12-03T09:00:00Z", proposal: { amount: 900, currency: "CHF", per: "first_month", scope: "Audit" } }] });
    await write({ person: "a3@acme.fr", done: [{ channel: "email", outcome: "sent", at: "2026-12-03T09:00:00Z" }, { channel: "call", outcome: "no_answer", at: "2026-12-03T09:10:00Z" }] });
    assert.deepEqual(await notify(store, cfg, NOW, post), { signals: 0, done: 3, support: 0, morning: false, evening: false });
    const lines = said[0]!.m.content.split("\n");
    assert.match(lines[0]!, /^📄 \*\*Proposal sent\*\*: \[Person a2\]\([^)]+\) \(Acme, FR\) · CHF 900 for the first month · score \d+ · on the short list$/);
    assert.match(lines[1]!, /^💬 \*\*They replied \(email\)\*\*: \[Person a1\]/);
    assert.match(lines[2]!, /^🤝 \*\*Meeting held\*\*: \[Person a2\]/);
    assert.ok(!said[0]!.m.content.includes("secret"), "never a note");
    assert.equal(said.length, 1, "the signal that says the same thing as the reply is not a second post");
  });

  it("a post the channel refused is told by the next pass; six people are five lines and a count", async () => {
    const { store, said, post, write, state } = await setup(false);
    for (let i = 0; i < 6; i++) await write({ lead: { id: `c-${i}`, email: `p${i}@firm.ch` }, signal: { source: "instantly", kind: "cold_interested", at: `2026-12-03T08:0${i}:00Z` } });
    assert.equal((await notify(store, cfg, NOW, post)).signals, 0);
    state.accept = true;
    assert.equal((await notify(store, cfg, NOW, post)).signals, 6);
    const lines = said[0]!.m.content.split("\n");
    assert.equal(lines.length, 6);
    assert.equal(lines[5], "and 1 more: https://book.example.com/pipeline");
    assert.match(lines[0]!, /p5 firm\.ch/, "the newest first");
  });

  it("a book just installed tells nothing that happened before it", async () => {
    const { store, said, post, write } = await setup();
    await store.dropMeta("notify:since");
    await write({ person: "a1@acme.fr", signal: { source: "founder", kind: "wrote_to_us", at: "2026-12-03T08:00:00Z" } });
    assert.equal((await notify(store, cfg, NOW, post)).signals, 0);
    await write({ person: "a2@acme.fr", signal: { source: "founder", kind: "wrote_to_us", at: "2026-12-03T10:30:00Z" } }, at("2026-12-03T10:31:00Z"));
    assert.equal((await notify(store, cfg, at("2026-12-03T10:40:00Z"), post)).signals, 1);
    assert.equal(said.length, 1);
  });
});

describe("a customer in support is told apart", () => {
  /** A verified customer: the product says paying, billing says a charge taken and a period still running. */
  const customer = (id: string) => {
    const base = account(id, { paying: true, everPaid: true });
    return { ...base, money: { ...base.money, mrrEur: 99, plan: { name: "Pro", months: 1, amount: 99, listAmount: 99, currency: "EUR", periodEnd: "2027-01-20T00:00:00Z", lastPaid: { amount: 99, at: "2026-11-20T00:00:00Z" }, paidBy: null } } };
  };
  /** A cancel ask logged as the assistant does; the person's key. */
  const asks = async (store: Store, person: string, since: string) => {
    assert.equal(((await log(store, cfg, { person, support: { asked: "The export fails [x](http://evil)", channel: "email", since, waitingOn: "us", severity: "blocked", kind: "cancel", askedBy: "customer", proof: { at: since, channel: "email" } } }, "alexandre", NOW)) as { ok: boolean }).ok, true);
    return (await store.findPerson(person))!;
  };

  it("once when the request opens, once more after a working day on us; never as a reply, never for somebody unverified", async () => {
    const { store, said, post } = await setup(true, [account("a1"), customer("c1")]);
    const key = await asks(store, "c1@acme.fr", "2026-12-03T09:00:00Z");
    await asks(store, "a1@acme.fr", "2026-12-03T09:00:00Z");
    assert.deepEqual(await notify(store, cfg, NOW, post), { signals: 0, done: 0, support: 1, morning: false, evening: false });
    assert.equal(said[0]!.m.content, `🛟 **Customer in support**: [Person c1](https://book.example.com/pipeline?p=${key}) (Acme, FR) · The export fails x http://evil · blocked · cancel · since 3 Dec`);
    assert.equal((await notify(store, cfg, at("2026-12-03T11:00:00Z"), post)).support, 0);
    const late = await notify(store, cfg, at("2026-12-04T10:00:00Z"), post);
    assert.deepEqual([late.support, late.done], [1, 0]);
    assert.match(said[1]!.m.content, /^🛟 \*\*Customer in support, still waiting on us\*\*: \[Person c1\]\([^)]+\) \(Acme, FR\) · .* · waiting 25 h$/);
    assert.equal((await notify(store, cfg, at("2026-12-04T11:00:00Z"), post)).support, 0);
    assert.equal((await notify(store, cfg, at("2026-12-14T10:00:00Z"), post)).support, 0, "still waiting a week later: not a third time");
    assert.equal(said.length, 2);
    assert.equal(supportLine("https://b", { key: "k", name: "Ana", email: null, asked: "Export", severity: "blocked", kind: null, decide: false, since: at("2026-12-03T09:00:00Z"), hoursWaiting: 0, late: false }, "Europe/Paris", "fr"), "🛟 **Client au support** : [Ana](https://b/pipeline?p=k) · Export · bloqué · depuis le 3 déc.");
  });

  it("a book just installed tells no request that stood before it", async () => {
    const { store, said, post } = await setup(true, [customer("c1")]);
    await store.dropMeta("notify:since");
    await asks(store, "c1@acme.fr", "2026-12-03T09:00:00Z");
    assert.equal((await notify(store, cfg, NOW, post)).support, 0);
    assert.equal((await notify(store, cfg, at("2026-12-04T10:00:00Z"), post)).support, 0);
    assert.equal(said.length, 0);
  });
});

describe("the two daily posts", () => {
  it("the hour is the team's, on working days", () => {
    assert.equal(isWorkingHour(at("2026-12-03T07:10:00Z"), 8, "Europe/Paris"), true);
    assert.equal(isWorkingHour(at("2026-07-01T06:10:00Z"), 8, "Europe/Paris"), true, "summer");
    assert.equal(isWorkingHour(at("2026-12-03T08:10:00Z"), 8, "Europe/Paris"), false);
    assert.equal(isWorkingHour(at("2026-12-05T07:10:00Z"), 8, "Europe/Paris"), false, "Saturday");
  });

  it("the morning opens with every open deal, then who is due and who is new, then the board's counts; once a day", async () => {
    const { store, said, post, write } = await setup();
    const before = at("2026-11-25T10:00:00Z");
    await write({ person: "a1@acme.fr", done: { channel: "email", outcome: "proposed", at: "2026-11-23T09:00:00Z", proposal: { reference: "D-1", amount: 500, currency: "EUR", per: "month", scope: "Outreach" } }, next: { channel: "email", due: "2026-12-10", what: "Follow up" } }, before);
    await write({ person: "a2@acme.fr", next: { channel: "call", due: "2026-12-01", what: "Call back" } }, before);
    await write({ person: "a3@acme.fr", next: { channel: "linkedin", due: "2026-12-03", what: "Invite" } }, before);
    const morning = at("2026-12-03T07:05:00Z");
    assert.equal((await notify(store, cfg, morning, post)).morning, true);
    const m = said.at(-1)!.m;
    assert.equal(m.content, "**Pipeline, Thu 3 Dec** · due today: 1 · overdue: 1 · new, no next action: 0");
    const [deals, lines, stages] = m.description!.split("\n\n");
    assert.match(deals!, /^• Proposal open: \[Person a1\]\([^)]+\) \(Acme, FR\): EUR 500 a month, 9 days silent, next step Thu 10 Dec$/);
    assert.match(lines!.split("\n")[0]!, /^• \*\*\d+\*\* \[Person a2\]\([^)]+\) \(Acme, FR\): Phone call planned, 2 days late$/);
    assert.match(lines!.split("\n")[1]!, /\[Person a3\].*: LinkedIn planned, due today$/);
    assert.equal(stages, "To contact 2 · Contacted 0 · In conversation 0 · Meeting 0 · Proposal or trial 1 · Won 0 · Lost 0 · Waiting 0");
    assert.equal((await notify(store, cfg, at("2026-12-03T07:35:00Z"), post)).morning, false, "the second pass of the hour posts nothing");
    assert.equal((await notify(store, cfg, at("2026-12-03T09:05:00Z"), post)).morning, false);
  });

  it("the evening says what moved today, an answer first; a day nothing was done stays silent", async () => {
    const { store, said, post, write } = await setup();
    const evening = at("2026-12-03T17:05:00Z");
    assert.equal((await notify(store, cfg, evening, post)).evening, false);
    assert.equal(said.length, 0);
    const { store: s2, said: said2, post: post2, write: write2 } = await setup();
    await write2({ person: "a1@acme.fr", done: { channel: "email", outcome: "sent", at: "2026-12-03T09:00:00Z" } });
    await write2({ person: "a2@acme.fr", done: { channel: "call", outcome: "talked", at: "2026-12-03T09:30:00Z" } });
    await notify(s2, cfg, NOW, post2);
    assert.equal((await notify(s2, cfg, evening, post2)).evening, true);
    const m = said2.at(-1)!.m;
    assert.equal(m.content, "**Pipeline, moved today (Thu 3 Dec)** · worked: 2 · answered: 1 · still due: 0");
    assert.match(m.description!, /^• \[Person a2\]\([^)]+\) \(Acme, FR\): Phone call: talked, now in In conversation\n• \[Person a1\]\([^)]+\) \(Acme, FR\): Email: sent, waiting, now in Contacted$/);
    void store;
    void write;
  });
});

describe("the channel is a webhook, Discord's or Slack's; health says what cannot be seen from outside", () => {
  it("typed words cannot form a link or a mention; Slack reads its own marks", () => {
    assert.equal(plain("**Bob** <@123> [a](b) `x`"), "Bob 123 a b x");
    assert.equal(slackText("🔥 **Booked a call**: [Ana](https://b/p?p=1) (X)"), "🔥 *Booked a call*: <https://b/p?p=1|Ana> (X)");
    assert.deepEqual(webhookBody("https://hooks.slack.com/services/x", { content: "**a**", description: "b" }), { text: "*a*\nb" });
    assert.deepEqual(webhookBody("https://discord.com/api/webhooks/1/x", { content: "a", description: "b", color: 1 }), { content: "a", embeds: [{ color: 1, description: "b" }], allowed_mentions: { parse: [] } });
  });

  it("posts to a local fake webhook; an alert is said once per six hours; health lists every source", async () => {
    const got: { path: string; body: any }[] = [];
    const server = createServer((req, res) => {
      let text = "";
      req.on("data", (c) => (text += c));
      req.on("end", () => {
        got.push({ path: req.url!, body: JSON.parse(text) });
        res.writeHead(req.url === "/refuses" ? 500 : 204).end();
      });
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const { store } = await setup();
      const env = { HOOK: `${base}/team`, ALERTS: `${base}/alerts` };
      const post = webhookPost(cfg, env);
      assert.equal(await post({ content: "hello" }, "team"), true);
      assert.deepEqual(await alert(store, cfg, "The hourly run failed twice", NOW, post), { posted: true });
      assert.deepEqual(await alert(store, cfg, "The hourly run failed twice", new Date(NOW.getTime() + 3_600_000), post), { posted: false });
      assert.deepEqual(await alert(store, cfg, "The hourly run failed twice", new Date(NOW.getTime() + 7 * 3_600_000), post), { posted: true });
      assert.deepEqual(got.map((g) => [g.path, g.body.content]), [["/team", "hello"], ["/alerts", "🚨 The hourly run failed twice"], ["/alerts", "🚨 The hourly run failed twice"]]);
      assert.equal(await webhookPost(cfg, { HOOK: `${base}/refuses` })({ content: "x" }, "team"), false);
      assert.equal(await webhookPost(cfg, {})({ content: "x" }, "team"), false, "no webhook: nowhere to post");
      assert.equal(((await alert(store, cfg, "", NOW, post)) as { error: string }).error, "text");

      const sources = { ...cfg, sources: [{ type: "feed", name: "shop", location: "/nowhere/feed.json" }, { type: "instantly", tokenEnv: "NO_KEY" }] };
      await sync(store, sources, NOW);
      const h = await health(store, sources, NOW, env);
      assert.equal(h.ok, false);
      assert.deepEqual(h.sources.map((s) => [s.name, s.lastSuccessAt, s.stale, s.lastError?.slice(0, 20)]), [["shop", null, true, "ENOENT: no such file"], ["instantly", null, true, "instantly: no token "]]);
      assert.deepEqual(h.notify, { team: true, alerts: true });
      assert.equal(h.people, 3);
      assert.equal(typeof h.invariants.broken, "number");
    } finally {
      server.close();
    }
  });
});
