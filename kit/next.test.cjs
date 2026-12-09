// The next action's paths that touch the world, with the world stubbed: the owner's answer to a question, his go on
// a card (the gmail server's create_draft then send_draft, never a real send), a text that left from his phone.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

delete process.env.KIT_RUN_MODE;
process.env.KIT_STATE = fs.mkdtempSync(path.join(os.tmpdir(), "kit-next-"));
process.env.KIT_INSTANCE = path.join(process.env.KIT_STATE, "instance.json");
fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ founder: "Ada Founder", timezone: "UTC", signatures: { product: { when: "to a customer of the product", text: "Ada" }, service: { when: "when the founder sells a service himself, a proposal", text: "Ada" } } }));
const next = require("./next.cjs");
const state = f => path.join(process.env.KIT_STATE, f);
const today = new Date().toISOString().slice(0, 10);

// The model, stubbed: no yes/no fact holds; the agent answers MESSAGE unless the owner already decided.
const asked = [];
require("./conversations.cjs").claude = async (prompt, system) => {
	asked.push(prompt);
	if (system.startsWith("You read one person's record")) return { result: JSON.stringify({}) };
	if (system.startsWith("You rewrite")) return { result: JSON.stringify({ message: "Hi Jane, shall we look at it together on 12 March?" }) };
	const fixed = /not yours to change: (\w+)\./.exec(prompt)?.[1];
	const decision = fixed ?? "MESSAGE";
	return { result: JSON.stringify({ decision, channel: decision === "MESSAGE" ? "email" : "none", due: "2026-03-11", what: "Email: ask Jane which day suits her.", message: decision === "MESSAGE" ? "Subject: A day\n\nHi Jane, shall we look at it together on 12 March?" : "", quote: "", why: "stub" }) };
};
const jane = () => ({ key: "l:jane", identity: { name: "Jane Doe", email: "jane@acme.com" }, register: "language: English\naddress: first name", play: "none", money: {}, signals: [],
	done: ["2026-01-05 email sent: one mail, never answered."], today: "2026-03-10" });
const question = answer => ({ questions: [{ id: "l:jane:2026-03-10", key: "l:jane", who: "Jane Doe", asked: "2026-03-10T08:00:00Z", question: "?", evidence: [], answer,
	options: [{ id: "A", from: "agent", decision: "MESSAGE", channel: "email", due: "2026-03-11", what: "write", why: "" }, { id: "B", from: "rules", decision: "OWNER", channel: "none", due: "none", what: "R12", why: "" }] }] });

test("a question is asked once, and nothing is decided while it waits", async () => {
	fs.writeFileSync(state("questions.json"), JSON.stringify(question(null)));
	asked.length = 0;
	const card = await next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => null });
	assert.equal(card.decision, "QUESTION");
	assert.match(card.asked, /already asked 2026-03-10/);
	assert.equal(asked.length, 0);
});

test("the owner's answer is the decision: A, B, or his own word", async () => {
	const logs = [], book = { logOrKeep: async args => { logs.push(args); return { logged: true }; } };
	for (const [answer, decision] of [["A", "MESSAGE"], ["b", "OWNER"], ["let be", "LET_BE"], ["close", "CLOSE"]]) {
		fs.writeFileSync(state("questions.json"), JSON.stringify(question(answer)));
		const card = await next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => null, book });
		assert.equal(card.decision, decision, answer);
		assert.match(card.decidedBy, /the owner's answer/);
		assert.equal(JSON.parse(fs.readFileSync(state("cards.json"), "utf8"))["l:jane"].decision, decision);
	}
	// His close and his "leave them" are his lines in the book, written once; a message or a wait writes nothing there.
	assert.deepEqual(logs.map(l => [l.person, l.done.outcome, l.by, /^(Left as it is|Parked: no answer), the owner's decision of 2026-03-10/.test(l.done.note)]), [["l:jane", "let_be", "human", true], ["l:jane", "declined", "human", true]]);
	await next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => null, book });
	assert.equal(logs.length, 2);
	const a = await (fs.writeFileSync(state("questions.json"), JSON.stringify(question("A"))), next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => null }));
	assert.equal(a.draft, "Subject: A day\n\nHi Jane, shall we look at it together on 12 March?");
	fs.writeFileSync(state("questions.json"), JSON.stringify(question("maybe")));
	await assert.rejects(next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => null }), /neither A, B nor one of/);
});

test("an answer no longer stands once something happened with the person", async () => {
	fs.writeFileSync(state("questions.json"), JSON.stringify(question("B")));
	const moved = { ...jane(), done: ["2026-03-12 email replied: \"Thursday works\"", ...jane().done], today: "2026-03-13" };
	const card = await next.prepare(moved, { today: "2026-03-13", system: "kit", dry: true, words: async () => null });
	assert.equal(card.decidedBy, undefined);
});

test("words that already wait are kept word for word, never written again", async () => {
	fs.writeFileSync(state("questions.json"), JSON.stringify(question("A")));
	const old = "Hi Jane, I read your post. How long does it take you today ?";
	const card = await next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => ({ text: old, at: "2026-03-04" }) });
	assert.equal(card.draft, old);
	assert.equal(card.rewritten, undefined);
	assert.match(next.line({ ...card, n: 1 }), /text ready, the words of 2026-03-04/);
	fs.writeFileSync(state("questions.json"), JSON.stringify(question(null)));
	const waits = await next.prepare(jane(), { today: "2026-03-10", system: "kit", words: async () => ({ text: old, at: "2026-03-04" }) });
	assert.equal(waits.decision, "QUESTION");
	assert.ok(next.list("ada", "2026-03-10", [{ ...waits, n: 1 }], 1).includes(old));
});

const cards = () => ({
	"l:jane": { n: 1, key: "l:jane", who: "Jane Doe", owner: "ada", day: today, decision: "MESSAGE", channel: "email", to: "jane@acme.com", why: "she asked", draft: "Subject: A day\n\nHi Jane, shall we look at it together on 12 March?" },
	"l:li": { n: 2, key: "l:li", who: "Li Wei", owner: "ada", day: today, decision: "MESSAGE", channel: "linkedin", draft: "Hi Li, how do you find clients today?" },
	"l:cal": { n: 3, key: "l:cal", who: "Cal Lee", owner: "ada", day: today, decision: "CALL", channel: "call", draft: "Hello Cal" },
	"l:held": { n: 4, key: "l:held", who: "Hel Dee", owner: "ada", day: today, decision: "MESSAGE", channel: "email", draft: null, held: "the checker still doubts" },
	"l:ben": { n: 1, key: "l:ben", who: "Not Hers", owner: "ben", day: today, decision: "MESSAGE", channel: "email", to: "x@y.io", draft: "Subject: x\n\ny" },
});

test("a go on an email card is create_draft then send_draft (which asks his click); a LinkedIn text is handed over, a call never", async () => {
	fs.writeFileSync(state("cards.json"), JSON.stringify(cards()));
	const calls = [];
	const mail = async (tool, args) => { calls.push([tool, args]); return { search_threads: { threads: [] }, create_draft: { draftId: "d1" }, send_draft: { sent: "yes", messageId: "m1", at: "2026-03-10T09:00:00Z", crm: { logged: "yes" } } }[tool]; };
	const out = await next.send("do all except the call", { owner: "ada", mail });
	assert.deepEqual(calls.map(c => c[0]), ["search_threads", "create_draft", "send_draft"]);
	assert.deepEqual({ to: calls[1][1].to, subject: calls[1][1].subject, body: calls[1][1].body, signature: calls[1][1].signature, person: calls[1][1].person },
		{ to: "jane@acme.com", subject: "A day", body: "Hi Jane, shall we look at it together on 12 March?", signature: "product", person: "l:jane" });
	assert.equal(calls[2][1].id, "d1");
	assert.ok(!("go" in calls[2][1]), "his words choose the cards; the click, asked by the gmail server, sends");
	assert.equal(calls[2][1].next.channel, "email");
	assert.ok(Date.now() - Date.parse(calls[2][1].goAt) < 60000, "the go's time rides to the server's send check");
	assert.deepEqual(out.covered.map(c => [c.n, c.channel, /^yes/.test(c.sent)]), [[1, "email", true], [2, "linkedin", false]]);
	assert.equal(out.covered[1].text, "Hi Li, how do you find clients today?");
	const kept = JSON.parse(fs.readFileSync(state("cards.json"), "utf8"));
	assert.equal(kept["l:jane"].sent.messageId, "m1");
	assert.equal(kept["l:li"].sent, undefined);
	// One go, one text: the same words again send nothing twice.
	calls.length = 0;
	assert.deepEqual((await next.send("do all", { owner: "ada", mail })).covered.map(c => c.n), [2]);
	assert.equal(calls.length, 0);
});

test("a send the server refuses leaves the card unsent and says why", async () => {
	fs.writeFileSync(state("cards.json"), JSON.stringify(cards()));
	const mail = async tool => { if (tool === "create_draft") throw new Error("a draft already waits for this recipient (draftId d0)"); return { threads: [{ id: "t1" }] }; };
	const out = await next.send("yes 1", { owner: "ada", mail });
	assert.match(out.covered[0].sent, /^no: a draft already waits/);
	assert.equal(JSON.parse(fs.readFileSync(state("cards.json"), "utf8"))["l:jane"].sent, undefined);
});

test("a LinkedIn text is logged only when he says it left, once", async () => {
	fs.writeFileSync(state("cards.json"), JSON.stringify(cards()));
	const logs = [];
	const book = { firstClause: t => t, logOrKeep: async args => { logs.push(args); return { logged: true }; } };
	assert.match(await next.left("l:li", { book }), /^logged: Li Wei, linkedin sent/);
	assert.deepEqual([logs[0].person, logs[0].done.channel, logs[0].done.outcome, logs[0].next.channel], ["l:li", "linkedin", "sent", "linkedin"]);
	await assert.rejects(next.left("l:li", { book }), /already logged/);
	await assert.rejects(next.left("l:jane", { book }), /no LinkedIn or WhatsApp text waits/);
});

test("an unattended run never sends and never says a message left", async () => {
	process.env.KIT_RUN_MODE = "live";
	try {
		await assert.rejects(next.send("do all", { owner: "ada", mail: async () => assert.fail("reached the mailbox") }), /an unattended run never sends/);
		await assert.rejects(next.left("l:li"), /not an unattended run/);
	} finally { delete process.env.KIT_RUN_MODE; }
});

test("the list is one plain line a card", () => {
	const text = next.list("ada", today, Object.values(cards()).filter(c => c.owner === "ada"), 6);
	assert.match(text, /^## ada, .*: 4 of 6 due\n\n1\. Jane Doe: message on email \[text ready\]/);
	assert.match(text, /3\. Cal Lee: call, yours to dial \[first sentence ready\]/);
	assert.doesNotMatch(text, /[{}]/);
});

test("a model's answer is its first complete JSON object, whatever follows", () => {
	const { jsonOf } = require("./conversations.cjs");
	assert.deepEqual(jsonOf('```json\n{"a":"}{","b":{"c":1}}\n``` and then {oops'), { a: "}{", b: { c: 1 } });
	assert.throws(() => jsonOf("no object"), /answered no JSON/);
});

test("anything newer than the kept words drops them: a line with no note, a signal", () => {
	const p = { done: ["2026-12-07 email replied [line 2981]", "2026-12-04 email sent: Two slots offered."], signals: [] };
	assert.equal(next.movedSince(p, "2026-12-04T10:07:22Z"), true);
	assert.equal(next.movedSince({ done: p.done.slice(1), signals: ["2026-12-07T08:26Z cold_email_replied (instantly)"] }, "2026-12-04T10:07:22Z"), true);
	assert.equal(next.movedSince({ done: p.done.slice(1), signals: ["2026-12-04T00:20Z cold_interested (instantly)"] }, "2026-12-04T10:07:22Z"), false);
});

test("a meeting booked for today or later is held, and nothing is sent before it", () => {
	const p = { ...jane(), next: { channel: "call", due: "2026-03-10" }, done: ["2026-03-06 meeting booked: Tuesday 10 March, 15:00.", "2026-03-05 email sent: Two slots."] };
	const t = next.table(next.facts(p, "2026-03-10"));
	assert.deepEqual([t.rule, t.decision, t.due], ["R3b", "CALL", "2026-03-10"]);
	const held = { ...p, done: ["2026-03-10 meeting talked: held.", ...p.done] };
	assert.notEqual(next.table(next.facts(held, "2026-03-10")).rule, "R3b");
});

test("the checker's false alarms: a percentage that is no price, a today that is no day", () => {
	const L = require("./lint.cjs"), reg = l => ({ register: `language: ${l}\naddress: tu` }), ids = (t, l = "English") => L.lint(t, reg(l), { send: "2026-12-07", written: "2026-12-04" }).map(f => f.id);
	assert.deepEqual(ids("J'ai lu ton post sur la campagne 100% IA.", "French"), []);
	assert.deepEqual(ids("How do you find the clinics today?"), []);
	assert.deepEqual(ids("Comment tu trouves tes clients aujourd'hui ?", "French"), []);
	assert.deepEqual(ids("Can we talk today at five?"), ["relative_date"]);
	assert.deepEqual(ids("I can give you 30% off."), ["price_not_offered"]);
	assert.deepEqual(ids("Il y a -30% dessus.", "French"), ["price_not_offered"]);
});

test("the holdout: 1 in 5 drawn by person and month, never somebody paying, in support, booked, owed an answer or in a deal", async () => {
	const day = "2026-12-07", quiet = { ...jane(), today: day };
	assert.equal(next.exempt(quiet, day), null);
	assert.equal(next.exempt({ ...quiet, money: { paying: true } }, day), "paying customer");
	assert.equal(next.exempt({ ...quiet, support: { request: { waitingOn: "them" } } }, day), "open support request");
	assert.equal(next.exempt({ ...quiet, next: { channel: "meeting", due: "2026-12-09" }, done: ["2026-12-03 meeting booked: 9 Dec.", ...quiet.done] }, day), "meeting booked");
	assert.equal(next.exempt({ ...quiet, done: ["2026-12-05 email replied: yes please.", ...quiet.done] }, day), "they wrote to us and wait for our answer");
	assert.equal(next.exempt({ ...quiet, done: ["2026-12-05 email sent: here it is.", "2026-12-04 email replied: send it.", ...quiet.done] }, day), null, "answered since");
	assert.equal(next.exempt({ ...quiet, done: ["2026-12-01 email proposed: Proposal BR-1: EUR 900 for the first month. Setup."] }, day), "a deal with an amount");
	const keys = Array.from({ length: 2000 }, (_, i) => `l:${i}`), withheld = keys.filter(k => next.armOf(k, day) === "withheld");
	assert.ok(withheld.length > 340 && withheld.length < 460, `about 1 in 5: ${withheld.length}`);
	assert.deepEqual(keys.map(k => next.armOf(k, "2026-12-31")), keys.map(k => next.armOf(k, day)), "the same arm all month");
	assert.notDeepEqual(keys.map(k => next.armOf(k, "2027-01-04")), keys.map(k => next.armOf(k, day)), "drawn again the next month");

	const drawn = withheld[0], card = keys.find(k => next.armOf(k, day) === "card");
	const people = { [drawn]: { ...quiet, key: drawn }, [card]: { ...quiet, key: card }, "l:pay": { ...quiet, key: "l:pay", money: { paying: true } } };
	const h = await next.holdout([drawn, card, "l:pay"].map(key => ({ key, who: key })), day, async key => people[key]);
	assert.deepEqual(h.arms, [{ person: drawn, arm: "withheld" }, { person: card, arm: "card" }], "the exempt are not in the measure");
	assert.deepEqual(h.prepare.map(s => s.t.key), [card, "l:pay"]);
	assert.match(next.holdoutText(h), /withheld, no card prepared \(you may still act on your own\): Jane Doe\n  drawn to the card: Jane Doe\n  never drawn: Jane Doe \(paying customer\)/);

	// A withheld person's card of the day stays with its text, marked withheld; a go never covers it.
	const t = new Date().toISOString().slice(0, 10);
	fs.writeFileSync(state("cards.json"), JSON.stringify({ [drawn]: { n: 1, key: drawn, who: "D", owner: "ada", day: t, decision: "MESSAGE", channel: "email", draft: "Hi", to: "d@x.example" },
		[card]: { n: 2, key: card, who: "C", owner: "ada", day: t, decision: "MESSAGE", channel: "email", draft: "Hi", to: "c@x.example" } }));
	next.withhold("ada", t, [{ t: { key: drawn, who: "D" } }, { t: { key: "l:new", who: "N" } }]);
	const kept = JSON.parse(fs.readFileSync(state("cards.json"), "utf8"));
	assert.deepEqual([kept[drawn].draft, kept[drawn].withheld], ["Hi", t], "a card already there keeps its text, marked withheld");
	assert.equal(kept["l:new"].decision, "WITHHELD");
	assert.deepEqual(next.go("all", Object.values(kept)).map(c => c.key), [card], "a go never covers somebody withheld");
});

test("the holdout is kept on this Mac: the first draw of a month stands, a dry run writes nothing", async () => {
	const day = "2026-12-07", keys = Array.from({ length: 200 }, (_, i) => `l:a${i}`), [card, other] = keys.filter(k => next.armOf(k, day) === "card");
	const old = { person: card, month: "2026-12", arm: "withheld", owner: "ada", day: "2026-12-04", drawn_at: "2026-12-04T08:00:00Z" };
	fs.writeFileSync(state("arms.json"), JSON.stringify([old]));
	assert.deepEqual(next.drawn(), [old]);
	const ask = async key => ({ ...jane(), key }), due = ks => ks.map(key => ({ key, who: key }));
	const dry = await next.holdout(due([card, other]), day, ask, { owner: "ada", dry: true });
	assert.deepEqual(dry.arms, [{ person: card, arm: "withheld" }, { person: other, arm: "card" }], "the kept draw stands over a new one");
	assert.deepEqual(next.drawn(), [old], "a dry run writes nothing");
	await next.holdout(due([card, other]), day, ask, { owner: "ada" });
	await next.holdout(due([card, other]), "2026-12-21", ask, { owner: "ada" });
	const kept = JSON.parse(fs.readFileSync(state("arms.json"), "utf8"));
	assert.deepEqual(kept.map(a => [a.person, a.month, a.arm, a.owner, a.day]), [[card, "2026-12", "withheld", "ada", "2026-12-04"], [other, "2026-12", "card", "ada", day]], "drawn once a month");
	await next.holdout(due([other]), "2027-01-05", ask, { owner: "ada" });
	assert.deepEqual(JSON.parse(fs.readFileSync(state("arms.json"), "utf8")).at(-1).month, "2027-01", "drawn again the next month");
	fs.rmSync(state("arms.json"), { force: true });
});

test("--results: card against withheld, answered within 14 days of the draw, booked within 21, too early under 30", async () => {
	const arm = (person, a, day) => ({ person, arm: a, day, drawn_at: `${day}T08:00:00Z` });
	const arms = [arm("l:1", "card", "2026-12-07"), arm("l:2", "card", "2026-12-08"), arm("l:3", "withheld", "2026-12-14")];
	const touches = [{ person: "l:1", outcome: "replied", at: "2026-12-10T09:00:00Z" }, { person: "l:1", outcome: "booked", at: "2026-12-25T09:00:00Z" },
		{ person: "l:2", outcome: "replied", at: "2026-12-25T09:00:00Z" }, { person: "l:3", outcome: "booked", at: "2026-12-13T09:00:00Z" }];
	const r = next.results(arms, touches, "2026-12-20");
	assert.equal(r.since, "2026-12-07");
	assert.deepEqual(r.total, { card: { due: 2, replied: 1, booked: 1 }, withheld: { due: 1, replied: 0, booked: 0 } }, "17 days is too late to count as answered; a line before the draw never counts");
	assert.deepEqual(r.weeks.map(w => [w.week, w.card.due, w.withheld.due, w.counting]), [["2026-12-14", 0, 1, true], ["2026-12-07", 2, 0, true]]);
	const text = next.resultsText(r);
	assert.match(text, /Total\. card: 2 drawn, 1 \(too early\) answered within 14 days, 1 \(too early\) booked within 21\. withheld: 1 drawn, 0 \(too early\)/);
	const many = Array.from({ length: 30 }, (_, i) => arm(`l:m${i}`, "card", "2026-12-07"));
	assert.match(next.resultsText(next.results(many, many.slice(0, 15).map(a => ({ person: a.person, outcome: "talked", at: "2026-12-08T09:00:00Z" })), "2026-12-20")), /card: 30 drawn, 15 \(50%\) answered/);
	// The book's lines, read only: sales answers of the people drawn, and the weeks before as the base line.
	const sqls = [], crm = { book: async (tool, { sql }) => { sqls.push(sql); return sql.includes("GROUP BY") ? { rows: [{ week: "⟦data⟧2026-11-30⟦/data⟧", replies: "⟦data⟧3⟦/data⟧", meetings: "⟦data⟧1⟦/data⟧" }], truncated: false } : { rows: [{ person: "⟦data⟧l:1⟦/data⟧", outcome: "replied", at: "2026-12-10T09:00:00Z" }], truncated: false }; } };
	const got = await next.touchesOf(arms, r.since, { crm });
	assert.deepEqual(got.touches, [{ person: "l:1", outcome: "replied", at: "2026-12-10T09:00:00Z" }]);
	assert.deepEqual([got.baseline.length, got.baseline.at(-1)], [8, { week: "2026-11-30", replies: 3, meetings: 1 }]);
	assert.match(sqls[0], /play NOT IN \('support','merge'\)/);
	await assert.rejects(next.touchesOf(arms, r.since, { crm: { book: async () => ({ rows: [], truncated: true }) } }), /not read whole/);
});


test("a cold lead with a hot market-map signal of 14 days at most is written to now (R12c)", () => {
	const day = "2026-12-07", cold = { key: "l:x", kind: "contact", standing: {}, done: [], today: day };
	const post = d => `${d}T10:00:00Z public_post (signal): ⟦data⟧Their post: on outbound⟦/data⟧`;
	assert.equal(next.table(next.facts({ ...cold, signals: [post("2026-12-05")] }, day)).rule, "R12c");
	assert.equal(next.table(next.facts({ ...cold, sourceFacts: [{ source: "map", facts: { market: "m", heat: "⟦data⟧hot⟦/data⟧", commentAt: "2026-11-30T09:00:00Z" } }] }, day)).rule, "R12c");
	assert.notEqual(next.table(next.facts({ ...cold, signals: [post("2026-11-20")] }, day)).rule, "R12c", "older than 14 days");
	assert.notEqual(next.table(next.facts({ ...cold, kind: "has an account", signals: [post("2026-12-05")] }, day)).rule, "R12c", "not a cold lead");
});

test("a followed member's person: the table says wait, never a message; no model reads anything, no card, no question", async () => {
	const day = "2026-12-07";
	// Everything that would call for a message or a call: an open request, a booked meeting, a reply owed.
	const shake = { ...jane(), key: "l:shake", identity: { name: "Shake Dewan", email: "s@x.io" }, today: day, followed: "Ben's side, followed: read only.",
		support: { request: { waitingOn: "us", channel: "email" } }, next: { channel: "call", due: day, owner: "ben", what: "Follow: meeting 18:00 Europe/Paris on 7 Dec, with Ben. Watch the mails in copy for a recap or a new booking." },
		done: ["2026-12-07 meeting booked: Monday 7 Dec, 18:00 Paris", "2026-12-07 email replied: \"Please pick a time\""] };
	const r = next.table(next.facts(shake, day));
	assert.deepEqual([r.rule, r.decision, r.due, r.channel], ["R1f", "WAIT", day, "none"]);
	asked.length = 0;
	const before = ["cards.json", "questions.json"].map(f => { try { return fs.readFileSync(state(f), "utf8"); } catch { return null; } });
	const d = await next.decide(shake, { today: day });
	assert.deepEqual([d.agent, d.rules.decision], [null, "WAIT"]);
	const card = await next.prepare(shake, { today: day, owner: "ben", words: async () => null });
	assert.equal(card.decision, "WAIT");
	assert.match(next.line({ ...card, n: 1 }), /^1\. Shake Dewan: wait until 2026-12-07\. Followed, read only: nothing is prepared\. Follow: meeting 18:00/);
	assert.equal(asked.length, 0, "no model call");
	assert.deepEqual(["cards.json", "questions.json"].map(f => { try { return fs.readFileSync(state(f), "utf8"); } catch { return null; } }), before, "nothing written");
	// The member's flag of the instance file says the same from the next action's owner alone.
	const file = process.env.KIT_INSTANCE, names = require("./names.cjs");
	fs.writeFileSync(file, JSON.stringify({ timezone: "UTC", members: { ada: { founder: "Ada Founder" }, ben: { founder: "Benjamin Second", alsoSigns: ["Ben"], follow: true, campaignMailboxes: "^ben" } } }));
	process.env.KIT_MEMBER = "ada";
	try {
		assert.deepEqual(names.followed(), { ben: "Ben" });
		assert.equal(next.table(next.facts({ ...shake, followed: undefined }, day)).rule, "R1f");
		assert.notEqual(next.table(next.facts({ ...shake, followed: undefined, next: { ...shake.next, owner: "ada" } }, day)).rule, "R1f", "taken over: the next action is Ada's, the person is hers");
		// What the collector reads on his side is written under his name: his campaign mailbox, a meeting he hosts.
		assert.deepEqual([names.ownerOf({ mailbox: "Ben.B@oursHQ.com" }), names.ownerOf({ host: "Ben" }), names.ownerOf({ host: "benjamin" }), names.ownerOf({ mailbox: "ada@ours.com" }), names.ownerOf({ host: "Ada" }), names.ownerOf({})], ["ben", "ben", "ben", undefined, undefined, undefined]);
	} finally { delete process.env.KIT_MEMBER; fs.writeFileSync(file, JSON.stringify({ founder: "Ada Founder", timezone: "UTC", signatures: { product: { when: "to a customer of the product", text: "Ada" }, service: { when: "when the founder sells a service himself, a proposal", text: "Ada" } } })); }
});

// ---------------------------------------------------------------------------------------------- one place: today.md

test("the day's order: calls and deals, then the replies owed, then the cold ones", () => {
	assert.deepEqual([[{ decision: "CALL" }, null], [{ decision: "MESSAGE" }, "meeting booked"], [{ decision: "MESSAGE" }, "a deal with an amount"], [{ decision: "MESSAGE" }, "owed an answer"], [{ decision: "MESSAGE" }, null], [{ decision: "MESSAGE" }, "our own address (a test)"]]
		.map(([c, why]) => next.groupOf(c, why)), [0, 0, 0, 1, 2, 2]);
	const cards = next.order([{ key: "c", n: 1, group: 2 }, { key: "r", n: 2, group: 1 }, { key: "d", n: 3, group: 0 }, { key: "r2", n: 4, group: 1 }], today, true);
	assert.deepEqual(cards.map(c => [c.key, c.n]), [["d", 1], ["r", 2], ["r2", 3], ["c", 4]]);
	fs.writeFileSync(state("cards.json"), JSON.stringify({ old: { key: "old", owner: "ada", day: today, n: 2, group: 1 }, a: { key: "a", owner: "ada", day: today, n: 1 }, b: { key: "b", owner: "ada", day: today, n: 2 } }));
	next.order([{ key: "a", owner: "ada", n: 1, group: 2 }, { key: "b", owner: "ada", n: 2, group: 0 }], today, false);
	const kept = JSON.parse(fs.readFileSync(state("cards.json"), "utf8"));
	assert.deepEqual([kept.b.n, kept.a.n, kept.old.n], [1, 2, 3], "a card of the day no longer listed comes after, with its own number");
});

test("a card's why is one line, and a text he approved shows no checker doubt", () => {
	const base = { n: 1, key: "l:jane", who: "Jane Doe", owner: "ada", day: today, decision: "MESSAGE", channel: "linkedin", draft: "Hi Jane", kept: "Hi Jane", keptFrom: "2026-03-01", linkedin: "https://www.linkedin.com/in/jane",
		why: "She asked for the price on 3 March and nobody answered. The second sentence is long and never shown on the card, whatever it says about her account.", doubts: [{ id: "price_not_in_offers" }] };
	assert.match(next.line({ ...base, approved: "2026-03-09" }), /approved by you\]/);
	assert.doesNotMatch(next.line({ ...base, approved: "2026-03-09" }), /doubts/);
});

test("the session's question is a question card, asked once; nothing is asked about a followed member's person", async () => {
	fs.writeFileSync(state("questions.json"), JSON.stringify({ questions: [] }));
	const crm = { askPerson: async key => ({ ...jane(), key, next: { owner: "ada" } }) };
	const raw = JSON.stringify({ person: "l:jane", question: "Answer her partnership proposal, or close?", a: { decision: "MESSAGE", channel: "email", due: today, what: "Answer that we take no partner this quarter." }, b: { decision: "CLOSE", what: "Close: not a buyer." }, evidence: ["2026-03-09 she proposed a partnership"] });
	assert.match(await next.askOwner(raw, { crm, dry: true }), /^Dry, not written/);
	assert.equal(JSON.parse(fs.readFileSync(state("questions.json"), "utf8")).questions.length, 0);
	assert.match(await next.askOwner(raw, { crm }), /^Asked, in today\.md at the next list, for ada: Jane Doe: Answer her partnership proposal, or close\? A\) /);
	assert.match(await next.askOwner(raw, { crm }), /^Already asked/);
	const [q] = JSON.parse(fs.readFileSync(state("questions.json"), "utf8")).questions;
	assert.deepEqual([q.from, q.owner, q.options.map(o => [o.id, o.from, o.decision])], ["session", "ada", [["A", "session", "MESSAGE"], ["B", "session", "CLOSE"]]]);
	await assert.rejects(next.askOwner(JSON.stringify({ person: "l:jane", question: "?", a: { decision: "OWNER", what: "x" }, b: { decision: "CLOSE", what: "y" } }), { crm }), /--ask/);
	fs.writeFileSync(state("questions.json"), JSON.stringify({ questions: [] }));
});

test("a fact he should know is a read-only line of the day: no text and nothing to press", async () => {
	fs.rmSync(state("info.json"), { force: true });
	const crm = { askPerson: async key => ({ ...jane(), key, next: { owner: "ada" } }) };
	assert.match(await next.inform(JSON.stringify({ person: "l:jane", line: "The call of 9 March was held: she waits for the price." }), { crm }), /^In today\.md at the next list, for ada: Jane Doe: The call/);
	await next.inform(JSON.stringify({ person: "l:jane", line: "The call of 9 March was held: she waits for the price list." }), { crm });
	const mine = JSON.parse(fs.readFileSync(state("info.json"), "utf8")).ada;
	assert.deepEqual(mine.map(i => [i.key, i.who, i.from]), [["l:jane", "Jane Doe", "session"]], "the same person told twice is one line, the newest");
	assert.match(next.list("ada", today, [], 0, mine), /For information \(read only, nothing to press\):\n- Jane Doe: The call of 9 March was held: she waits for the price list\./);
	await assert.rejects(next.inform("{}", { crm }), /--info/);
});

test("our own address is a test: never drawn, and its card is outside the day's cap", () => {
	fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ ...JSON.parse(fs.readFileSync(process.env.KIT_INSTANCE, "utf8")), inside_domains: ["ada.test"] }));
	assert.equal(next.exempt({ key: "l:self", identity: { name: "Test Selfsend", email: "ada@ada.test" }, done: [], signals: [], money: {} }, today), "our own address (a test)");
});

test("the reconcile's open question is in the founder's today.md alone, and his A attaches the handle there and in its files", async () => {
	const x = require("./conversations.cjs"), file = f => path.join(x.STATE, f), R = require("./reconcile.cjs");
	fs.mkdirSync(x.STATE, { recursive: true });
	fs.writeFileSync(file("reconcile.json"), JSON.stringify({ "+15550100": { decision: "ask", name: "Kim Test", account: "whatsapp:+1", last: today, why: "two of that name", rule: "u:kim", proof: { rule: "a key they wrote", evidence: [{ fact: "wrote", text: "an email they wrote, kim@test.example", ref: "whatsapp:M1" }] }, candidates: [{ person: "u:kim", name: "Kim Test", email: "kim@test.example", matchedBy: [] }] } }));
	const open = R.openQuestions();
	assert.deepEqual(open.map(q => [q.handle, q.options.map(o => o.label)]), [["+15550100", ["same person: Kim Test", "not them: drop the handle"]]]);
	assert.match(next.list("ada", today, [], 0, [], open), /Who is this \(answer with the handle: A or B\):\n\n\+15550100: Who is \+15550100 \(Kim Test\), whatsapp\?.*\n    A: same person: Kim Test\n    B: not them: drop the handle/);
	assert.doesNotMatch(next.list("bob", today, [], 0), /Who is this/);
	const logs = [], book = { log: async args => { logs.push(args); return { ok: true, person: args.person }; } };
	assert.match((await R.answered({ person: "reconcile:+15550100", said: "A" }, { book })).outcome, /same person, attached to u:kim/);
	assert.deepEqual(logs[0].contact.map(c => [c.value, c.externalId, c.confidence]), [["+15550100", "whatsapp:M1", "sure"]]);
	assert.equal(JSON.parse(fs.readFileSync(file("confirmed.json"), "utf8"))["+15550100"], "u:kim");
	assert.equal(JSON.parse(fs.readFileSync(file("reconcile.json"), "utf8"))["+15550100"].decision, "attach");
	assert.deepEqual(R.openQuestions(), []);
});

test("a broken setup the run reports heads today.md and the run's report until the founder closes it", () => {
	const { execFileSync } = require("node:child_process");
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kit-issue-")), md = path.join(dir, "today.md");
	const run = (args, mode) => execFileSync(process.execPath, [path.join(__dirname, "next.cjs"), ...args], { env: { ...process.env, KIT_STATE: dir, KIT_RUN_MODE: mode ?? "" }, encoding: "utf8", stdio: "pipe" });
	fs.writeFileSync(md, `## ada, ${today}: 1 of 1 due\n\n1. Jane Doe: message on email [text ready]. Ask which day suits her.\n`);
	const issue = JSON.stringify({ what: "The gmail token expired: no mail was read.", tool: "mcp__gmail_search_threads", error: "invalid_grant" });
	assert.match(run(["--issue", issue], "dry"), /^Issue [0-9a-f]{8} reported \(dry/);
	assert.doesNotMatch(fs.readFileSync(md, "utf8"), /Setup broken/, "a dry run leaves today.md as it is");
	assert.match(run(["--issue", issue], "live"), /at the top of today\.md/);
	const top = fs.readFileSync(md, "utf8");
	assert.match(top, /^## Setup broken: 1 open issue, .*\n\n- [0-9a-f]{8}, .* UTC, 2 times since .*: The gmail token expired: no mail was read\. \[mcp__gmail_search_threads\] Error: invalid_grant\n\n## ada, /, "the same issue twice is one line, counted, above the cards");
	assert.match(top, /1\. Jane Doe: message on email/);
	const runs = (...a) => execFileSync("python3", [path.join(__dirname, "runs.py"), ...a], { encoding: "utf8" });
	const log = path.join(dir, "run");
	assert.match(runs("report", dir, log, "live", "0", "none", "5", dir, "Monday").trim().split("\n").pop(), /^Broken: setup issue open, at the top of today\.md: The gmail token expired: no mail was read\. \[mcp__gmail_search_threads\]\.$/);
	assert.match(runs("digest", dir), /\nSetup issues: 1 open \([0-9a-f]{8} The gmail token expired/);
	const [id] = /[0-9a-f]{8}/.exec(top);
	assert.throws(() => run(["--issue", JSON.stringify({ close: id })], "live"), /closed by the founder once fixed, never by a run/);
	assert.throws(() => run(["--issue", "{}"], "live"), /--issue/);
	assert.match(run(["--issue", JSON.stringify({ close: id })]), /^Closed: /);
	assert.equal(fs.readFileSync(md, "utf8"), `## ada, ${today}: 1 of 1 due\n\n1. Jane Doe: message on email [text ready]. Ask which day suits her.\n`);
	assert.match(runs("digest", dir), /\nSetup issues: none open\./);
});
