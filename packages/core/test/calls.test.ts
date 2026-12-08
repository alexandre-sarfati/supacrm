import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { pushedCall, upmeetCall } from "../src/connectors/calls.ts";
import type { PushedCall } from "../src/connectors/calls.ts";
import { createWorkspace, setSecret, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { callGist, callNote, takeCalls } from "../src/book/calls.ts";
import { pullAll } from "../src/book/pull.ts";
import { handle } from "../src/http/app.ts";
import { personView } from "../src/view/person.ts";
import { account, book, config, NOW } from "./connectors/book.ts";

// Recorded calls a recorder pushes or a pass fetches: a line on whoever of the book took part, by an exact email or phone; the rest is not kept.
process.env.SECRETS_KEY = "test";

const call = (over: Partial<PushedCall> = {}): PushedCall => ({
  id: "c1", at: "2026-12-03T09:00:00.000Z", durationS: 900, answered: true, failed: false, title: "Rendez-vous de 15 min", summary: "# Meeting report\nDate: 3 Dec\nThey want to try the product on two LinkedIn accounts next week. Then more.",
  transcript: "[0s] Ben: Hello\n[2s] A1: Hi", recording: "https://app.upmeet.ai/meetings/1", by: "ben@book.example.com",
  participants: [{ name: "Ben", email: "ben@book.example.com" }, { name: "Person a1", email: "a1@acme.fr" }], ...over,
});

describe("recorded calls", () => {
  it("reads UpMeet's meeting and a pushed call defensively", () => {
    const m = { meeting: { id: 3433850, name: "SEO", status: "finished", createdAt: "2026-12-03T13:21:12+00:00", actuallyStartedAt: "2026-12-03T13:00:00+00:00", statistics: { duration: 1260 }, summary: { text: "Summary" }, user: { email: "Ben@x.fr", firstName: "Benjamin", lastName: "Joseph" } }, attendees: [{ name: "Jeoffrey", emailAddress: "J@k.fr" }], speakers: [{ name: "Benjamin Joseph B" }, { name: "Jeoffrey" }, { name: "Ana Lopez" }], transcript: "words" };
    assert.deepEqual(upmeetCall(m), { id: "upmeet:3433850", at: "2026-12-03T13:00:00.000Z", durationS: 1260, answered: true, title: "SEO", summary: "Summary", transcript: "words", recording: "https://app.upmeet.ai/meetings/3433850", failed: false, by: "ben@x.fr", participants: [{ name: "Jeoffrey", email: "j@k.fr", phone: null }, { name: "Ana Lopez", email: null, phone: null }] }, "a speaker is a name, the recorder's own left out");
    assert.equal(upmeetCall({ meeting: { ...m.meeting, status: "processing" } }), null, "not finished: no call yet");
    assert.equal(upmeetCall({ ...m, meeting: { ...m.meeting, status: "failed" }, transcript: null })?.failed, true, "failed: kept, nothing said of who talked");
    assert.equal(pushedCall({ id: 1, at: "nope" }), null);
    assert.equal(pushedCall({ id: 1, at: NOW.toISOString(), recording: "javascript:alert(1)" })?.recording, null, "only an https recording");
  });

  it("says the summary's gist and the length, never the transcript", () => {
    assert.equal(callGist(call().summary), "They want to try the product on two LinkedIn accounts next week");
    assert.equal(callNote(call()), "They want to try the product on two LinkedIn accounts next week (15 min)");
    assert.equal(callNote({ summary: null, title: "Rendez-vous", durationS: null }), "Rendez-vous");
    assert.equal(callGist("# Meeting report – Discovery and demo call (acme.example)\n\n**Date and time:** 2026-12-07, 18:00\n\n## 1. Context\n- They help **manufacturers** obtain public funding and want more calls booked.\n"), "They help manufacturers obtain public funding and want more calls booked", "a heading is the recorder's title, not what was said");
  });

  it("writes a line on whoever the book holds, by email or phone, once; keeps nothing else", async () => {
    const store = await book([account("a1"), account("a2", { extra: { phone: "+33 6 12 34 56 78" } })]);
    const cfg = config();
    const taken = await takeCalls(store, cfg, "calls", [
      call(),
      call({ id: "c2", answered: false, summary: null, transcript: null, participants: [{ name: "A2", phone: "+33612345678" }] }),
      call({ id: "c3", participants: [{ name: "Ben", email: "ben@book.example.com" }, { name: "Stranger", email: "who@else.io" }] }),
      call({ id: "c4", participants: [{ name: "Alexandre", email: "alex@book.example.com" }, { name: "Ben", email: "ben@book.example.com" }] }),
      call({ id: "c5", answered: false, failed: true, summary: null, transcript: null }),
      call({ id: "c6", participants: ["a1@acme.fr", "a2@acme.fr", "x@y.io", "z@y.io"].map((email) => ({ email })) }),
    ], NOW);
    const a1 = (await store.findPerson("a1@acme.fr"))!;
    const a2 = (await store.findPerson("a2@acme.fr"))!;
    assert.deepEqual(taken.map((t) => [t.id, t.kept, t.new, t.people]), [["c1", true, true, [a1]], ["c2", true, true, [a2]], ["c3", false, false, []], ["c4", false, false, []], ["c5", false, false, []], ["c6", false, false, []]], "a stranger, the team alone, a failed recording, a group's call: not kept");
    assert.deepEqual((await store.calls(["call:c1", "call:c2", "call:c3", "call:c4", "call:c5", "call:c6"])).map((c) => c.external_id), ["call:c1", "call:c2"], "only a call with its line is kept");
    const lines = (await store.touches()).filter((t) => t.channel === "call").sort((a, b) => a.external_id!.localeCompare(b.external_id!));
    assert.deepEqual(lines.map((t) => [t.person, t.outcome, t.owner, t.external_id]), [[a1, "talked", "ben", "call:c1"], [a2, "no_answer", "ben", "call:c2"]]);
    assert.equal(lines[0]!.note, "They want to try the product on two LinkedIn accounts next week (15 min)");
    assert.equal((await takeCalls(store, cfg, "calls", [call()], NOW))[0]!.new, false, "pushed twice: one call");
    assert.equal((await store.touches()).filter((t) => t.channel === "call").length, 2, "and one line");
    const panel = await personView(store, cfg, a1, NOW);
    const shown = panel!.timeline.filter((l) => l.evidence);
    assert.deepEqual(shown.map((l) => l.evidence), [{ recording: "https://app.upmeet.ai/meetings/1", transcript: "[0s] Ben: Hello\n[2s] A1: Hi" }]);
  });

  it("never attaches a call by a name: a founder's private call naming somebody of the book is not kept", async () => {
    const store = await book([account("a1")]);
    const cfg = config();
    // The recorder heard a voice it named like somebody of the book, and the title names him too: neither is a key.
    const taken = await takeCalls(store, cfg, "calls", [call({ id: "p1", title: "Rendez-vous de 15 min between Ben and Person a1", participants: [{ name: "Ben", email: "ben@book.example.com" }, { name: "Person a1" }, { name: "a1" }] })], NOW);
    assert.deepEqual(taken.map((t) => [t.kept, t.people]), [[false, []]]);
    assert.deepEqual(await store.calls(["call:p1"]), [], "no transcript kept");
    assert.deepEqual((await store.touches()).filter((t) => t.channel === "call"), [], "no line");
  });

  it("takes a push only with the source's secret, on its own workspace", async () => {
    const d = await testDb();
    const slug = `t-${randomBytes(6).toString("hex")}`;
    const cfg = config({ sources: [{ type: "calls", name: "calls", provider: "upmeet", webhook: true, tokenEnv: "CALLS_WEBHOOK_SECRET", owner: "ben" }] });
    const id = await createWorkspace(d, { slug, name: "T", config: cfg as unknown as Record<string, unknown>, members: cfg.owners.map((o) => ({ ...o, avatar: null })) });
    await new Store(d, id).saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1")] }, NOW.toISOString());
    await setSecret(d, id, "CALLS_WEBHOOK_SECRET", "s3cret");
    const meeting = { meeting: { id: 7, name: "Demo", status: "finished", createdAt: NOW.toISOString(), statistics: { duration: 600 }, summary: { text: "We showed them the search on their own market today." }, user: { firstName: "Ben", lastName: null } }, attendees: [{ name: "Person a1", emailAddress: "a1@acme.fr" }], transcript: "hello" };
    const push = (path: string, key: string | null) => handle(new Request(`https://book.example.com${path}`, { method: "POST", headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(meeting) }), d);
    assert.equal((await push(`/in/${slug}/calls`, null)).status, 401);
    assert.equal((await push(`/in/${slug}/calls`, "wrong")).status, 401);
    assert.equal((await push(`/in/${slug}/other`, "s3cret")).status, 401);
    const res = await push(`/in/${slug}/calls`, "s3cret");
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, calls: [{ id: "upmeet:7", kept: true, new: true, people: [(await new Store(d, id).findPerson("a1@acme.fr"))!] }], kept: 1, dropped: 0 });
    assert.deepEqual((await new Store(d, id).touches()).filter((t) => t.channel === "call").map((t) => t.owner), ["ben"], "the source's member owns the call when the recorder gives no email");
  });

  it("reads Earline's finished calls each pass: the number dialled is who, the cursor its end, a call read twice one line", async () => {
    const store = await book([account("a1"), account("a2", { extra: { phone: "+33 6 12 34 56 78" } })]);
    const cfg = config({ sources: [{ type: "calls", name: "earline", provider: "earline", location: "https://earline.test/api/calls/recorded", tokenEnv: "EARLINE_API_KEY", owner: "alexandre" }] });
    const e1 = { id: "e1", at: "2026-12-03T09:00:00.000Z", number: "+33612345678", answered: true, summary: "They want to see the study on their own market first. · 2 min · https://earline.test/calls/e1", by: "owner@earline.test", contactName: "Person a2", durationSec: 120, page: "https://earline.test/calls/e1" };
    const e2 = { ...e1, id: "e2", at: "2026-12-03T09:30:00.000Z", number: "+41790000000", contactName: "Person a1", page: "https://earline.test/calls/e2" };
    const asked: string[] = [];
    const real = globalThis.fetch;
    let feed = [e1, e2];
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      asked.push(`${url} ${new Headers(init?.headers).get("authorization")}`);
      return new Response(JSON.stringify({ calls: feed }), { status: 200 });
    }) as typeof fetch;
    try {
      const env = { EARLINE_API_KEY: "k" };
      assert.equal((await pullAll(store, cfg, NOW, env))[0]!.error, null);
      const a2 = (await store.findPerson("a2@acme.fr"))!;
      assert.deepEqual((await store.touches()).filter((t) => t.channel === "call").map((t) => [t.person, t.outcome, t.owner, t.external_id]), [[a2, "talked", "alexandre", "call:e1"]], "by the number dialled, never by the name typed");
      assert.deepEqual((await store.calls(["call:e1", "call:e2"])).map((c) => c.external_id), ["call:e1"], "a number the book does not hold: not kept, whatever the name typed");
      feed = [e2];
      await pullAll(store, cfg, NOW, env);
      assert.deepEqual(asked, ["https://earline.test/api/calls/recorded Bearer k", `https://earline.test/api/calls/recorded?since=${encodeURIComponent(e2.at)} Bearer k`]);
      assert.equal((await store.touches()).filter((t) => t.channel === "call").length, 1, "read again: the same call, no second line");
    } finally {
      globalThis.fetch = real;
    }
  });

  it("a pass says a calls source it cannot read, and reads nothing of a pushed one", async () => {
    const store = await book();
    const cfg = config({ sources: [{ type: "calls", name: "phone", location: "https://earline.test/api/calls/recorded", tokenEnv: "K" }, { type: "calls", name: "rec", webhook: true, tokenEnv: "K" }] });
    const [phone, rec] = await pullAll(store, cfg, NOW, { K: "k" });
    assert.match(phone!.error ?? "", /provider: "earline"/, "no provider: said, never a silent empty read");
    assert.deepEqual([rec!.name, rec!.people, rec!.error], ["rec", 0, null]);
  });
});
