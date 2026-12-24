import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, it, mock } from "node:test";
import { createWorkspace, setSecret, Store, updateWorkspace } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { askChannels, doorKey, doorsSecret, isMachineSender, logSource, vendorSecretName } from "../src/book/any.ts";
import { eventsOf, mapEvent, mappingOf, parseJson, read } from "../src/connectors/any.ts";
import { followPreset, PRESETS, presetDoc, presetOf } from "../src/connectors/presets.ts";
import { EARLIER } from "../src/connectors/presets/earlier.ts";
import { handle } from "../src/http/app.ts";
import { became } from "./became.ts";
import { channelsScreen } from "../src/http/channels.ts";
import { sessionCookie } from "../src/http/session.ts";
import { askPerson } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import { sheetOf } from "../src/http/sheet.ts";
import { personView } from "../src/view/person.ts";
import { config, NOW } from "./connectors/book.ts";

// Any tool's webhook at one door: a mapping reads who it is about, the book's exact keys say whether it holds them.
process.env.SECRETS_KEY = "test";

const MAYA = { name: "Maya Okafor", email: "maya.okafor@northwind-labs.example", phone: "+14155550134", linkedinUrl: "https://www.linkedin.com/in/maya-okafor-northwind" };
/** The presets whose payload names the person by the tool's own id only. */
const BY_HANDLE: Record<string, string> = { crisp: "session_36ba3566-0000-4000-8000-000000000002", slack: "U123ABC456", telegram: "5550134" };

/** The samples all happen at one instant, and two lines of one channel at one instant are one line: each tool gets its own minute. */
const minutesLater = (sample: unknown, i: number): unknown => JSON.parse(JSON.stringify(sample).replace(/2026-12-07T10:(\d\d)/g, (_, m) => `2026-12-07T10:${String(Number(m) + i).padStart(2, "0")}`).replace(/17966(\d{5})/g, (_, n) => `17966${Number(n) + 60 * i}`));

async function book() {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const cfg = config();
  const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
  const store = new Store(d, id);
  await store.saveLead({ source: "founder", sourceId: MAYA.email, ...MAYA }, NOW.toISOString());
  const maya = (await store.findPerson(MAYA.email))!;
  const post = async (channel: string, body: unknown, init: { key?: string; headers?: Record<string, string> } = {}) => {
    const key = init.key ?? doorKey((await doorsSecret(d, id, true))!, channel);
    // A string is sent as the raw body: a deeply nested one cannot go through JSON.stringify on a small stack.
    return became(store, channel, await handle(new Request(`https://book.example.com/in/${slug}/any/${channel}${init.headers ? "" : `?key=${key}`}`, { method: "POST", headers: { "content-type": "application/json", ...init.headers }, body: typeof body === "string" ? body : JSON.stringify(body) }), d));
  };
  const lines = async () => (await store.touches(maya)).filter((t) => t.outcome !== "planned");
  return { d, id, slug, cfg, store, maya, post, lines };
}

describe("the path language", () => {
  it("reads a payload as it is written", () => {
    const p = { a: { b: [{ c: "x" }, { c: "y", t: "k" }] }, n: 42, e: "", list: [{ type: "email", v: "E" }, { type: "phone", v: "P" }], d: { direction: "inbound", from: "1", to: "2" }, deep: [{ f: { type: "long" }, v: "L" }] };
    assert.equal(read(p, "a.b[0].c"), "x");
    assert.equal(read(p, "a.b[t=k].c"), "y");
    assert.equal(read(p, "list[type=phone].v"), "P");
    assert.equal(read(p, "deep[f.type=long].v"), "L");
    assert.equal(read(p, "a.b[].t"), "k");
    assert.equal(read(p, "missing | e | n"), "42");
    assert.equal(read(p, 'a.b[0].c + "and" + n'), "x and 42");
    assert.equal(read(p, "d[direction=inbound].from | d.to"), "1");
    assert.equal(read({ ...p, d: { ...p.d, direction: "outbound" } }, "d[direction=inbound].from | d.to"), "2");
    assert.deepEqual(eventsOf([1, 2], null), [1, 2]);
    assert.deepEqual(eventsOf({ events: [{ a: 1 }] }, { each: "events" }), [{ a: 1 }]);
    assert.equal(typeof mappingOf({ email: "a.b", lines: { "*": { channel: "fax", outcome: "replied", says: "x" } } }), "string");
    assert.equal(typeof mappingOf({ nope: "a" }), "string");
  });
});

describe("the ready mappings", () => {
  for (const p of PRESETS) {
    it(`${p.slug}: reads its documented sample`, () => {
      assert.notEqual(typeof mappingOf(p.mapping), "string", "a mapping the door would save");
      const m = mapEvent(p.sample, p.mapping, p.slug);
      assert.ok(m.externalId, "an id to write it once");
      assert.ok(m.line, "a line");
      assert.equal(m.at?.slice(0, 13), "2026-12-07T10", "when it happened, not when it came");
      if (p.slug in BY_HANDLE) assert.equal(m.handle, BY_HANDLE[p.slug]);
      else if (p.slug === "ringover") assert.equal(m.phone, "14155550134");
      else if (p.slug === "bereach") assert.equal(m.linkedin, MAYA.linkedinUrl);
      else assert.equal(m.email, MAYA.email);
      assert.ok(!/demo next week/.test(m.line!.note), "what they wrote stays out: its first words only");
      assert.ok(m.line!.note.length < 220);
      assert.match(p.docs, /^https:\/\//);
      const page = new URL(`../../../docs/channels/${p.slug}.md`, import.meta.url);
      assert.ok(existsSync(page), `docs/channels/${p.slug}.md`);
      assert.equal(readFileSync(page, "utf8"), presetDoc(p), "the page says what the preset does: `node scripts/channel-docs.ts` writes it again");
    });
  }

  it("every sample lands on the one person the book holds by that key, once", async () => {
    const { store, cfg, maya, post, lines } = await book();
    for (const [i, p] of PRESETS.entries()) {
      const sample = minutesLater(p.sample, i);
      assert.equal((await logSource(store, cfg, { channel: p.slug }, undefined, "alexandre", NOW) as { mapped: boolean }).mapped, true, `${p.slug}: a door named as a preset has its mapping`);
      const first = (await (await post(p.slug, sample)).json()) as { events: { status: string; person: string | null; why?: string }[] };
      if (p.slug in BY_HANDLE) {
        assert.equal(first.events[0]!.status, "stranger", `${p.slug}: an id nobody said theirs waits`);
        const said = (await logSource(store, cfg, { channel: p.slug, handle: BY_HANDLE[p.slug]! }, maya, "alexandre", NOW)) as { ok: boolean; landed: number };
        assert.deepEqual([said.ok, said.landed], [true, 1], `${p.slug}: said theirs, the waiting event lands`);
      } else assert.deepEqual([first.events[0]!.status, first.events[0]!.person], ["landed", maya], `${p.slug}: ${first.events[0]!.why ?? ""}`);
      const again = (await (await post(p.slug, sample)).json()) as { events: { duplicate?: true }[] };
      assert.equal(again.events[0]!.duplicate, true, `${p.slug}: sent twice, written once`);
    }
    const got = await lines();
    assert.equal(got.length, PRESETS.length, "one line per tool");
    assert.ok(got.every((t) => t.by === "collector"));
    assert.deepEqual([...new Set(got.map((t) => t.channel))].sort(), ["call", "chat", "email", "event", "linkedin", "meeting"]);
    assert.equal(await store.findPerson("stripe-customer:cus_Example0001"), maya, "the tool's own id is a key of theirs from then on");
    // Their page names each line by its tool and says whose act it was, as the payload said.
    const out = JSON.parse(JSON.stringify(presetOf("aircall")!.sample).replace('"inbound"', '"outbound"').replace(/"id":\s*(\d+)/, '"id": 9$1')) as unknown;
    assert.equal(((await (await post("aircall", out)).json()) as { events: { status: string }[] }).events[0]!.status, "landed");
    const page = (await personView(store, cfg, maya, NOW))!.timeline.filter((l) => l.kind === "touch");
    const line = (tool: string, starts: string) => page.find((l) => l.detail === `via ${tool}` && l.title.startsWith(starts));
    assert.equal(line("Slack", "Wrote in Slack")?.from, "them");
    assert.equal(line("Telegram", "Wrote on Telegram")?.from, "them");
    assert.equal(line("Zoom", "Joined a Zoom meeting")?.from, "them", "they joined: not our act");
    assert.equal(line("Calendly", "Booked on Calendly")?.from, "them");
    assert.equal(line("Aircall", "Called us")?.from, "them", "an inbound call is theirs");
    assert.equal(line("Aircall", "We called them")?.from, "us", "an outbound call is ours");
    assert.ok(!page.some((l) => /in-app chat/i.test(l.title)), "no tool's line is called the in-app chat");
  });
});

describe("calls", () => {
  type Answer = { events: { status: string; person: string | null; why?: string }[] };

  it("a `ringing` left out does not swallow the `hangup` of the same call", async () => {
    const { store, cfg, maya, post, lines } = await book();
    await logSource(store, cfg, { channel: "ringover" }, undefined, "alexandre", NOW);
    const sample = presetOf("ringover")!.sample as object;
    const ringing = (await (await post("ringover", { ...sample, event: "ringing" })).json()) as Answer;
    const hangup = (await (await post("ringover", sample)).json()) as Answer;
    assert.deepEqual([ringing.events[0]!.status, hangup.events[0]!.status, hangup.events[0]!.person], ["skipped", "landed", maya]);
    assert.equal((await lines()).length, 1);
  });

  it("two calls whose ids differ past a number's precision are two calls", async () => {
    const { store, cfg, post, lines } = await book();
    await logSource(store, cfg, { channel: "ringover" }, undefined, "alexandre", NOW);
    const sample = JSON.stringify(presetOf("ringover")!.sample);
    for (const [i, id] of ["1234567890987654321", "1234567890987654322"].entries()) {
      const answer = (await (await post("ringover", sample.replace(/"call_id":\d+/, `"call_id":${id}`).replace(/"start_time":\d+/, `"start_time":${1796638500 + 60 * i}`))).json()) as { events: { externalId: string; duplicate?: true }[] };
      assert.deepEqual([answer.events[0]!.externalId, answer.events[0]!.duplicate], [id, undefined]);
    }
    assert.equal((await lines()).length, 2);
  });

  it("a call nobody answered is no answer, not a conversation", () => {
    const read = (slug: string, event: unknown) => {
      const { line } = mapEvent(event, presetOf(slug)!.mapping, slug);
      return line && [line.outcome, line.from];
    };
    const aircall = (direction: string, answered_at: number | null) => ({ event: "call.ended", data: { id: 1, direction, status: "done", answered_at, raw_digits: "+1 415 555 0134" } });
    assert.deepEqual(read("aircall", aircall("inbound", 1796638505)), ["talked", "them"]);
    assert.deepEqual(read("aircall", aircall("inbound", null)), ["no_answer", "them"]);
    assert.deepEqual(read("aircall", aircall("outbound", null)), ["no_answer", "us"]);
    assert.deepEqual(read("ringover", { event: "missed", data: { call_id: 1, direction: "inbound", from_number: "14155550134" } }), ["no_answer", "them"]);
  });

  it("a number with `(0)` lands; one with no country code waits, and adds nobody", async () => {
    const { store, cfg, post } = await book();
    await store.saveLead({ source: "founder", sourceId: "chloe@atelier-onze.example", email: "chloe@atelier-onze.example", phone: "+33199001142" }, NOW.toISOString());
    const chloe = (await store.findPerson("chloe@atelier-onze.example"))!;
    await updateWorkspace(store.db, store.workspace, { config: { ...(cfg as unknown as Record<string, unknown>), autoAdd: true } });
    await logSource(store, cfg, { channel: "dialer", mapping: { phone: "to", externalId: "id" } }, undefined, "alexandre", NOW);
    const call = async (id: string, to: string) => ((await (await post("dialer", { id, to })).json()) as Answer).events[0]!;
    assert.equal((await call("1", "+33 (0)1 99 00 11 42")).person, chloe);
    const national = await call("2", "01 99 00 11 42");
    assert.deepEqual([national.status, national.person], ["stranger", null]);
    assert.match(national.why!, /no country code/);
    assert.deepEqual(await store.whoHolds("+0199001142"), []);
  });
});

describe("whose act it was, and whose words", () => {
  const read = (slug: string, event: unknown) => mapEvent(event, presetOf(slug)!.mapping, slug);

  it("a Calendly cancellation by the host is ours, with its reason and its time", () => {
    const sample = presetOf("calendly")!.sample as { payload: object };
    const cancel = (canceler_type: string) => read("calendly", { ...sample, event: "invitee.canceled", payload: { ...sample.payload, status: "canceled", cancellation: { canceler_type, reason: null, created_at: "2026-12-08T09:00:00Z" } } });
    const host = cancel("host");
    assert.deepEqual([host.line?.outcome, host.line?.from, host.at], ["sent", "us", "2026-12-08T09:00:00.000Z"]);
    assert.ok(!host.line!.note.includes('"'), "the answer they gave when booking is not what was said at the cancellation");
    assert.equal(cancel("invitee").line?.outcome, "replied");
  });

  it("a reply in a conversation a teammate opened in Intercom is the customer's", () => {
    const admin = { type: "admin", id: "1", email: "sam@acme-test.example" };
    const customer = { type: "user", id: "u1", email: MAYA.email };
    const m = read("intercom", { topic: "conversation.user.replied", id: "n1", data: { item: { source: { author: admin, body: "Hello from us" }, conversation_parts: { conversation_parts: [{ author: customer, body: null }] } } } });
    assert.deepEqual([m.email, m.handle], [MAYA.email, "u1"]);
    assert.ok(!m.line!.note.includes("Hello from us"));
  });

  it("a contact card sent to the Telegram bot names its sender only when it is their own", () => {
    const shared = (user_id?: number) => read("telegram", { update_id: 1, message: { from: { id: 7 }, contact: { phone_number: "+14155550134", ...(user_id ? { user_id } : {}) } } }).phone;
    assert.deepEqual([shared(7), shared(8), shared()], ["+14155550134", null, null]);
  });

  it("a Stripe checkout is a payment only once paid", () => {
    const signal = (type: string, payment_status: string) => read("stripe-checkout", { id: "evt_1", type, data: { object: { payment_status } } }).line?.signal;
    assert.equal(signal("checkout.session.completed", "paid"), "payment");
    assert.equal(signal("checkout.session.completed", "unpaid"), undefined);
    assert.equal(signal("checkout.session.completed", "no_payment_required"), undefined);
    assert.equal(signal("checkout.session.async_payment_succeeded", "paid"), "payment");
  });

  it("every message they write on LinkedIn has its words", () => {
    const sample = presetOf("bereach")!.sample as { data: object };
    const m = read("bereach", { ...sample, id: "evt_9", type: "message.received", data: { ...sample.data, repliedAt: undefined, receivedAt: "2026-12-07T11:00:00.000Z", text: "Thursday works" } });
    assert.deepEqual([m.at, m.line?.outcome, m.line?.note], ["2026-12-07T11:00:00.000Z", "replied", 'Wrote to you on LinkedIn: "Thursday works"']);
  });
});

describe("a tool that serves several accounts of ours", () => {
  it("an event is the line of the member whose account it came through; an account nobody named is the workspace's own", async () => {
    const { store, cfg, maya, post } = await book();
    const member = cfg.owners.find((o) => o.key !== cfg.actor)!.key;
    const sample = presetOf("bereach")!.sample as { data: Record<string, unknown> };
    const event = (id: string, account: string, minute: number) => ({ ...sample, id, timestamp: `2026-12-07T10:${minute}:00.000Z`, type: "message.sent", data: { ...sample.data, account: { id: account }, sentAt: `2026-12-07T10:${minute}:00.000Z`, text: `Hello Maya ${id}` } });
    assert.equal(typeof mappingOf({ ...presetOf("bereach")!.mapping, account: undefined, owners: { acc_theirs: member } }), "string", "`owners` needs the path to the account");
    assert.equal(typeof mappingOf({ ...presetOf("bereach")!.mapping, owners: { acc_theirs: 7 } }), "string");
    assert.equal(((await logSource(store, cfg, { channel: "bereach", mapping: { ...presetOf("bereach")!.mapping, owners: { acc_theirs: member } } }, undefined, "alexandre", NOW)) as { ok: boolean }).ok, true);
    for (const [id, account, minute] of [["e1", "acc_theirs", 20], ["e2", "acc_other", 21]] as const) assert.equal(((await (await post("bereach", event(id, account, minute))).json()) as { events: { status: string }[] }).events[0]!.status, "landed");
    const owners = Object.fromEntries((await store.touches(maya)).map((t) => [t.external_id, t.owner]));
    assert.equal(owners["bereach:e1"], member, JSON.stringify(owners));
    assert.notEqual(owners["bereach:e2"], member, "the account not named is not theirs");
    assert.ok("bereach:e2" in owners, JSON.stringify(owners));
  });
});

describe("a channel connected before its ready mapping changed", () => {
  type Answer = { events: { status: string }[] };
  type Channels = { channels: { channel: string; mapping: unknown; note?: string }[] };
  const before = (slug: string) => EARLIER[slug]!.at(-1)!;

  it("unedited, it is read as today's, and says the event to tick until one arrives; what is saved stays", async () => {
    const { store, cfg, post, lines } = await book();
    await store.saveDoor({ name: "ringover", preset: "ringover", mapping: before("ringover") }, "alexandre", NOW.toISOString());
    const channel = async () => ((await askChannels(store, cfg, NOW)) as unknown as Channels).channels[0]!;
    assert.deepEqual((await channel()).mapping, presetOf("ringover")!.mapping);
    assert.match((await channel()).note!, /call\.missed/);
    const sample = presetOf("ringover")!.sample as { data: object };
    assert.equal(((await (await post("ringover", { ...sample, event: "missed" })).json()) as Answer).events[0]!.status, "landed");
    assert.deepEqual((await lines()).map((t) => t.outcome), ["no_answer"]);
    assert.equal((await channel()).note, undefined);
    assert.deepEqual(JSON.parse((await store.door("ringover"))!.mapping!), before("ringover"));
  });

  it("every earlier release of every preset is read as today's", () => {
    for (const [slug, releases] of Object.entries(EARLIER)) for (const release of releases) assert.deepEqual(followPreset(release, slug, slug)?.mapping, presetOf(slug)!.mapping, slug);
  });

  it("settings added beside a release are kept on today's, whatever the channel is named", () => {
    const own = { channel: "linkedin", outcome: "replied", says: "Reacted to your post" } as const;
    const saved = { ...before("bereach"), owners: { acc_1: "sam" }, lines: { ...before("bereach").lines, "post.reacted": own } };
    const today = presetOf("bereach")!.mapping;
    const want = { ...today, owners: { acc_1: "sam" }, lines: { ...today.lines, "post.reacted": own } };
    assert.deepEqual(followPreset(saved, null, "bereach")?.mapping, want);
    assert.deepEqual(followPreset(saved, null, "li-sam")?.mapping, want);
  });

  it("an edited mapping is read as saved, and says which changes it does not have", async () => {
    const { store, cfg } = await book();
    const old = before("aircall");
    const saved = { ...old, lines: { ...old.lines, "call.ended inbound": { ...old.lines!["call.ended inbound"]!, says: "Rang us" } } };
    await logSource(store, cfg, { channel: "aircall", mapping: saved }, undefined, "alexandre", NOW);
    const [channel] = ((await askChannels(store, cfg, NOW)) as unknown as Channels).channels;
    assert.deepEqual(channel!.mapping, saved);
    assert.match(channel!.note!, /`kind`.*`lines\.call\.ended inbound done`.*docs\/channels\/aircall\.md/);
  });

  it("a setting taken out of today's mapping is not put back", () => {
    const { whatsappReplied: _, ...lines } = presetOf("lemlist")!.mapping.lines!;
    const saved = { ...presetOf("lemlist")!.mapping, lines };
    assert.deepEqual(followPreset(saved, null, "lemlist")?.mapping, saved);
  });

  it("a kind of one's own keeps the release it was written for, where `kind` reads otherwise since", () => {
    const old = before("aircall");
    const saved = { ...old, lines: { ...old.lines, "call.tagged inbound": { channel: "call", outcome: "replied", says: "Tagged" } as const } };
    const got = followPreset(saved, null, "aircall")!;
    assert.deepEqual(got.mapping, saved);
    assert.ok(got.behind.includes("kind"));
  });

  it("a mapping of no preset is left alone", () => {
    const saved = { email: "a.email", at: "a.at" };
    assert.equal(followPreset(saved, null, "my-backend"), null);
    assert.deepEqual(followPreset(saved, null, "calendly"), { preset: presetOf("calendly"), mapping: saved, earlier: false, behind: [] });
  });

  // A preset's mapping that changes without the old one kept in `presets/earlier.ts` strands every channel that holds it.
  it("today's mappings are the ones `earlier.ts` was last written against", () => {
    const now = createHash("sha256").update(JSON.stringify(PRESETS.map((p) => [p.slug, p.mapping]))).digest("hex").slice(0, 16);
    assert.equal(now, "d4a5b8fab6517493", "A preset's mapping changed: add the one it replaces to presets/earlier.ts, then write the new hash here.");
  });
});

describe("the Channels page", () => {
  it("lists every source of the setup, pushed or pulled, and what the assistants collect, each with its last event", async () => {
    const d = await testDb();
    const slug = `t-${randomBytes(6).toString("hex")}`;
    const cfg = config({ sources: [{ type: "feed", name: "shop", location: "https://shop.example/feed" }, { type: "calcom", name: "calendar", webhook: true, tokenEnv: "CAL", owner: "ben" }, { type: "calcom", name: "calendar-team", tokenEnv: "CAL2" }] });
    const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
    const store = new Store(d, id);
    await store.saveLead({ source: "founder", sourceId: MAYA.email, ...MAYA }, NOW.toISOString());
    const maya = (await store.findPerson(MAYA.email))!;
    const earlier = new Date(NOW.getTime() - 3_600_000).toISOString();
    assert.equal(((await log(store, cfg, { person: maya, done: [{ channel: "email", outcome: "replied", note: "Asked for the price", at: earlier, collected: true }], signal: { kind: "booked", source: "calendar", at: earlier, externalId: "b1" }, next: { channel: "email", due: "2027-01-15", what: "Follow" } }, "alexandre", NOW)) as { ok: boolean }).ok, true);
    const s = await channelsScreen(sessionCookie({ workspace: id, member: "alexandre" }).split(";")[0]!, d, NOW);
    assert.ok("channels" in s);
    assert.deepEqual(s.channels.sources.map((x) => [x.name, x.how, x.owner, x.lastEventAt]), [["shop", "pulled", null, null], ["calendar", "both", "Ben", earlier]], "a tool set up twice is one row");
    assert.deepEqual(s.channels.collected.map((x) => [x.channel, x.lines, x.lastAt]), [["email", 1, earlier]], "a day planned ahead is not an event");
  });
});

describe("the door", () => {
  it("refuses a wrong key, takes the key five ways, answers a tool that checks the address", async () => {
    const { d, id, slug, post, store, cfg } = await book();
    await logSource(store, cfg, { channel: "tally" }, undefined, "alexandre", NOW);
    const key = doorKey((await doorsSecret(d, id, false))!, "tally");
    const tally = presetOf("tally")!.sample as { eventId: string };
    const n = (i: number) => ({ ...tally, eventId: `e${i}` });
    assert.equal((await post("tally", n(0), { key: "ck_wrong" })).status, 401);
    assert.equal((await post("tally", n(0), { key: doorKey((await doorsSecret(d, id, false))!, "typeform") })).status, 401, "a door's key opens that door only");
    assert.equal((await post("tally", n(1), { headers: { authorization: `Bearer ${key}` } })).status, 200);
    assert.equal((await post("tally", n(2), { headers: { authorization: `Basic ${Buffer.from(`any:${key}`).toString("base64")}` } })).status, 200);
    assert.equal((await post("tally", n(3), { headers: { "x-channel-key": key } })).status, 200);
    assert.equal((await post("tally", n(4), { headers: { "x-telegram-bot-api-secret-token": key } })).status, 200);
    assert.equal((await post("tally", n(5), { headers: { "x-signature-256": createHmac("sha256", key).update(JSON.stringify(n(5))).digest("hex") } })).status, 200);
    assert.equal((await post("tally", n(6), { headers: {} })).status, 401, "no key at all");
    assert.equal((await handle(new Request(`https://book.example.com/in/${slug}/any/tally`, { method: "HEAD" }), d)).status, 200);
    assert.deepEqual(await (await post("slack", { type: "url_verification", challenge: "c-1" })).json(), { challenge: "c-1" });
    const zoomCheck = { event: "endpoint.url_validation", payload: { plainToken: "plain-1" } };
    assert.equal((await post("zoom", zoomCheck)).status, 400, "Zoom's check needs Zoom's secret");
    await setSecret(d, id, vendorSecretName("zoom"), "zoom-secret");
    assert.deepEqual(await (await post("zoom", zoomCheck)).json(), { plainToken: "plain-1", encryptedToken: createHmac("sha256", "zoom-secret").update("plain-1").digest("hex") });
  });

  it("a body too big in bytes, or nested past reason, is refused, never a crash (found on the live door, 7 Dec)", async () => {
    const { store, cfg, post } = await book();
    await logSource(store, cfg, { channel: "tally" }, undefined, "alexandre", NOW);
    // 300,000 three-byte characters: 900 KB on the wire, though only 300,000 UTF-16 units.
    assert.equal((await post("tally", { note: "€".repeat(300_000) })).status, 413);
    const deep = await post("tally", "[".repeat(20_000) + "]".repeat(20_000));
    assert.equal(deep.status, 400);
    assert.equal(((await deep.json()) as { error: string }).error, "invalid_body");
  });

  it("a stranger waits to be confirmed and creates nobody; known later, their events land", async () => {
    const { store, cfg, post, maya } = await book();
    const sample = presetOf("typeform")!.sample;
    const stranger = JSON.parse(JSON.stringify(sample).replaceAll("maya.okafor@northwind-labs.example", "omar.haddad@fernhill.example").replaceAll("+14155550134", "+14155550177").replace("resp0example0id01", "resp-omar-1"));
    const res = (await (await post("typeform", stranger)).json()) as { events: { status: string }[] };
    assert.equal(res.events[0]!.status, "stranger");
    assert.equal(await store.findPerson("omar.haddad@fernhill.example"), null, "nobody is made by a webhook");
    const view = await askChannels(store, cfg, NOW);
    assert.equal(view.toConfirm.length, 1);
    assert.deepEqual([view.toConfirm[0]!.email, view.toConfirm[0]!.channel, view.toConfirm[0]!.why], ["omar.haddad@fernhill.example", "typeform", "not in the book"]);
    assert.ok(!JSON.stringify(view).includes("ck_"), "a door's key is never read through the assistant");
    // The founder adds them: the next pass lands what waited.
    await store.saveLead({ source: "founder", sourceId: "omar.haddad@fernhill.example", name: "Omar Haddad", email: "omar.haddad@fernhill.example" }, NOW.toISOString());
    const after = await askChannels(store, cfg, NOW);
    assert.equal(after.toConfirm.length, 0);
    const omar = (await store.findPerson("omar.haddad@fernhill.example"))!;
    assert.notEqual(omar, maya);
    assert.equal((await store.touches(omar)).filter((t) => t.outcome === "replied").length, 1);
    assert.equal((await store.touches(maya)).filter((t) => t.outcome !== "planned").length, 0, "nothing on anybody else");
  });

  it("a tool with no mapping waits in the inbox; a mapping saved by the assistant reads what waited", async () => {
    const { store, cfg, post, maya, lines } = await book();
    const body = { id: "evt-9", happened: "2026-12-07T10:15:00Z", who: { mail: MAYA.email }, what: "demo.requested", words: "We would like a demo for our team of eight people next week please, thank you so much" };
    const res = (await (await post("homegrown", body)).json()) as { events: { status: string }[] };
    assert.equal(res.events[0]!.status, "unmapped");
    const view = await askChannels(store, cfg, NOW);
    const door = view.channels.find((c) => c.channel === "homegrown")!;
    assert.equal(door.mapping, "none yet: what arrives waits");
    assert.match(String(door.samples![0]), /demo\.requested/, "the payload to propose a mapping from");
    assert.match(String(((await logSource(store, cfg, { channel: "homegrown", mapping: { email: "who.mail", lines: { "*": { channel: "telex", outcome: "replied", says: "x" } } } }, undefined, "alexandre", NOW)) as { message?: string }).message), /Nothing was written/);
    const saved = (await logSource(store, cfg, { channel: "homegrown", mapping: { email: "who.mail", at: "happened", kind: "what", text: "words", externalId: "id", lines: { "demo.requested": { channel: "event", outcome: "replied", says: "Asked for a demo" }, "*": null } } }, undefined, "alexandre", NOW)) as { read: { status: string; person: string }[] };
    assert.deepEqual(saved.read.map((r) => [r.status, r.person]), [["landed", maya]]);
    const got = await lines();
    assert.deepEqual(got.map((t) => [t.channel, t.outcome, t.note, t.external_id]), [["event", "replied", 'Asked for a demo: "We would like a demo for our team of eight people next…"', "homegrown:evt-9"]]);
    assert.equal(((await (await post("homegrown", { ...body, id: "evt-10", what: "page.viewed" })).json()) as { events: { status: string }[] }).events[0]!.status, "skipped", "a kind the mapping leaves out");
    const rows = await store.inbox("homegrown", 10);
    assert.ok(rows.filter((r) => r.payload).length <= 5, "the last payloads only");
  });
});

describe("add new people automatically", () => {
  const as = (email: string, phone: string, id: string) => JSON.parse(JSON.stringify(presetOf("typeform")!.sample).replaceAll(MAYA.email, email).replaceAll(MAYA.phone, phone).replace("resp0example0id01", id));

  it("on, somebody new with a real identity is added and the event is theirs", async () => {
    const { d, id, store, post } = await book();
    await updateWorkspace(d, id, { config: { autoAdd: true } });
    const res = (await (await post("typeform", as("omar.haddad@fernhill.example", "+14155550177", "r-omar"))).json()) as { events: { status: string; person: string }[] };
    assert.equal(res.events[0]!.status, "landed");
    const omar = (await store.findPerson("omar.haddad@fernhill.example"))!;
    assert.equal(res.events[0]!.person, omar);
    assert.equal(await store.findPerson("+14155550177"), omar, "the phone the event carried is theirs too");
    assert.equal((await store.touches(omar)).filter((t) => t.outcome === "replied").length, 1);
  });

  it("on, a machine's sender and a key held by two people still wait under To confirm", async () => {
    const { d, id, store, cfg, post } = await book();
    await updateWorkspace(d, id, { config: { autoAdd: true } });
    const bot = (await (await post("typeform", as("no-reply@fernhill.example", "+14155550188", "r-bot"))).json()) as { events: { status: string }[] };
    assert.equal(bot.events[0]!.status, "stranger");
    assert.equal(await store.findPerson("no-reply@fernhill.example"), null);
    await store.saveLead({ source: "founder", sourceId: "lena@fernhill.example", name: "Lena Brook", email: "lena@fernhill.example", phone: "+14155550199" }, NOW.toISOString());
    const two = (await (await post("typeform", as(MAYA.email, "+14155550199", "r-two"))).json()) as { events: { status: string }[] };
    assert.equal(two.events[0]!.status, "stranger", "held by several people: a person chooses");
    assert.equal((await askChannels(store, cfg, NOW)).toConfirm.length, 2);
  });

  it("on, what comes under a number two people share makes nobody new, and is said to exist on both", async () => {
    const { d, id, store, cfg, post } = await book();
    await updateWorkspace(d, id, { config: { autoAdd: true } });
    for (const n of ["ann", "bob"]) {
      const key = await store.saveLead({ source: "founder", sourceId: `${n}@reed.example`, name: `${n} Reed`, email: `${n}@reed.example` }, NOW.toISOString());
      await log(store, cfg, { person: key, contact: [{ kind: "phone", value: "+33155550100", source: "contacts", confidence: "sure", seenAt: "2026-11-01T08:00:00Z" }] }, "sam", NOW);
    }
    const people = async () => Number((await store.query("SELECT count(*) n FROM person", 1)).rows[0]!.n);
    const before = await people();
    const came = (await (await post("typeform", as("", "+33155550100", "r-shared"))).json()) as { events: { status: string }[] };
    assert.equal(came.events[0]!.status, "stranger");
    assert.equal(await people(), before);
    for (const [who, other] of [["ann", "bob"], ["bob", "ann"]]) {
      const said = (await askPerson(store, cfg, `${who}@reed.example`, NOW)) as Record<string, any>;
      assert.equal(said.maybeTheirs.events.length, 1);
      assert.match(JSON.stringify(said.maybeTheirs.events[0].orElse), new RegExp(`${other} Reed`, "i"));
    }
    assert.equal(((await askPerson(store, cfg, MAYA.email, NOW)) as Record<string, any>).maybeTheirs, undefined);
    // An address nobody holds, beside the shared number, is somebody new: a colleague behind the same switchboard.
    await post("typeform", as("cy@reed.example", "+33155550100", "r-new"));
    assert.equal(await people(), before + 1);
  });

  it("off (a workspace made before the setting), nobody is added", async () => {
    const { store, post } = await book();
    const res = (await (await post("typeform", as("omar.haddad@fernhill.example", "+14155550177", "r-omar"))).json()) as { events: { status: string }[] };
    assert.equal(res.events[0]!.status, "stranger");
    assert.equal(await store.findPerson("omar.haddad@fernhill.example"), null);
  });

  it("tells a machine's sender from a person", () => {
    for (const e of ["noreply@x.example", "No-Reply+abc@x.example", "mailer-daemon@x.example", "notifications@x.example", "bounce@x.example", "news@mail.x.example", "anyone@mcsv.net", "a@em.sendgrid.net"]) assert.ok(isMachineSender(e), e);
    for (const e of ["omar.haddad@fernhill.example", "noreen@x.example", "replyto.jane@x.example"]) assert.ok(!isMachineSender(e), e);
  });
});

describe("a CRM's export file", () => {
  const first = (csv: string) => { const s = sheetOf(csv); assert.notEqual(typeof s, "string"); return s as unknown as { rows: Record<string, string>[]; from?: string }; };
  const want = { name: "Maya Okafor", email: MAYA.email, company: "Northwind Labs", role: "Head of Sales", phone: MAYA.phone };
  it("HubSpot, Pipedrive, Salesforce, Attio and Apollo headers are read as they are exported", () => {
    const hubspot = first(`Record ID,First Name,Last Name,Email,Phone Number,Company Name,Job Title,Lifecycle Stage\n7101,Maya,Okafor,${MAYA.email},${MAYA.phone},Northwind Labs,Head of Sales,Lead`);
    assert.deepEqual([hubspot.from, hubspot.rows[0]], ["HubSpot", want]);
    const pipedrive = first(`Person - ID,Person - Name,Person - Email - Work,Person - Email - Home,Person - Phone - Work,Person - Organization,Person - Job title\n8,Maya Okafor,${MAYA.email},maya@home.example,${MAYA.phone},Northwind Labs,Head of Sales`);
    assert.deepEqual([pipedrive.from, pipedrive.rows[0]], ["Pipedrive", want]);
    const salesforce = first(`Id,FirstName,LastName,Email,Phone,MobilePhone,Title,Company\n00Q1,Maya,Okafor,${MAYA.email},${MAYA.phone},,Head of Sales,Northwind Labs`);
    assert.deepEqual([salesforce.from, salesforce.rows[0]], ["Salesforce", { ...want }]);
    const attio = first(`Record ID,Name,Email addresses,Phone numbers,Company,Job title,LinkedIn\nr1,Maya Okafor,"${MAYA.email}, maya@home.example",${MAYA.phone},Northwind Labs,Head of Sales,${MAYA.linkedinUrl}`);
    assert.deepEqual([attio.from, attio.rows[0]], ["Attio", { ...want, linkedinUrl: MAYA.linkedinUrl }]);
    const apollo = first(`First Name,Last Name,Title,Company Name,Email,Work Direct Phone,Person Linkedin Url,Apollo Contact Id\nMaya,Okafor,Head of Sales,Northwind Labs,${MAYA.email},${MAYA.phone},${MAYA.linkedinUrl},a1`);
    assert.deepEqual([apollo.from, apollo.rows[0]], ["Apollo", { ...want, linkedinUrl: MAYA.linkedinUrl }]);
    assert.equal(first(`name,email\nMaya Okafor,${MAYA.email}`).from, undefined);
  });
});

describe("the key of a door", () => {
  it("is one key, when the first two needs of it come at the same moment", async () => {
    const { d, id } = await book();
    const made = await Promise.all([0, 1, 2, 3].map(() => doorsSecret(d, id, true)));
    assert.equal(new Set(made).size, 1);
  });
});

describe("a write that fails", () => {
  const preset = PRESETS.find((p) => mapEvent(p.sample, p.mapping, p.slug).email === MAYA.email)!;

  it("leaves no receipt: the tool's retry is taken, and counts once", async () => {
    const { post, lines } = await book();
    mock.method(Store.prototype, "appendTouch", () => Promise.reject(new Error("the write broke")), { times: 1 });
    const first = await post(preset.slug, preset.sample).then((r) => r.status, () => 500);
    mock.restoreAll();
    assert.notEqual(first, 200);
    assert.equal((await lines()).length, 0);
    assert.equal((await post(preset.slug, preset.sample)).status, 200);
    assert.equal((await lines()).length, 1);
    assert.equal((await post(preset.slug, preset.sample)).status, 200);
    assert.equal((await lines()).length, 1);
  });

  it("the same event twice at the same moment is one line, also when the first of the two breaks", async () => {
    const { post, lines, store } = await book();
    mock.method(Store.prototype, "appendTouch", () => Promise.reject(new Error("the write broke")), { times: 1 });
    const both = await Promise.all([0, 1].map(() => post(preset.slug, preset.sample).then((r) => r.status, () => 500)));
    mock.restoreAll();
    assert.equal(both.filter((s) => s === 200).length, 1, "one broke, the other was taken");
    assert.equal((await lines()).length, 1);
    await Promise.all([0, 1].map(() => post(preset.slug, preset.sample)));
    assert.equal((await lines()).length, 1);
    assert.equal((await store.inbox(preset.slug, 10)).length, 1);
  });
});

describe("what a stranger sends to a door", () => {
  /** A body that goes on for 4 MB, and how much of it was taken. */
  const long = () => {
    const taken = { bytes: 0 };
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (taken.bytes >= 4_000_000) return c.close();
        taken.bytes += 65_536;
        c.enqueue(new Uint8Array(65_536));
      },
    }, { highWaterMark: 0 });
    return { taken, init: { method: "POST", body, duplex: "half" } as RequestInit };
  };

  it("is not read past the size a door takes, and no key is needed to be told so", async () => {
    const { d, slug, post } = await book();
    await post("tool", {});
    const { taken, init } = long();
    const res = await handle(new Request(`https://book.example.com/in/${slug}/any/tool?key=wrong`, init), d);
    assert.equal(res.status, 413);
    assert.ok(taken.bytes < 700_000, `${taken.bytes} bytes read`);
    const said = await handle(new Request(`https://book.example.com/in/${slug}/any/tool`, { method: "POST", headers: { "content-length": "600000" }, body: "{}" }), d);
    assert.equal(said.status, 413);
  });

  it("with digits and a quote that never closes, is refused at once", () => {
    const text = `"${'\\"'.repeat(100_000)}1234567890123456`;
    const before = performance.now();
    assert.throws(() => parseJson(text), SyntaxError);
    assert.ok(performance.now() - before < 1000);
  });

  it("with a kind every object has, is a line like any other, and its stranger breaks no page", async () => {
    const { d, id, store, cfg, post } = await book();
    await logSource(store, cfg, { channel: "forms", mapping: { email: "email", kind: "type", lines: { booked: { channel: "meeting", outcome: "replied", says: "Booked" } } } }, undefined, "alexandre", NOW);
    for (const type of ["constructor", "toString", "__proto__"]) {
      const res = await post("forms", { type, email: `${type.replace(/_/g, "")}@later.example` });
      assert.equal(res.status, 200, type);
      await store.saveLead({ source: "founder", sourceId: `${type.replace(/_/g, "")}@later.example`, name: type, email: `${type.replace(/_/g, "")}@later.example` }, NOW.toISOString());
    }
    const screen = await channelsScreen(sessionCookie({ workspace: id, member: "alexandre" }).split(";")[0]!, d, NOW);
    assert.ok("channels" in screen);
    await askChannels(store, cfg, NOW);
    assert.equal((await store.waitingIn("stranger")).length, 0, "they landed");
  });

  it("in an address whose % escapes say nothing, is nobody's page, not an error", async () => {
    const { d } = await book();
    for (const [method, path] of [["GET", "/static/%E0/x.png"], ["GET", "/static/a/%zz"], ["POST", "/in/%E0/any/tool"], ["POST", "/in/a/any/%"]] as const) {
      assert.equal((await handle(new Request(`https://book.example.com${path}`, { method }), d)).status, 404, path);
    }
  });
});
