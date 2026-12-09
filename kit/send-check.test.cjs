// The send check's rules, offline: `node --test kit/send-check.test.cjs`. The channels are fakes (no book, no mailbox,
// no chat is read); the numbers are the kit's own rules.json. The gmail server's use of it: mcp/gmail.test.cjs.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { sendCheck, workingDays } = require("./send-check.cjs");

const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, "rules.json"), "utf8")).numbers;
const KEY = "l:jane", NOW = "2026-12-09T15:00:00.000Z", DRAFT = "2026-12-09T13:00:00.000Z";
const line = (at, out, id = at) => ({ externalId: id, at, out });

/**
 * A fake of conversations.cjs for one person: `events` per channel (oldest first), `through` the checkpoint of each
 * (everything read when left out), `channels` what a reader answered instead of reading.
 */
function kit({ events = {}, through = {}, channels = {}, handles = ["email:jane@acme.example", "phone:+33600000000", "linkedin:jane"], personal } = {}) {
	const reads = [];
	const all = ["whatsapp", "gmail", "calendar", "calls", "campaigns", "linkedin"];
	return { reads,
		covered: (mark, name) => !!mark && mark.channels.includes(name),
		newSince: (u, before) => (before ? u.events.filter(e => e.at > before.through) : u.events),
		read: async ref => {
			reads.push(ref);
			const units = Object.entries(events).map(([channel, ev]) => ({ person: KEY, channel, account: `${channel}:a`, events: ev }));
			const stand = new Map(units.map(u => [`${KEY}\n${u.account}`, { through: through[u.channel] ?? u.events.at(-1)?.at ?? "" }]));
			for (const [channel, t] of Object.entries(through)) if (t === null) stand.delete(`${KEY}\n${channel}:a`);
			return { found: { key: KEY }, person: KEY, handles, stand, units, personal,
				channels: Object.fromEntries(all.map(n => [n, channels[n] ?? { ms: 1, conversations: events[n] ? 1 : 0 }])) };
		} };
}
const check = (fake, opts = {}) => sendCheck(KEY, { draftCreatedAt: DRAFT, now: NOW, kit: fake, ...opts });

test("clean: every channel read, their last line read and older than the text, nothing of ours waiting", async () => {
	const fake = kit({ events: { gmail: [line("2026-12-01T09:00:00.000Z", true), line("2026-12-09T10:00:00.000Z", false)], whatsapp: [line("2026-11-20T09:00:00.000Z", false)] } });
	const out = await check(fake, { goAt: "2026-12-09T14:55:00.000Z" });
	assert.deepEqual(out.reasons, []);
	assert.equal(out.ok, true);
	assert.equal(out.at, NOW);
	assert.deepEqual(out.channels.gmail, { read: "yes", last: { at: "2026-12-09T10:00:00.000Z", by: "them" } });
	assert.deepEqual(Object.keys(out.channels), ["whatsapp", "gmail", "calendar", "calls", "campaigns", "linkedin"]);
	assert.deepEqual(fake.reads, [KEY]);
});

test("a reply that arrived after the draft, on another channel: refused", async () => {
	const out = await check(kit({ events: { gmail: [line("2026-12-09T10:00:00.000Z", false)], whatsapp: [line("2026-12-09T13:25:00.000Z", false)] } }));
	assert.equal(out.ok, false);
	assert.deepEqual(out.reasons, ["they wrote on whatsapp at 2026-12-09T13:25:00.000Z, after this text was written (2026-12-09T13:00:00.000Z): read it, then write the text again"]);
});

test("a line of theirs nobody answered and nobody read into the book: refused, even older than the draft", async () => {
	const out = await check(kit({ events: { whatsapp: [line("2026-12-09T11:25:00.000Z", false)] }, through: { whatsapp: "2026-12-01T00:00:00.000Z" } }));
	assert.deepEqual(out.reasons, ["their line of 2026-12-09T11:25:00.000Z on whatsapp is not answered and was never read into the book: run fresh.cjs for them, read it, then write the text again"]);
	// No checkpoint at all is nothing read.
	assert.equal((await check(kit({ events: { whatsapp: [line("2026-12-09T11:25:00.000Z", false)] }, through: { whatsapp: null } }))).ok, false);
	// With no time for the text, any line of theirs left unanswered refuses.
	const blind = await check(kit({ events: { gmail: [line("2026-12-09T10:00:00.000Z", false)] } }), { draftCreatedAt: undefined });
	assert.deepEqual(blind.reasons, ["their line of 2026-12-09T10:00:00.000Z on gmail is not answered, and nothing says this text was written after it"]);
});

test("a channel of theirs that could not be read: refused, failed or not readable alike; a channel they do not have refuses nothing", async () => {
	const failed = await check(kit({ channels: { whatsapp: { ms: 1, failed: "database is locked" } } }));
	assert.equal(failed.ok, false);
	assert.deepEqual(failed.reasons, ["whatsapp could not be read (failed, database is locked): nothing leaves while a channel of theirs is unread"]);
	assert.equal(failed.channels.whatsapp.read, "no: failed, database is locked");
	const noReader = { ms: 1, notRead: "no LinkedIn reader (linkedin.cjs) beside the kit" };
	assert.match((await check(kit({ channels: { linkedin: noReader } }))).reasons[0], /^linkedin could not be read \(no LinkedIn reader/);
	const without = await check(kit({ channels: { linkedin: noReader, campaigns: { ms: 1, notRead: "no Instantly key that may read emails yet" } }, handles: ["email:jane@acme.example"] }));
	assert.equal(without.ok, true, "no LinkedIn address and no campaign conversation in the book: neither is theirs");
	assert.equal(without.channels.linkedin.read, "no: no LinkedIn reader (linkedin.cjs) beside the kit");
	// What a member marked personal is left unread by his decision.
	const personal = await check(kit({ channels: { whatsapp: { ms: 1, notRead: "personal, not business (ada said so on 2026-12-01)" } }, personal: { channels: ["whatsapp"] } }));
	assert.equal(personal.ok, true);
	// The book that does not answer is every channel unread.
	const down = await sendCheck(KEY, { draftCreatedAt: DRAFT, now: NOW, kit: { read: async () => { throw new Error("fetch failed"); } } });
	assert.deepEqual(down.reasons, ["their channels could not be read: fetch failed"]);
	assert.equal((await sendCheck(KEY, { now: NOW, kit: { read: async () => ({ found: null }) } })).reasons[0], "the book holds nobody under l:jane: no channel was read");
});

test("a message of ours inside the wait of rules.json, on any channel, still unanswered: refused; answered or past the wait: not", async () => {
	const wait = RULES.answerWaitWorkingDays.value;
	const out = await check(kit({ events: { whatsapp: [line("2026-12-09T09:30:00.000Z", true)] } }));
	assert.equal(out.ok, false);
	assert.deepEqual(out.reasons, [`we already wrote to them on whatsapp at 2026-12-09T09:30:00.000Z and they have not answered: a message of ours waits ${wait} working days for its answer (until ${workingDays("2026-12-09", wait)})`]);
	// The number is the rule file's: a wait of zero days refuses nothing.
	assert.equal((await check(kit({ events: { whatsapp: [line("2026-12-09T09:30:00.000Z", true)] } }), { rules: { ...RULES, answerWaitWorkingDays: { value: 0 } } })).ok, true);
	// They answered it since (and the answer was read before the text was written): a conversation, not a second touch.
	assert.equal((await check(kit({ events: { whatsapp: [line("2026-12-09T09:30:00.000Z", true), line("2026-12-09T10:30:00.000Z", false)] } }))).ok, true);
	// Past the wait.
	assert.equal((await check(kit({ events: { gmail: [line("2026-11-20T09:30:00.000Z", true)] } }))).ok, true);
	// A call is no message.
	assert.equal((await check(kit({ events: { calls: [line("2026-12-09T09:30:00.000Z", true)] } }))).ok, true);
});

test("a go older than rules.json's goMaxAgeHours: refused; no go time known: not judged", async () => {
	const hours = RULES.goMaxAgeHours.value, old = new Date(Date.parse(NOW) - (hours * 3600000 + 60000)).toISOString();
	const out = await check(kit(), { goAt: old });
	assert.deepEqual(out.reasons, [`the founder's go of ${old} is older than ${hours} hours: ask him again`]);
	assert.equal((await check(kit(), { goAt: new Date(Date.parse(NOW) - (hours * 3600000 - 60000)).toISOString() })).ok, true);
	assert.equal((await check(kit())).ok, true);
	assert.match((await check(kit(), { goAt: "tomorrow morning" })).reasons[0], /^the time of the founder's go cannot be read/);
});

test("it only reads: the fake kit has no way to write, and a refusal carries every reason at once", async () => {
	const out = await check(kit({ events: { whatsapp: [line("2026-12-09T13:25:00.000Z", false)], gmail: [line("2026-12-09T09:00:00.000Z", true)] }, channels: { linkedin: { ms: 1, failed: "timeout" } } }), { goAt: "2026-12-01T00:00:00.000Z" });
	assert.equal(out.reasons.length, 3);
});
