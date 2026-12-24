import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { nextActionOf } from "@gtmsync/rules";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { calcomPush, calSigned } from "../src/connectors/calcom.ts";
import { instantlyPush, ownerOfMailbox } from "../src/connectors/instantly.ts";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import { loadPeople } from "../src/book/people.ts";
import { handle } from "../src/http/app.ts";
import { account, config, NOW } from "./connectors/book.ts";

// What cal.com and Instantly push: lines on somebody the book holds, as the kit writes them when it reads them, once.
process.env.SECRETS_KEY = "test";

const CAL_SECRET = "a-cal-secret";
const IN_SECRET = "an-instantly-secret";
const booking = (trigger: string, extra: Record<string, unknown> = {}) => ({
  triggerEvent: trigger,
  createdAt: "2026-12-03T09:00:00.000Z",
  payload: { uid: "bk1", type: "outreach", title: "Outreach between Alexandre and A1", startTime: "2026-12-08T16:30:00.000Z", organizer: { email: "alexandre@team.fr", name: "Alex Founder" }, attendees: [{ email: "A1@acme.fr", name: "Person a1" }], ...extra },
});
const reply = { timestamp: "2026-12-03T09:30:00.000Z", event_type: "reply_received", campaign_name: "Berach - EN - test", lead_email: "a1@acme.fr", email_id: "em1", email_account: "ben@ours.fr", reply_subject: "Re: hello", reply_text_snippet: "Sounds  good,\ncall me", firstName: "Person", lastName: "a1" };
const FILTER = { include: ["berach"], exclude: ["falcon"] };

describe("cal.com and Instantly push", () => {
  it("reads a booking made, cancelled, moved; a reply and an interest of a campaign of ours", () => {
    const o = { timezone: "Europe/Paris", exclude: ["partner"] };
    const made = calcomPush(booking("BOOKING_CREATED"), o)!;
    assert.deepEqual(made.refs, ["a1@acme.fr"]);
    assert.deepEqual(made.done, [{ channel: "meeting", outcome: "booked", note: "Booked: 2026-12-08 17:30 Europe/Paris with Alex (outreach, cal.com booking bk1)", at: "2026-12-03T09:00:00.000Z", externalId: "calcom:bk1" }]);
    assert.equal(made.signal?.kind, "call_booked");
    assert.equal(calcomPush(booking("BOOKING_CANCELLED"), o)!.done![0]!.note, "Cancelled: the meeting of 2026-12-08 17:30 Europe/Paris with Alex (outreach, cal.com booking bk1)");
    const moved = calcomPush(booking("BOOKING_RESCHEDULED", { uid: "bk2", rescheduleUid: "bk1", rescheduleStartTime: "2026-12-07T16:30:00.000Z" }), o)!;
    assert.deepEqual(moved.done!.map((d) => d.externalId), ["calcom:bk1:cancelled", "calcom:bk2"]);
    assert.match(moved.done![0]!.note!, /^Rescheduled: the meeting of 2026-12-07 17:30 \(cal\.com booking bk1\) moved to 2026-12-08 17:30/);
    assert.equal(calcomPush({ triggerEvent: "PING", payload: {} }, o), null, "the address's test");
    assert.equal(calcomPush(booking("BOOKING_CREATED", { type: "partner-demo" }), o), null, "an excluded event type");
    const body = JSON.stringify(booking("BOOKING_CREATED"));
    assert.equal(calSigned(CAL_SECRET, createHmac("sha256", CAL_SECRET).update(body).digest("hex"), body), true);
    assert.equal(calSigned(CAL_SECRET, createHmac("sha256", "other").update(body).digest("hex"), body), false);

    assert.deepEqual(instantlyPush(reply, FILTER)!.done, [{ channel: "email", outcome: "replied", note: 'Subject "Re: hello": "Sounds good, call me"; mailbox ben@ours.fr', at: "2026-12-03T09:30:00.000Z", externalId: "instantly:em1" }]);
    assert.equal(instantlyPush({ ...reply, event_type: "lead_interested" }, FILTER)!.signal!.kind, "cold_interested");
    assert.equal(instantlyPush({ ...reply, campaign_name: "Falcon - FR" }, FILTER), null, "an excluded campaign is not read");
    assert.equal(instantlyPush({ ...reply, event_type: "email_opened" }, FILTER), null);
  });

  it("writes on somebody the book holds, once; a cancellation leaves the plan; unsigned is refused", async () => {
    const d = await testDb();
    const slug = `t-${randomBytes(6).toString("hex")}`;
    const cfg = config({ sources: [
      { type: "calcom", name: "calendar", webhook: true, tokenEnv: "CALCOM_WEBHOOK_SECRET", owner: "alexandre", exclude: ["partner"] },
      { type: "instantly", name: "instantly-replies", webhook: true, tokenEnv: "INSTANTLY_WEBHOOK_SECRET", include: ["berach"], exclude: ["falcon"] },
    ] });
    const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
    const store = new Store(d, id);
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1")] }, NOW.toISOString());
    await setSecret(d, id, "CALCOM_WEBHOOK_SECRET", CAL_SECRET);
    await setSecret(d, id, "INSTANTLY_WEBHOOK_SECRET", IN_SECRET);
    const a1 = (await store.findPerson("a1@acme.fr"))!;
    await log(store, cfg, { person: a1, next: { channel: "email", due: "2026-12-10", what: "Email: send the recap" } }, "alexandre", NOW);
    const cal = (b: unknown, secret = CAL_SECRET) => {
      const body = JSON.stringify(b);
      return handle(new Request(`https://book.example.com/in/${slug}/calendar`, { method: "POST", headers: { "content-type": "application/json", "x-cal-signature-256": createHmac("sha256", secret).update(body).digest("hex") }, body }), d);
    };
    const inst = (b: unknown, secret = IN_SECRET) => handle(new Request(`https://book.example.com/in/${slug}/instantly-replies`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${secret}` }, body: JSON.stringify(b) }), d);

    assert.equal((await cal(booking("BOOKING_CREATED"), "wrong")).status, 401);
    assert.equal((await inst(reply, "wrong")).status, 401);
    assert.deepEqual(await (await cal({ triggerEvent: "PING", payload: {} })).json(), { ok: true, kept: false });
    assert.deepEqual(await (await cal(booking("BOOKING_CREATED"))).json(), { ok: true, kept: true, id: "bk1", person: a1 });
    await cal(booking("BOOKING_CREATED"));
    await cal(booking("BOOKING_CANCELLED"));
    assert.deepEqual(await (await inst(reply)).json(), { ok: true, kept: true, id: "em1", person: a1 });
    await inst(reply);
    const lines = (await store.touches(a1)).filter((t) => t.outcome !== "planned");
    assert.deepEqual(lines.map((t) => [t.external_id, t.outcome, t.by]).sort(), [["calcom:bk1", "booked", "collector"], ["calcom:bk1:cancelled", "replied", "collector"], ["instantly:em1", "replied", "collector"]], "pushed twice: one line each, collected");
    assert.deepEqual((await store.signals("2000-01-01T00:00:00.000Z", a1)).map((s) => [s.kind, s.source]), [["call_booked", "calendar"]]);
    const [p] = (await loadPeople(store, NOW, a1)).facts;
    assert.equal(nextActionOf(p!.touches)?.note, "Email: send the recap", "a collected fact never changes the next");
    assert.deepEqual(await (await inst({ ...reply, lead_email: "nobody@else.fr", email_id: "em2" })).json(), { ok: true, kept: false, id: "em2", person: null });
    assert.equal(await store.findPerson("nobody@else.fr"), null, "nobody let in");
    const guest = { uid: "bk9", attendees: [{ email: "New@guest.fr", name: "Nina Guest" }] };
    assert.equal((await (await cal(booking("BOOKING_CANCELLED", guest))).json()).kept, false, "a cancellation lets nobody in");
    assert.equal((await (await cal(booking("BOOKING_CREATED", { ...guest, type: "partner-demo" }))).json()).kept, false, "nor does an excluded event type");
    const nina = (await (await cal(booking("BOOKING_CREATED", guest))).json()).person;
    await cal(booking("BOOKING_CREATED", guest));
    assert.equal(await store.findPerson("new@guest.fr"), nina, "who books a meeting enters");
    const [n] = (await loadPeople(store, NOW, nina)).facts;
    assert.deepEqual([n!.identity.name, n!.touches.map((t) => t.externalId).sort()], ["Nina Guest", ["calcom:bk9", "calcom:bk9:cancelled"]], "by their name, the meeting once, and the cancellation that overtook it is not lost");

    // Deliveries of one new guest that land together: one person, each booking once.
    const together = { attendees: [{ email: "twice@guest.fr", name: "Tom Twice" }] };
    await Promise.all(["bk10", "bk10", "bk10", "bk11"].map((uid) => cal(booking("BOOKING_CREATED", { ...together, uid }))));
    const tom = (await store.findPerson("twice@guest.fr"))!;
    const [t] = (await loadPeople(store, NOW, tom)).facts;
    assert.deepEqual(t!.touches.map((x) => x.externalId).sort(), ["calcom:bk10", "calcom:bk11"]);
    assert.equal((await store.query("SELECT count(DISTINCT person)::int AS n FROM record WHERE source_id = 'twice@guest.fr'", 1)).rows[0]!.n, 1, "one Tom");

    // Two replies the tool numbered differently are two lines, however alike and even in the same second.
    await inst({ ...reply, email_id: "em8" });
    await inst({ ...reply, email_id: "em9" });
    assert.deepEqual((await store.touches(a1)).map((x) => x.external_id).filter((id) => /em[89]/.test(id ?? "")).sort(), ["instantly:em8", "instantly:em9"]);
  });

  // A member the team only follows: nothing is his to do in the book.
  it("a followed member: his campaign mailbox's replies are his lines, his people leave the to-do", async () => {
    const d = await testDb();
    const slug = `t-${randomBytes(6).toString("hex")}`;
    const source = { type: "instantly", name: "instantly-replies", webhook: true, tokenEnv: "INSTANTLY_WEBHOOK_SECRET", include: ["berach"], ownerByMailbox: { ben: "^ben" } };
    assert.equal(ownerOfMailbox(source, "Ben.B@ours.fr"), "ben");
    assert.equal(ownerOfMailbox(source, "alex@ours.fr"), undefined);
    const cfg = config({ sources: [source], follow: { ben: "Ben" }, dailyCap: { alexandre: 5 } });
    const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
    const store = new Store(d, id);
    await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1"), account("a2"), account("a3")] }, NOW.toISOString());
    await setSecret(d, id, "INSTANTLY_WEBHOOK_SECRET", IN_SECRET);
    const [a1, a2, a3] = await Promise.all(["a1", "a2", "a3"].map(async (a) => (await store.findPerson(`${a}@acme.fr`))!));
    // Ben's meeting of today, his follow line of last week, and somebody of Alexandre's.
    await log(store, cfg, { person: a1!, next: { channel: "call", due: "2026-12-03", what: "Follow: meeting 18:00 Europe/Paris on 3 Dec, with Ben. Watch the mails in copy for a recap or a new booking.", owner: "ben" } }, "alexandre", NOW);
    await log(store, cfg, { person: a2!, next: { channel: "email", due: "2026-11-27", what: "Follow: watch the mails in copy for their answer.", owner: "ben" } }, "alexandre", NOW);
    await log(store, cfg, { person: a3!, next: { channel: "email", due: "2026-12-03", what: "Email: send the recap" } }, "alexandre", NOW);
    await handle(new Request(`https://book.example.com/in/${slug}/instantly-replies`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${IN_SECRET}` }, body: JSON.stringify(reply) }), d);
    assert.deepEqual((await store.touches(a1!)).filter((t) => t.external_id === "instantly:em1").map((t) => [t.owner, t.by]), [["ben", "collector"]], "a reply through Ben's mailbox is Ben's line");

    const todo = (await ask(store, cfg, {}, "alexandre", NOW)) as { todo: { key: string }[]; followed?: unknown; broken?: { items: { key: string }[] } };
    assert.deepEqual(todo.todo.map((t) => t.key), [a3], "Ben's people are on nobody's to-do");
    assert.equal(todo.followed, undefined, "no list of his side");
    assert.ok(!(todo.broken?.items ?? []).some((b) => b.key === a2), "a follow line is never late");
    const one = (await ask(store, cfg, { person: a1! }, "alexandre", NOW)) as { followed?: string };
    assert.match(one.followed ?? "", /^Ben's side, followed: read only/);

  });
});
