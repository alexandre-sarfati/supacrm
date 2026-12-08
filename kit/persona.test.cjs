// persona.cjs without the book or a model: the evidence and its tier, the rules, what may be written, the call.
const test = require("node:test");
const assert = require("node:assert/strict");
const { config, evidenceOf, textOf, rule, decide, callOf } = require("./persona.cjs");

const inst = {
	product: "Acme", sells: "a tool for small firms",
	cards: [
		{ id: "agency_owner", offer: "tool", stance: "decides", label: "founder of a small agency." },
		{ id: "solo", offer: "tool", stance: "decides", label: "works alone." },
		{ id: "service_buyer", offer: "service", stance: "decides", label: "buys the service." },
	],
	personaFill: {
		offers: ["tool"], model: "m", none: "not a card.", precedence: "agency first.", minConfidence: 0.8,
		owner: "\\b(founder|ceo|owner)\\b", employee: "\\b(sdr|head of sales|student)\\b", alone: "freelance",
		rules: [{ card: "solo", owner: false, alone: true, pattern: "\\bfreelance\\b" }, { card: "agency_owner", owner: true, pattern: "\\blead gen\\b" }],
		write: { profile: ["agency_owner", "solo", "none"], lines: ["solo"] },
	},
};
const cfg = config(inst);
const person = (records, extra = {}) => ({ key: "p1", records, facts: [], touches: [], briefs: [], ...extra });
const account = identity => ({ seq: 1, source: "product", data: { identity: { email: "ann@gmail.com", ...identity }, everPaid: false } });

test("only the cards of the offers named are labelled", () => {
	assert.deepEqual(cfg.cards.map(c => c.id), ["agency_owner", "solo"]);
});

test("the tier is the richest evidence held; a name and a personal address is nothing", () => {
	assert.equal(evidenceOf(person([account({ name: "Ann Lee" })])).tier, "nothing");
	assert.equal(evidenceOf(person([account({ company: "Acme" })])).tier, "company");
	assert.equal(evidenceOf(person([account({ email: "ann@acme.fr" })])).ev.domain, "acme.fr");
	assert.equal(evidenceOf(person([account({})], { touches: [{ channel: "whatsapp", note: "she runs a shop", at: "2026-12-01" }] })).tier, "lines");
	assert.equal(evidenceOf(person([account({ role: "Founder" })])).tier, "profile");
});

test("a persona the book holds, from a fact or from the lead's own card, is the book's; a fact wins over the record", () => {
	assert.equal(evidenceOf(person([{ seq: 1, source: "signal", data: { persona: "solo", facts: { headline: "x" } } }])).persona, "solo");
	const p = evidenceOf(person([account({})], { facts: [{ seq: 2, field: "persona", value: "none", source: "persona-fill 2026-12-07, rule 1" }] }));
	assert.deepEqual([p.persona, p.ours], ["none", true]);
});

test("card ids in the evidence are masked", () => {
	assert.match(textOf({ who: "an agency owner, agency_owner by the map", notes: [] }, cfg.cards), /\[label\] by the map/);
});

test("rules: an employee title is none, a card's words need an owner's title when the rule says so", () => {
	assert.equal(rule({ role: "Head of Sales" }, cfg).persona, "none");
	assert.equal(rule({ role: "Freelance designer" }, cfg).persona, "solo");
	assert.equal(rule({ role: "Founder", headline: "freelance platform" }, cfg), null);
	assert.equal(rule({ role: "Head of Sales" }, cfg).stance, "uses");
	assert.equal(rule({ headline: "Lead gen for SaaS" }, cfg), null);
	assert.equal(rule({ role: "Founder", headline: "Lead gen for SaaS" }, cfg).persona, "agency_owner");
});

test("written only in a measured cell, at the confidence floor or by a rule; unknown never", () => {
	const e = tier => ({ tier, ev: { role: tier === "profile" ? "Designer" : null } });
	assert.equal(decide(e("profile"), "t", { persona: "solo", confidence: 0.9, stance: "decides" }, cfg).write, true);
	assert.equal(decide(e("profile"), "t", { persona: "solo", confidence: 0.6 }, cfg).write, false);
	assert.equal(decide(e("company"), "t", { persona: "solo", confidence: 0.99 }, cfg).write, false);
	assert.equal(decide(e("lines"), "t", { persona: "agency_owner", confidence: 0.99 }, cfg).write, false);
	assert.equal(decide(e("profile"), "t", { persona: "unknown", confidence: 0.99 }, cfg).write, false);
	assert.equal(decide({ tier: "nothing", ev: {} }, "", null, cfg).write, false);
	assert.equal(decide(e("profile"), "t", { persona: "solo", confidence: 0.9, stance: "uses" }, cfg).stance, "decides");
	assert.equal(decide({ tier: "profile", ev: { role: "SDR" } }, "t", null, cfg).stance, "uses");
});

test("the call: persona with its source and confidence; stance only once the instance says the book takes it", () => {
	const d = { persona: "solo", how: "model", confidence: 0.9, stance: "decides" };
	assert.deepEqual(callOf("p1", d, "2026-12-07", cfg), { person: "p1", facts: { persona: "solo", source: "persona-fill 2026-12-07, model 0.9" } });
	assert.equal(callOf("p1", d, "2026-12-07", { ...cfg, stance: true }).facts.stance, "decides");
});
