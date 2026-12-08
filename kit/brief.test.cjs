// The parts of the brief that code decides: the register's five lines, numbers written as words in the gate, a
// quote put back under the message that holds it, and whose a conversation is. No model, no network.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { register } = require("./register.cjs");
const { gate, figuresOf, ground, norm } = require("./brief.cjs");
const lint = require("./lint.cjs");
const { attach } = require("./conversations.cjs");

const ev = (n, at, out, text) => ({ externalId: `whatsapp:${n}`, at, out, text });
const unit = events => [{ channel: "whatsapp", events }];

describe("whose a conversation is", () => {
	it("gives a dropped handle to the person the book holds it for, and still drops it when nobody holds it", () => {
		const chat = phone => ({ account: "whatsapp:+33600000000", channel: "whatsapp", handles: [{ kind: "phone", value: phone }], name: null, events: [ev(phone, "2026-12-01T09:00:00.000Z", false, "Salut Alex")] });
		const dropped = { "+41770000001": "a friend, not a buyer", "+41770000002": "a robot" };
		const got = attach([chat("+41770000001"), chat("+41770000002")], new Map([["phone:+41770000001", ["p_friend"]]]), {}, () => false, dropped);
		assert.deepEqual([...got.units.values()].map(u => [u.person, u.events.length]), [["p_friend", 1]]);
		assert.equal(got.discarded, 1);
		assert.deepEqual(got.toConfirm, []);
	});
});

describe("register", () => {
	it("starts each line with what a writer applies, as lint.cjs reads it, and dates each fact by its own message", () => {
		const text = register(unit([
			ev(1, "2026-03-02T09:00:00.000Z", true, "Salut Nora, tu me dis si tu bloques ?"),
			ev(2, "2026-03-05T09:00:00.000Z", false, "Merci, je te dis ce soir"),
			ev(3, "2026-03-09T09:00:00.000Z", true, "Top, à demain"),
		]));
		assert.deepEqual(lint.register({ register: text }), { language: "fr", address: "tu" });
		assert.match(text, /^address: tu\. Founder to them: tu in 1 \(last whatsapp 2026-03-02\)/m);
		assert.match(text, /^greeting: the founder opens with "Salut Nora" \(1 of 2\)/m);
		assert.match(text, /^we wrote: "Top, à demain" \(whatsapp 2026-03-09\)$/m);
	});
	it("does not count a vous said to a group, and takes theirs when the founder used neither", () => {
		const group = register(unit([ev(1, "2026-03-02T09:00:00.000Z", true, "[group Nora et Example] Je vous envoie ça, les amis"), ev(2, "2026-03-03T09:00:00.000Z", true, "tu as vu le message pour la facture ?")]));
		assert.equal(lint.register({ register: group }).address, "tu");
		const theirs = register(unit([ev(1, "2026-03-02T09:00:00.000Z", false, "Bonjour, pouvez-vous me rappeler ? Je vous remercie pour le retour")]));
		assert.match(theirs, /^address: vous, as they write/m);
	});
	it("says English, and never talked", () => {
		assert.deepEqual(lint.register({ register: register(unit([ev(1, "2026-03-02T09:00:00.000Z", false, "Hi, thanks for the call, it is what we need for the team")])) }), { language: "en", address: null });
		assert.match(register([]), /^language: unknown: never talked/);
	});
});

describe("the gate's numbers", () => {
	it("reads a number written as words, and leaves 'one' and 'a second' alone", () => {
		assert.deepEqual(figuresOf("quiet for two months, twenty-five leads, the third reminder, one of them, a second opinion [m1]").map(f => f.number), ["2", "25", "3"]);
	});
	it("refuses a spelled number the cited message does not hold, and takes one it holds as digits or words", () => {
		const byId = new Map([["m1", { ...ev(1, "2026-03-11T08:15:00.000Z", false, "On se reparle dans 3 mois, j'ai quinze contacts à traiter"), channel: "whatsapp" }]]);
		const run = why_now => gate({ why_now, evidence: [], open: [] }, byId, norm([...byId.values()].map(m => m.text).join(" ")), "{}");
		assert.equal(run("He wants to talk again in three months and has fifteen contacts left [m1]").passed, true);
		assert.match(run("He has been quiet for two months [m1]").failures[0], /number two in why_now/);
	});
	it("grounds French words", () => {
		assert.ok(ground("quatre-vingt contacts et une quinzaine de réponses").numbers.has("80"));
	});
});
