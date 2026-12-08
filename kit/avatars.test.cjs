// avatars.cjs without the book or BeReach: who is asked for, in which order and where, and what a read's row means.
const test = require("node:test");
const assert = require("node:assert/strict");
const { slugOf, plan, verdictOf, wordsOf, callOf } = require("./avatars.cjs");

const today = "2026-12-08";
const person = (key, slugs, extra = {}) => ({ key, slugs, last: null, signal: null, ...extra });

test("a profile's name is read from an address or a bare name, in the book's lower case", () => {
	assert.equal(slugOf("https://www.linkedin.com/in/Ana-Example/?x=1"), "ana-example");
	assert.equal(slugOf("jo%C3%ABl-example"), "joël-example");
	assert.equal(slugOf(""), null);
});

test("a photo BeReach already keeps of a contact is taken free, by the public name or the member id", () => {
	const contacts = [{ id: "ACoAAB1", vanity: "ana-example", avatar: "https://assets.example/a.jpg" }, { id: "ACoAAB2", vanity: "bo-example", avatar: null }];
	const p = plan([person("p1", ["acoaab1"]), person("p2", ["ana-example"]), person("p3", ["bo-example"])], contacts, {}, { today });
	assert.deepEqual(p.free, [{ key: "p1", url: "https://assets.example/a.jpg" }, { key: "p2", url: "https://assets.example/a.jpg" }]);
	assert.deepEqual(p.paid, [{ key: "p3", profile: "https://www.linkedin.com/in/bo-example" }], "a contact without a photo kept is asked like anybody");
});

test("who is worked is asked first, the paid read stops at its cap, and the rest is counted", () => {
	const people = [
		person("quiet", ["quiet-example"]),
		person("signal", ["signal-example"], { signal: "2026-12-07T10:00:00.000Z" }),
		person("planned", ["planned-example"], { last: "2026-12-10T09:00:00.000Z" }),
		person("talked", ["talked-example"], { last: "2026-12-01T09:00:00.000Z" }),
	];
	const p = plan(people, [], {}, { today, max: 3 });
	assert.deepEqual(p.paid.map(x => x.key), ["planned", "talked", "signal"]);
	assert.equal(p.left, 1);
});

test("a member id is asked only in LinkedIn's own spelling; a profile not read is left for a week", () => {
	const people = [person("lower", ["acoaab9"]), person("seen", ["acoaab7"]), person("unread", ["cy-example"]), person("old", ["di-example"])];
	const p = plan(people, [], { acoaab7: { id: "ACoAAB7", vanity: null } }, { today, unread: { unread: "2026-12-05", old: "2026-11-20" } });
	assert.deepEqual(p.paid, [{ key: "old", profile: "https://www.linkedin.com/in/di-example" }, { key: "seen", profile: "https://www.linkedin.com/in/ACoAAB7" }]);
	assert.deepEqual([p.noName, p.later], [1, 1]);
});

test("a row of the profile read: a photo, none for good, or ask again; a refusal for credits stops the run", () => {
	assert.deepEqual(verdictOf({ outcome: "found", profile: { imageUrl: "https://media.example/x.jpg" } }), { url: "https://media.example/x.jpg" });
	assert.deepEqual(verdictOf({ outcome: "found", profile: { imageUrl: null } }), { none: "no photo" });
	assert.deepEqual(verdictOf({ outcome: "not_found" }), { none: "no such profile" });
	assert.deepEqual(verdictOf({ outcome: "unreadable", reason: "timed_out" }), { again: "timed_out", stop: false });
	assert.equal(verdictOf({ outcome: "unreadable", reason: "credits" }).stop, true);
	assert.equal(verdictOf(undefined).stop, false);
	assert.deepEqual(callOf("p1", "none", "bereach profile 2026-12-08: no photo"), { person: "p1", facts: { avatar: "none", source: "bereach profile 2026-12-08: no photo" } });
});

test("the same read says who they are: the headline, the current company and the country, only where the book holds none", () => {
	const profile = { headline: " Founder,\n Example Studio ", company: null, countryCode: "fr", positions: [{ companyName: "Old Ltd", isCurrent: false }, { companyName: "Example Studio", isCurrent: true }] };
	assert.deepEqual(wordsOf(profile, {}), { role: "Founder, Example Studio", company: "Example Studio", country: "FR" });
	assert.deepEqual(wordsOf(profile, { role: true, country: true }), { company: "Example Studio" }, "what the book says already is never written over");
	assert.deepEqual(wordsOf({ headline: "", countryCode: "france" }, {}), {});
	assert.deepEqual(wordsOf(undefined), {});
	const p = plan([person("p1", ["ana-example"], { has: { company: true } })], [{ id: "ACoAAB1", vanity: "ana-example", avatar: "https://assets.example/a.jpg", headline: "Owner" }], {}, { today });
	assert.deepEqual(p.free, [{ key: "p1", url: "https://assets.example/a.jpg", role: "Owner" }], "a contact's headline comes with its photo");
	assert.deepEqual(callOf("p1", "data:x", "bereach profile 2026-12-08", { role: "Owner" }), { person: "p1", facts: { avatar: "data:x", role: "Owner", source: "bereach profile 2026-12-08" } });
});
