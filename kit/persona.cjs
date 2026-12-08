#!/usr/bin/env node
// THE PERSONA OF EVERYBODY, ONCE A DAY: each person the book holds with no persona gets a card of the instance file,
// `none`, or stays unknown with a reason. Read from the book only: role, company, its site, the business address, the
// country, their own public words, the brief's `who`, the lines, a campaign's name, whether they paid. Never from a name.
//   node kit/persona.cjs           read and write; a second run writes 0
//   node kit/persona.cjs --dry     read and judge; nothing written to the book
//   node kit/persona.cjs --judge <file.jsonl>   the measurement: each line {id, tier, ev}; prints one verdict a line
// run.sh calls it in the day's first run, after map.cjs. Rules first (the instance's `personaFill.rules`), then ONE
// model call for 6 people (KIT_PERSONA_MODEL, else `personaFill.model`), cached by the evidence in the state folder:
// a person whose evidence did not move costs nothing the next day.
// What is written: `facts.persona` with `source` "persona-fill <day>, <rule|model> <confidence>", only for a tier and
// a label the instance lists under `personaFill.write` (the cells measured at precision 0.9 or more on a held-out
// answer key) and, for a model's label, at `minConfidence` or more. `stance` too once `personaFill.stance` is true.
// `unknown` is never written: the field stays empty (the book's unknown) and the reason is in persona-last.json.
// A persona already in the book (a fact, or the card a lead was logged with) is never touched. It never plans, closes
// or changes a next action. It contacts nobody.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const crm = require("./mcp/book.cjs");
const names = crm.names;

const DRY = process.argv.includes("--dry") || process.env.KIT_RUN_MODE === "dry";
const PAGE = 300;
const BATCH = 6;
const WORKERS = 6;
const LOG_GAP_MS = 1200; // about 50 writes a minute: the book allows 120 a key
const NOTES = 8;
const VERSION = "persona-fill v1";
const CACHE = () => path.join(crm.STATE(), "persona.json");
const LAST = () => path.join(crm.STATE(), "persona-last.json");
const FREEMAIL = new Set("gmail.com googlemail.com hotmail.com hotmail.fr outlook.com outlook.fr live.com live.fr yahoo.com yahoo.fr icloud.com me.com orange.fr free.fr sfr.fr wanadoo.fr laposte.net protonmail.com proton.me gmx.de gmx.fr gmx.net aol.com msn.com yandex.ru mail.ru web.de t-online.de libero.it bluewin.ch".split(" "));
const cut = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** The instance's settings, with the cards it labels with (`cards` of `offer` in `personaFill.offers`). */
function config(inst = names.instance()) {
	const c = inst.personaFill;
	if (!c) return null;
	const cards = (inst.cards ?? []).filter(k => (c.offers ?? ["tool"]).includes(k.offer));
	if (!cards.length) throw new Error("the instance's `cards` hold no card of the offers `personaFill.offers` names");
	return { ...c, cards, product: inst.product, sells: inst.sells };
}

/** One person's evidence from the book's rows, and its tier: profile (a role or a headline), lines, company, nothing. */
function evidenceOf(p) {
	const id = {}, said = {};
	let paid = false;
	for (const r of [...p.records].sort((a, b) => a.seq - b.seq)) {
		const d = r.data ?? {}, i = d.identity ?? d;
		for (const k of ["email", "linkedinUrl", "role", "company", "companySite", "country", "persona"]) if (i[k] && !id[k]) id[k] = i[k];
		if (d.everPaid) paid = true;
		const f = d.facts ?? {};
		for (const k of ["headline", "theirWords", "campaign", "interest"]) if (f[k] && !said[k]) said[k] = f[k];
	}
	const last = {}, from = {};
	for (const f of [...p.facts].sort((a, b) => a.seq - b.seq)) { last[f.field] = f.value; from[f.field] = f.source ?? ""; }
	for (const k of ["role", "company", "companySite", "country"]) if (last[k]) id[k] = last[k];
	const domain = /@(.+)$/.exec(id.email ?? "")?.[1]?.toLowerCase();
	const brief = [...p.briefs].sort((a, b) => a.seq - b.seq).at(-1);
	const ev = {
		role: id.role ?? null, headline: said.headline ?? null, company: id.company ?? null, companySite: id.companySite ?? null,
		domain: domain && !FREEMAIL.has(domain) ? domain : null, country: id.country ?? null, theirWords: said.theirWords ?? null,
		who: brief?.blocks?.find(b => b.id === "who")?.text ?? null,
		notes: [...p.touches].filter(t => t.note && t.channel !== "book" && !t.removed).sort((a, b) => String(a.at).localeCompare(String(b.at))).map(t => t.note).slice(-NOTES),
		campaign: said.campaign ? `${said.campaign} (${said.interest ?? "replied"})` : null, paid,
	};
	return { ev, tier: tierOf(ev), persona: "persona" in last ? last.persona : id.persona ?? null, ours: String(from.persona ?? "").startsWith("persona-fill"), stance: last.stance ?? null };
}

function tierOf(ev) {
	if (ev.role || ev.headline) return "profile";
	if (ev.who || ev.notes.length || ev.theirWords) return "lines";
	if (ev.company || ev.companySite || ev.domain) return "company";
	return "nothing";
}

/** The evidence as the model reads it. Card ids are masked: a brief that names one must not hand the answer over. */
function textOf(ev, cards) {
	const mask = new RegExp(`\\b(${cards.flatMap(c => [c.id, c.id.replace(/_/g, " ")]).join("|")})\\b`, "gi");
	const l = [];
	if (ev.role) l.push(`Role: ${cut(ev.role, 300)}`);
	if (ev.headline && ev.headline !== ev.role) l.push(`Headline: ${cut(ev.headline, 300)}`);
	if (ev.company) l.push(`Company: ${cut(ev.company, 120)}`);
	if (ev.companySite) l.push(`Company site: ${cut(ev.companySite, 120)}`);
	if (ev.domain) l.push(`Email domain: ${ev.domain}`);
	if (ev.country) l.push(`Country: ${ev.country}`);
	if (ev.theirWords) l.push(`Their words in public: ${cut(ev.theirWords, 400)}`);
	if (ev.who) l.push(`Who (brief): ${cut(ev.who, 600)}`);
	for (const n of ev.notes ?? []) l.push(`Line: ${cut(n, 300)}`);
	if (ev.campaign) l.push(`Cold campaign: ${ev.campaign}`);
	if (ev.paid) l.push("Paid the product at least once");
	return l.join("\n").replace(mask, "[label]");
}

/** The rules, before any model: a salaried or junior role is `none`; a card's words in the role or headline is that card. */
function rule(ev, cfg) {
	const head = [ev.role, ev.headline].filter(Boolean).join(" | ");
	if (!head) return null;
	const rx = s => new RegExp(s, "i");
	const owner = rx(cfg.owner).test(head);
	const employee = rx(cfg.employee).test(ev.role || head);
	if (employee && !owner && !rx(cfg.alone).test(head)) return { persona: "none", stance: "uses", why: "rule: a salaried sales or junior role, not an owner" };
	for (const r of cfg.rules) {
		const m = rx(r.pattern).exec(head);
		// a card of somebody alone: no owner's title (a founder of a product says otherwise) and no employee's title
		const fits = r.alone ? !owner && !employee : owner || !r.owner;
		if (m && fits) return { persona: r.card, why: `rule: "${m[0]}"${r.owner ? " and an owner's title" : r.alone ? ", no owner's or employee's title" : ""}` };
	}
	return null;
}

function system(cfg) {
	return [
		`You label people for ${cfg.product}, ${cfg.sells}. For each person, read ONLY the evidence given and answer two things.`,
		"",
		"1. persona, one of:",
		...cfg.cards.map(c => `- ${c.id}: ${c.label}`),
		`- none: ${cfg.none}`,
		"- unknown: the evidence is too thin to tell (a company name alone that does not say what it sells or who the person is there, a name only). Never guess from a person's name, nor from a company name that does not say what it does.",
		"",
		`Precedence: ${cfg.precedence}`,
		"",
		"2. stance toward buying such a tool for his own firm: decides (the owner, founder, partner or a solo who signs himself), uses (an employee who would use it but not pay), champion (an employee shown pushing to buy it), unknown.",
		"",
		'Give a confidence from 0 to 1 that the persona is right, and the evidence words it rests on (a short quote). Answer JSON only: {"people":[{"i":<index>,"persona":"...","confidence":0.0,"stance":"...","evidence":"..."}]}',
	].join("\n");
}

const keyOf = (model, sys, text) => crypto.createHash("sha256").update(`${VERSION}\n${model}\n${sys}\n${text}`).digest("hex");

/** The model's verdicts on texts, BATCH a call, WORKERS at once; cached by (version, model, prompt, evidence). */
async function judge(texts, cfg, cache) {
	const x = require("./conversations.cjs");
	const model = process.env.KIT_PERSONA_MODEL || cfg.model;
	const sys = system(cfg);
	const todo = [...new Set(texts)].filter(t => !cache[keyOf(model, sys, t)]);
	const groups = Array.from({ length: Math.ceil(todo.length / BATCH) }, (_, i) => todo.slice(i * BATCH, i * BATCH + BATCH));
	let next = 0, failed = 0;
	const worker = async () => {
		while (next < groups.length) {
			const g = groups[next++];
			for (let attempt = 1; ; attempt++) {
				try {
					const { result } = await x.claude(g.map((t, i) => `Person ${i}:\n${t}`).join("\n\n"), sys, model);
					const got = JSON.parse(/\{[\s\S]*\}/.exec(result)[0]).people ?? [];
					for (const v of got) if (g[v.i] !== undefined) cache[keyOf(model, sys, g[v.i])] = { persona: v.persona, confidence: Number(v.confidence) || 0, stance: v.stance ?? "unknown", evidence: cut(v.evidence, 200) };
					break;
				} catch (e) {
					if (attempt >= 3) { failed += g.length; break; }
					await new Promise(r => setTimeout(r, 4000 * attempt));
				}
			}
		}
	};
	await Promise.all(Array.from({ length: WORKERS }, worker));
	return { verdictOf: t => cache[keyOf(model, sys, t)] ?? null, model, failed };
}

/** One person's label: the rule's, else the model's; `write` says whether the instance's measured cells let it be written. */
function decide(e, text, verdict, cfg) {
	if (e.tier === "nothing") return { persona: "unknown", how: "none", confidence: 0, why: "nothing to judge from: a name and a personal address only", write: false };
	const r = e.tier === "profile" ? rule(e.ev, cfg) : null;
	const d = r ? { persona: r.persona, how: "rule", confidence: 1, why: r.why, ruleStance: r.stance } : verdict ? { persona: verdict.persona, how: "model", confidence: verdict.confidence, why: verdict.evidence } : { persona: "unknown", how: "model", confidence: 0, why: "the model gave no verdict" };
	const cell = (cfg.write?.[e.tier] ?? []).includes(d.persona);
	const sure = d.how === "rule" || d.confidence >= (cfg.minConfidence ?? 1);
	d.write = d.persona !== "unknown" && cell && sure;
	if (!d.write && d.persona !== "unknown") d.why = `${!cell ? `not measured at 0.9 for ${d.persona} on ${e.tier} evidence` : `confidence ${d.confidence} under ${cfg.minConfidence}`}; read: ${d.persona} (${d.why})`;
	const stanceOk = ["decides", "uses", "champion"].includes(verdict?.stance);
	d.stance = d.write ? (cfg.cards.find(c => c.id === d.persona)?.stance ?? d.ruleStance ?? (stanceOk ? verdict.stance : null)) : null;
	delete d.ruleStance;
	return d;
}

/** The `log` call that writes a person's label. */
function callOf(person, d, day, cfg) {
	const facts = { persona: d.persona, source: `persona-fill ${day}, ${d.how} ${d.confidence}` };
	if (cfg.stance && d.stance) facts.stance = d.stance;
	return { person, facts };
}

/** Every row of a SELECT, in pages, through the book's read tool. */
async function rows(select) {
	const all = [];
	for (let off = 0; ; off += PAGE) {
		const a = await crm.book(names.ask, { sql: `SELECT json_agg(r)::text AS j FROM (${select} LIMIT ${PAGE} OFFSET ${off}) r` });
		const j = crm.unfence(a.rows?.[0]?.j ?? "");
		const got = j ? JSON.parse(j) : [];
		all.push(...got);
		if (got.length < PAGE) return all;
	}
}

async function readBook() {
	const people = new Map();
	const of = k => people.get(k) ?? people.set(k, { key: k, records: [], facts: [], touches: [], briefs: [] }).get(k);
	for (const p of await rows("SELECT id FROM person ORDER BY id")) of(p.id);
	for (const r of await rows("SELECT seq, person, source, data FROM record ORDER BY seq")) of(r.person).records.push(r);
	for (const f of await rows("SELECT seq, person, field, value FROM fact ORDER BY seq")) of(f.person).facts.push(f);
	for (const t of await rows("SELECT seq, person, channel, note, at, removed FROM touch WHERE note IS NOT NULL ORDER BY seq")) of(t.person).touches.push(t);
	for (const b of await rows("SELECT DISTINCT ON (person) seq, person, blocks FROM brief ORDER BY person, seq DESC")) of(b.person).briefs.push(b);
	return [...people.values()];
}

async function main() {
	const cfg = config();
	if (!cfg) { console.log(JSON.stringify({ persona: "none: the instance file names no `personaFill`" })); return; }
	const cache = fs.existsSync(CACHE()) ? JSON.parse(fs.readFileSync(CACHE(), "utf8")) : {};
	const save = () => { fs.mkdirSync(crm.STATE(), { recursive: true }); fs.writeFileSync(CACHE(), JSON.stringify(cache)); };
	const at = process.argv.indexOf("--judge");
	if (at > 0) {
		const items = fs.readFileSync(process.argv[at + 1], "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
		const texts = items.map(i => textOf(i.ev, cfg.cards));
		const j = await judge(texts.filter((t, n) => items[n].tier !== "nothing"), cfg, cache);
		save();
		items.forEach((i, n) => console.log(JSON.stringify({ id: i.id, tier: i.tier, ...decide(i, texts[n], j.verdictOf(texts[n]), cfg) })));
		return;
	}
	const day = new Date().toISOString().slice(0, 10);
	const people = (await readBook()).map(p => ({ key: p.key, ...evidenceOf(p) }));
	// Nobody's persona is touched once the book holds one; one without a stance gets its card's, or the one read beside it.
	const open = people.filter(p => !p.persona || (cfg.stance && !p.stance && (p.persona === "none" || cfg.cards.some(c => c.id === p.persona))));
	const texts = new Map(open.map(p => [p.key, textOf(p.ev, cfg.cards)]));
	const j = await judge(open.filter(p => p.tier !== "nothing").map(p => texts.get(p.key)), cfg, cache);
	save();
	const done = { people: people.length, hadPersona: people.filter(p => p.persona).length, written: 0, stanceOnly: 0, failed: 0, unknown: 0, modelFailed: j.failed };
	const perCard = {}, reasons = {};
	for (const p of open) {
		const d = decide(p, texts.get(p.key), j.verdictOf(texts.get(p.key)), cfg);
		if (p.persona) {
			const card = cfg.cards.find(c => c.id === p.persona);
			const stance = card?.stance ?? (d.write && d.persona === p.persona ? d.stance : null);
			if (!stance) continue;
			done.stanceOnly++;
			if (DRY) continue;
			await new Promise(r => setTimeout(r, LOG_GAP_MS));
			await crm.logOrKeep({ person: p.key, facts: { stance, source: `persona-fill ${day}, ${card ? `card ${card.id}` : `${d.how} ${d.confidence}`}` } }, `stance: ${p.key}`);
			continue;
		}
		if (!d.write) { done.unknown++; reasons[p.key] = { tier: p.tier, why: d.why }; continue; }
		perCard[d.persona] = (perCard[d.persona] ?? 0) + 1;
		if (DRY) continue;
		await new Promise(r => setTimeout(r, LOG_GAP_MS));
		const r = await crm.logOrKeep(callOf(p.key, d, day, cfg), `persona: ${p.key}`);
		if (r.logged) done.written++;
		else done.failed++;
	}
	const summary = { at: new Date().toISOString(), model: j.model, ...(DRY ? { dry: true } : {}), ...done, perCard };
	fs.writeFileSync(LAST(), JSON.stringify({ ...summary, unknownWhy: reasons }, null, 1));
	console.log(JSON.stringify(summary));
}

module.exports = { config, evidenceOf, textOf, rule, system, decide, callOf, rows };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
