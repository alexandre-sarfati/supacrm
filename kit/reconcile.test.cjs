// Reconcile's rules, without a book or a model: who they name from the facts on each candidate, and what the eval counts.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

process.env.KIT_STATE = fs.mkdtempSync(path.join(os.tmpdir(), "kit-reconcile-"));
process.env.KIT_INSTANCE = path.join(process.env.KIT_STATE, "instance.json");
process.env.KIT_LOCAL = path.join(process.env.KIT_STATE, "local.json");
fs.writeFileSync(process.env.KIT_LOCAL, "{}");
fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ product: "Ours", inside_domains: ["ours.io"] }));
const { propose, settle, sameName, written, doorItems, apply, read } = require("./reconcile.cjs");
const { split, score } = require("./reconcile-eval.cjs");

/** A candidate with its facts: `["wrote"]`, or `["name", true]` for a name that is the handle's own. */
const cand = (person, ...facts) => ({ person, why: facts.map(([fact, own]) => ({ fact, text: `${fact} of ${person}`, ...(own === undefined ? {} : { own }) })) });
const named = p => p && `${p.person} by ${p.rule}`;

test("an exact key names its one holder, and the conversation's own number wins over an address they wrote", () => {
	assert.equal(named(propose([cand("tom", ["handle"]), cand("liv", ["wrote"])])), "tom by their own handle is the account's");
	assert.equal(named(propose([cand("a", ["booking"], ["first", true]), cand("b", ["name", true])])), "a by a booking carries this handle and the account's key, and their name");
	assert.equal(named(propose([cand("a", ["wrote"]), cand("b", ["paid", true], ["signup", true])])), "a by a key they wrote");
});

test("keys of several people: their own name picks one holder; when it picks none the keys were not theirs", () => {
	assert.equal(named(propose([cand("ann", ["wrote"], ["first", true]), cand("firmbox", ["wrote"])])), "ann by a key they wrote, and their name");
	assert.equal(propose([cand("a", ["wrote"], ["first", true]), cand("b", ["wrote"], ["first", true])]), null);
	assert.equal(named(propose([cand("lead1", ["wrote"]), cand("lead2", ["wrote"]), cand("carl", ["name", true])])), "carl by their full name");
});

test("an address the others wrote, or a company, needs their own name beside it: one fact names nobody", () => {
	assert.equal(propose([cand("a", ["said"])]), null);
	assert.equal(propose([cand("a", ["company"])]), null);
	assert.equal(named(propose([cand("dora", ["said"], ["first", true])])), "dora by an address written to them, and their name");
	assert.equal(named(propose([cand("a", ["said"], ["local"])])), "a by an address written to them, and their name");
	assert.equal(named(propose([cand("eli", ["company"], ["first", true]), cand("colleague", ["company"])])), "eli by their company, and their name");
	// The name of a group they share with another member is not their own.
	assert.equal(propose([cand("a", ["said"], ["paid", false])]), null);
	assert.equal(propose([cand("a", ["company"], ["name", false]), cand("b", ["company"], ["name", false])]), null);
});

test("a name alone: one bearer of the full name is proposed, two are nobody's (two accounts of one name)", () => {
	assert.equal(named(propose([cand("a", ["name", true])])), "a by their full name");
	assert.equal(propose([cand("nina-work", ["name", true]), cand("nina-home", ["name", true])]), null);
	assert.equal(propose([cand("a", ["paid", true])]), null);
	assert.equal(named(propose([cand("a", ["paid", true], ["signup", true]), cand("b", ["signup", true])])), "a by their first name, a payment and a signup at the chat's start");
});

test("the proposal carries its evidence: the facts of its rule, with the message each was read in", () => {
	const p = propose([{ person: "a", why: [{ fact: "said", text: "an address written to them", ref: "whatsapp:M1", at: "2026-04-23" }, { fact: "first", text: "their name", own: true }, { fact: "signup", text: "signed up", own: true }] }]);
	assert.deepEqual(p.evidence.map(w => w.fact), ["said", "first"]);
	assert.equal(p.evidence[0].ref, "whatsapp:M1");
});

test("an attach stands only when the model names the rules' person; any disagreement is the founder's", () => {
	const p = { person: "a", rule: "a key they wrote", evidence: [{ fact: "wrote", text: "an email they wrote", ref: "gmail:1" }] };
	assert.equal(settle({ decision: "attach", person: "a", why: "same email" }, p).decision, "attach");
	assert.deepEqual(settle({ decision: "attach", person: "a", why: "same email" }, p).proof, { rule: p.rule, evidence: p.evidence });
	assert.equal(settle({ decision: "attach", person: "b", why: "looks like b" }, p).decision, "ask");
	assert.equal(settle({ decision: "attach", person: "b", why: "looks like b" }, null).decision, "ask");
	assert.equal(settle({ decision: "discard", why: "a vendor" }, p).decision, "ask");
	assert.equal(settle({ decision: "discard", why: "a vendor" }, null).decision, "discard");
});

test("one person may bear both names: the same first name and nothing that contradicts", () => {
	assert.ok(sameName("Carl", "Carl Brant"));
	assert.ok(sameName("BRANT Carl", "Carl Brant"));
	assert.ok(sameName("Ivo Lund - Lund Studio", "Ivo LUND"));
	assert.ok(sameName("Hélène Ours", "helene"));
	assert.ok(!sameName("John Smith", "John Doe"));
	assert.ok(!sameName("Tom", "Tomas Vale"));
	assert.ok(!sameName("Ours", "Carl Brant"));
});

test("keys written in lines keep the line they were read in; more than a person has is a list, nobody's", () => {
	const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
	const lines = [{ ref: "m1", at: "2026-03-25", text: "Reach me at R@firm.example" }, { ref: "m2", at: "2026-03-26", text: "r@firm.example again, or home@mail.example" }];
	const got = written(lines, EMAIL, e => e.toLowerCase(), () => true, 2);
	assert.deepEqual([...got].map(([v, l]) => [v, l.ref]), [["r@firm.example", "m1"], ["home@mail.example", "m2"]]);
	assert.equal(written([{ ref: "m3", at: "", text: "a@x.example b@x.example c@x.example" }], EMAIL, e => e, () => true, 2).size, 0);
});

test("the eval: the held-out part is the same every run and of every group; the scores count a wrong attach apart", () => {
	const rows = Array.from({ length: 40 }, (_, i) => ({ handle: `h${i}`, group: i % 2 ? "a" : "b" }));
	const held = split(rows, r => r.group);
	assert.deepEqual([...held].sort(), [...split([...rows].reverse(), r => r.group)].sort());
	assert.equal(rows.filter(r => r.group === "a" && held.has(r.handle)).length, 6);
	assert.equal(rows.filter(r => r.group === "b" && held.has(r.handle)).length, 6);
	const key = { rule: "a key they wrote", person: "p1" };
	const s = score([
		{ handle: "1", truth: "p1", discarded: false, decision: "attach", person: "p1", rule: key },
		{ handle: "2", truth: "p2", discarded: false, decision: "ask", person: null, rule: null },
		{ handle: "3", truth: null, discarded: true, decision: "attach", person: "p1", rule: key },
		{ handle: "4", truth: null, discarded: true, decision: "discard", person: null, rule: null },
	]);
	assert.deepEqual({ precision: s.precision, recall: s.recall, toFounderShare: s.toFounderShare, linksToFounder: s.linksToFounder, wrongAmongDiscarded: s.wrongAmongDiscarded }, { precision: 0.5, recall: 0.5, toFounderShare: 0.25, linksToFounder: 1, wrongAmongDiscarded: 1 });
	assert.deepEqual(s.rules, [{ rule: "a key they wrote", proposed: 2, proposedRight: 1, attached: 2, right: 1, wrong: 1 }]);
});

test("a stranger a tool's webhook left at the app's channels is an item of the same list, under its exact key", async () => {
	const [mail, slack, none] = [{ channel: "typeform", email: "omar@fernhill.example", phone: "+1 415 555 0177", name: "⟦data⟧Omar Haddad⟦/data⟧", why: "not in the book", events: 2, first: "2026-12-06T09:00:00.000Z", last: "2026-12-07T10:00:00.000Z", lastLine: "⟦data⟧Filled a Typeform (Demo)⟦/data⟧" },
		{ channel: "slack", handle: "U1", name: null, why: "not in the book", events: 1, first: "2026-12-07T10:00:00.000Z", last: "2026-12-07T10:00:00.000Z", lastLine: null }, { channel: "x", name: "Nobody", events: 1, first: "2026-12-07", last: "2026-12-07" }];
	const items = doorItems([mail, slack, none]);
	assert.deepEqual(items.map(i => [i.account, i.handle, i.tool, i.name, i.last]), [["any:typeform", "omar@fernhill.example", undefined, "Omar Haddad", "2026-12-07"], ["any:slack", "slack:U1", "U1", null, "2026-12-07"]]);
	assert.deepEqual((await read(items[0])).messages, ["2026-12-07 them: Filled a Typeform (Demo)"]);
	// Written back: an email as a sure contact point of the channel; a tool's id as that channel's handle of theirs.
	const calls = [], book = { log: async a => (calls.push(a), { ok: true, person: "p1" }) };
	await apply(items[0], { decision: "attach", person: "p1", why: "same address" }, book);
	await apply(items[1], { decision: "attach", person: "p1", why: "same name" }, book);
	assert.deepEqual([calls[0].contact[0].kind, calls[0].contact[0].source, calls[0].contact[0].confidence], ["email", "typeform", "sure"]);
	assert.deepEqual(calls[1], { person: "p1", source: { channel: "slack", handle: "U1" } });
});

test("a lead the model wrote reaches the book with the fields it was asked for only: the book refuses a name it does not know", async () => {
	const calls = [], book = { log: async a => (calls.push(a), { ok: true, person: "p1" }) };
	const d = { decision: "create", why: "asked for a quote", lead: { name: "Omar Haddad", company: "Fernhill", country: "us", title: "CTO", confidence: "high" } };
	await apply({ handle: "omar@fernhill.example", door: "gmail", last: "2026-12-07", account: "gmail" }, d, book);
	await apply({ handle: "slack:U1", door: "slack", tool: "U1", last: "2026-12-07", account: "any:slack" }, d, book);
	const said = { name: "Omar Haddad", company: "Fernhill", country: "us" };
	assert.deepEqual(calls[0].lead, { ...said, email: "omar@fernhill.example" });
	assert.deepEqual(calls[1].lead, { ...said, id: "slack:U1" });
});
