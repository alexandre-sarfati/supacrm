#!/usr/bin/env node
// THE BRIEF'S SCORE: brief.cjs run dry on a gold set of people whose facts a person read in the raw channels, and
// what it got right. Writes nothing to the book; one model call a case (two when the gate sends an answer back).
//   node kit/brief-eval.cjs              the gold set of this instance: <state>/brief-gold.jsonl (customer data, never in git)
//   node kit/brief-eval.cjs <file>       another set; kit/brief-gold.example.jsonl is three invented cases
//   node kit/brief-eval.cjs --only <person>   one case of the set (several: comma-separated); --show prints each brief
// A case, one JSON line: `person`, `case` (what it is there for), `through` (the moment the facts were read: later
// messages and later lines of the book are left out, so the facts stay true), and `expect`:
//   language  "fr", "en" or null, and  address  "tu", "vous" or null: what lint.cjs reads in the brief's `register`
//   last      { "<channel>": "founder" or "them" }: who wrote last on each channel where the two write
//   open      [{ by, what, at: ["<minute of a message, UTC>", …] }]: each ask or promise left open; found when an open
//             line of the brief names one of those messages
//   ok        minutes of messages an open line may also name (a matter a reader could call open): not counted either way
// An invented case carries its own record instead of a person of the book: `found` (the book's answer) and `units`.
// Four counts: register right, last speaker right, open asks found, unsupported quotes (a quote of the brief that is
// not in the message it names, checked here again, apart from the brief's own gate). Also said: the open lines no
// fact of the set expects (`extra`), and the briefs the gate refused.
// Exit: 0 every count whole; 1 a miss; 2 usage.
const fs = require("node:fs");
const path = require("node:path");
const x = require("./conversations.cjs");
const crm = require("./mcp/book.cjs");
const { compose, READERS } = require("./brief.cjs");
const lint = require("./lint.cjs");

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--only") ?? path.join(crm.STATE(), "brief-gold.jsonl");

const flat = s => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const minute = at => String(at ?? "").slice(0, 16);

/** The record as it stood at `through`: the person's units with their text, and the book's answer without its later lines. */
async function record(c) {
	if (c.units) return { found: c.found, got: { found: c.found, units: c.units, channels: {} } };
	const got = await x.read(c.person);
	if (!got.found?.key) throw new Error("nobody in the book under that key");
	const before = e => !c.through || e.at <= c.through;
	const units = READERS.flatMap(ch => got.units.filter(u => u.channel === ch)).map(u => ({ ...u, events: u.events.filter(before) })).filter(u => u.events.length);
	await Promise.all(units.filter(u => u.fill).map(u => u.fill(u.events.slice(-80))));
	for (const u of units) u.events = u.events.filter(e => e.text !== undefined);
	const day = String(c.through ?? "9999").slice(0, 10);
	const earlier = lines => (lines ?? []).filter(l => String(crm.unfence(l)).slice(0, 10) <= day);
	return { found: { ...got.found, done: earlier(got.found.done), signals: earlier(got.found.signals) }, got: { ...got, units } };
}

async function score(c) {
	const { found, got } = await record(c);
	const { brief } = await compose(found, got, String(c.through ?? new Date().toISOString()).slice(0, 10));
	const want = c.expect;
	const read = lint.register({ register: brief.blocks.register }) ?? { language: null, address: null };
	const register = { right: read.language === want.language && read.address === want.address, got: `${read.language}/${read.address}`, want: `${want.language}/${want.address}` };
	const said = Object.fromEntries(brief.channels.map(ch => [ch.channel, ch.lastWord]));
	const last = Object.entries(want.last ?? {}).map(([ch, who]) => ({ channel: ch, right: said[ch] === who && new RegExp(`^${ch} .*last word ${who === "founder" ? "the founder's" : "theirs"}`, "m").test(brief.blocks.read), got: said[ch] ?? "not read", want: who }));
	const named = new Set(brief.open.map(o => minute(o.at)));
	const open = (want.open ?? []).map(o => ({ what: o.what, found: o.at.some(a => named.has(a)) }));
	const known = new Set([...(want.open ?? []).flatMap(o => o.at), ...(want.ok ?? [])]);
	const extra = brief.open.filter(o => !known.has(minute(o.at))).map(o => `${o.kind} by ${o.by}: ${o.what} (${o.channel ?? "?"} ${minute(o.at)})`);
	// Each quote again, against the message it names (or the book's answer), by this file's own reading.
	const texts = new Map(got.units.flatMap(u => u.events.map(e => [e.externalId, flat(e.text)])));
	const book = flat(JSON.stringify(found).replace(/⟦\/?data⟧/g, ""));
	const quotes = [...brief.evidence.map(e => ({ ...e, where: `evidence (${e.block})` })), ...brief.open.map(o => ({ ...o, where: "open" }))];
	const unsupported = quotes.filter(q => { const hay = q.externalId ? texts.get(q.externalId) : String(q.id).includes("book") ? book : null; return !flat(q.quote) || !hay?.includes(flat(q.quote)); }).map(q => `${q.where}: "${String(q.quote).slice(0, 80)}"`);
	return { person: c.person, case: c.case, shown: Object.entries(brief.blocks).map(([k, v]) => `${k.toUpperCase()}\n${v}`).join("\n\n"), register, last, open, extra, quotes: quotes.length, unsupported, gate: brief.gate.passed ? "passed" : brief.gate.failures };
}

async function main() {
	if (!fs.existsSync(file)) { console.error(`no gold set at ${file}: give a file, or kit/brief-gold.example.jsonl`); process.exit(2); }
	const cases = fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).filter(c => !only || only.split(",").includes(c.person));
	const out = new Array(cases.length);
	await x.mapLimited(cases, async (c, i) => { try { out[i] = await score(c); } catch (e) { out[i] = { person: c.person, case: c.case, failed: String(e.message).slice(0, 300) }; } }, 4);
	const ran = out.filter(r => !r.failed);
	const sum = (rows, ok) => `${rows.filter(ok).length} of ${rows.length}`;
	for (const r of out) {
		if (r.failed) { console.log(`FAILED ${r.person} (${r.case}): ${r.failed}`); continue; }
		const misses = [
			...(r.register.right ? [] : [`register ${r.register.got}, expected ${r.register.want}`]),
			...r.last.filter(l => !l.right).map(l => `last word on ${l.channel}: ${l.got}, expected ${l.want}`),
			...r.open.filter(o => !o.found).map(o => `open not found: ${o.what}`),
			...r.unsupported.map(u => `unsupported quote, ${u}`),
			...(r.gate === "passed" ? [] : r.gate.map(f => `gate: ${f}`)),
		];
		console.log(`${misses.length ? "MISS" : "ok  "} ${r.person} (${r.case})${misses.map(m => `\n     - ${m}`).join("")}${r.extra.map(e => `\n     + extra open line: ${e}`).join("")}${args.includes("--show") ? `\n\n${r.shown}\n` : ""}`);
	}
	const lasts = ran.flatMap(r => r.last), opens = ran.flatMap(r => r.open), unsupported = ran.reduce((n, r) => n + r.unsupported.length, 0);
	console.log(`\n${file}: ${ran.length} of ${cases.length} cases ran\nregister right: ${sum(ran, r => r.register.right)}\nlast speaker right: ${sum(lasts, l => l.right)} channels\nopen asks found: ${sum(opens, o => o.found)}\nunsupported quotes: ${unsupported} of ${ran.reduce((n, r) => n + r.quotes, 0)}\nextra open lines (no fact of the set expects them): ${ran.reduce((n, r) => n + r.extra.length, 0)}\ngate passed: ${sum(ran, r => r.gate === "passed")}`);
	const whole = ran.length === cases.length && ran.every(r => r.register.right && r.gate === "passed") && lasts.every(l => l.right) && opens.every(o => o.found) && !unsupported;
	process.exit(whole ? 0 : 1);
}

main().catch(e => { console.error(e.message); process.exit(1); });
