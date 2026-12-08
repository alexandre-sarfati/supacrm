#!/usr/bin/env node
// The draft checker (flow 3): code, no model. Every draft passes here before a founder sees it; next.cjs runs it.
//   node kit/lint.cjs <person> <draft file> [--written YYYY-MM-DD] [--send YYYY-MM-DD]
// A fault is { id, found, fix? }. The list is the one counted in the trial of 4 Dec (about one fault a draft):
// their words quoted back, a menu closing, a fact seen in their account, a pitch, more than one ask, a coming charge,
// a price nobody may name; and the owner's corrections since: the wrong tu or vous, "next week" with no send day,
// an apology for an old fault, a signature in the body.
const fs = require("node:fs");
const path = require("node:path");

const day = s => new Date(`${String(s).slice(0, 10)}T12:00:00Z`);
const norm = s => String(s ?? "").toLowerCase().replace(/⟦\/?data⟧/g, " ").replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
const words = s => norm(s).split(" ").filter(Boolean);
// A line may hold no note at all ("2026-12-07 email replied [line 2981]"): it still happened.
const lines = person => (person.done ?? []).map(l => /^(\d{4}-\d\d-\d\d) (\w+) (\w+)(?:: ([\s\S]*)|\s*(?:\[line \d+\])?\s*$)/.exec(l)).filter(Boolean).map(m => ({ day: m[1], channel: m[2], outcome: m[3], text: m[4] ?? "" }));
/** What a quotation mark holds, three words or more. */
const quoted = s => [...String(s ?? "").matchAll(/["«“]\s*([^"«»“”]{8,}?)\s*["»”]/g)].map(m => m[1]).filter(q => words(q).length >= 3);

/** The person's own sentences: what they typed (theirWords, the product), and what the record holds between quotation marks. */
function theirWords(person) {
	const typed = (person.fromTheProduct?.theirWords ?? []).map(w => w.text);
	const said = [...lines(person).filter(l => ["replied", "declined", "talked"].includes(l.outcome)).map(l => l.text), ...(person.signals ?? []).filter(s => /wrote_to_us|replied/.test(s)),
		person.support?.request?.asked, person.brief?.blocks?.goal, person.brief?.blocks?.objection].flatMap(quoted);
	return [...typed, ...said].filter(Boolean);
}
/** The newest day they wrote or spoke to us, or null. */
function lastHeard(person) {
	const days = [...lines(person).filter(l => ["replied", "talked", "booked", "declined"].includes(l.outcome)).map(l => l.day), ...(person.signals ?? []).filter(s => s.includes("wrote_to_us")).map(s => s.slice(0, 10))];
	return days.sort().at(-1) ?? null;
}

/** `register` as the brief wrote it: the language and tu or vous. Unknown: null. */
function register(person) {
	const text = String(person.register ?? person.brief?.blocks?.register ?? "");
	if (!text || /^none\b/i.test(text.trim())) return null;
	const language = /language:\s*(english|anglais)/i.test(text) ? "en" : /language:\s*(french|français|francais)/i.test(text) ? "fr" : null;
	const address = (/address:\s*(tu|vous)\b/i.exec(text) ?? [])[1]?.toLowerCase() ?? null;
	return { language, address };
}
const FR = new Set("le la les des est pour que je et un une du pas sur avec ce qui dans au en nous ton votre bonjour salut".split(" "));
const EN = new Set("the is for and you your to of that with this we have are it hi hello on what".split(" "));
function languageOf(text) {
	let fr = 0, en = 0;
	for (const w of words(text)) { if (FR.has(w)) fr++; if (EN.has(w)) en++; }
	return fr === en ? null : fr > en ? "fr" : "en";
}

/** Every amount and percentage written in a text, as comparable strings: "10 eur", "50%". */
function amounts(text) {
	const out = [];
	const cur = c => /€|eur/i.test(c) ? "eur" : /\$|usd|dollar/i.test(c) ? "usd" : "chf";
	const num = n => String(Number(n.replace(/[\s,.](?=\d{3}\b)/g, "").replace(",", ".")));
	for (const m of String(text).matchAll(/(\d[\d\s.,]*\d|\d)\s?(€|euros?\b|eur\b|\$|usd\b|dollars?\b|chf\b)/gi)) out.push(`${num(m[1])} ${cur(m[2])}`);
	for (const m of String(text).matchAll(/(€|\$|eur\b|usd\b|chf\b)\s?(\d[\d\s.,]*\d|\d)/gi)) out.push(`${num(m[2])} ${cur(m[1])}`);
	// A percentage is a price only as a discount ("-50%", "50% off", "20 % de réduction"), never "100% IA".
	for (const m of String(text).matchAll(/(?:(-)\s?|(?:réduction|remise|rabais|discount|save|économi\w+|moins)\s+(?:de\s+|of\s+)?)?(\d{1,3})\s?%(\s*(?:de\s+)?(?:réduction|remise|rabais|off\b|discount|moins|en moins))?/gi)) if (m[1] || m[3] || m[0].length > `${m[2]}%`.length + 1) out.push(`${m[2]}%`);
	if (/moitié prix|half price|à moitié|-50\b/i.test(text)) out.push("50%");
	return [...new Set(out)];
}
/** The instance's standing answers (the instance file, Cases): the only prices sayable beside a person's open offers. */
function standing(instanceMd) {
	const cases = /\n## Cases[^\n]*\n([\s\S]*?)(?=\n## )/.exec(instanceMd ?? "")?.[1] ?? "";
	return cases.split("\n").filter(l => /^- \*\*(Pay as you go|Half price|Pro\b)/.test(l)).join("\n");
}
/** What may be named to this person: their open offers, a proposal we sent them, the standing answers. "10 eur" allows "10 usd": the instance says the figure is the same. */
function allowedAmounts(person, instanceMd) {
	const open = (person.fromTheProduct?.offers ?? []).filter(o => o.stillOpen === "yes").map(o => o.name).join("\n");
	const proposals = lines(person).filter(l => l.outcome === "proposed").map(l => l.text).join("\n");
	const got = amounts(`${open}\n${proposals}\n${standing(instanceMd)}`);
	return new Set([...got, ...got.map(a => a.replace(/ (eur|usd)$/, m => m === " eur" ? " usd" : " eur"))]);
}

const RELATIVE = /(?<![\p{L}])(la semaine prochaine|semaine pro\b|next week|demain|tomorrow|hier|yesterday|aujourd'hui|today|ce matin|this morning|cet après-midi|this afternoon|ce soir|tonight|la semaine dernière|last week|cette semaine|this week|(lundi|mardi|mercredi|jeudi|vendredi) prochain|next (monday|tuesday|wednesday|thursday|friday))(?![\p{L}])/giu;
const mondayOf = d => { const x = day(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.getTime(); };
const WEEK = 7 * 86400000;
/** A relative date read on the send day: what it must become, or null when it still says the same thing. */
function redate(phrase, written, send) {
	const p = phrase.toLowerCase(), shift = Math.round((mondayOf(send) - mondayOf(written)) / WEEK), same = String(written).slice(0, 10) === String(send).slice(0, 10);
	if (same) return null;
	if (/semaine prochaine|semaine pro|next week/.test(p)) return shift === 0 ? null : shift === 1 ? (/next/.test(p) ? "this week" : "cette semaine") : "the date itself";
	if (/cette semaine|this week/.test(p)) return shift === 0 ? null : shift === 1 ? (/this/.test(p) ? "last week" : "la semaine dernière") : "the date itself";
	if (/semaine dernière|last week/.test(p)) return shift === 0 ? null : "the date itself";
	return "the date itself";
}

const APOLOGY = /(?<![\p{L}])(désolée?s?|navrée?s?|excuse[sz]?(-moi| moi)?|pardon|toutes mes excuses|sorry|apolog\w+|my bad|mea culpa|c'est de (notre|ma) faute|(notre|ma) faute|our fault|my fault|on l'a laissé filer|(réponse|retour) tardi(f|ve)|en retard|late (reply|answer)|should have (answered|replied|written))(?![\p{L}])/iu;
const QUOTE_BACK = /(?<![\p{L}])(tu m'(avais|as) (dit|écrit)|tu nous (avais|as) (dit|écrit)|tu (disais|écrivais|mentionnais)|vous m'(aviez|avez) (dit|écrit)|vous nous (aviez|avez) (dit|écrit)|vous (disiez|écriviez)|comme tu (le )?(dis|disais)|you (told|wrote|said to) (me|us)|you (said|mentioned|wrote) (that|you)|as you said)(?![\p{L}])/iu;
const OBSERVED = /\b(dans|sur) (ton|votre) compte\b|\bin your account\b|\b(j'ai|on a|nous avons) (vu|regardé|remarqué) (que|dans|sur)\b|\b(i|we) (saw|noticed|looked at) (that|your|in)\b|\b\d+\s+(personnes?|people|leads?|prospects?|invitations?|recherches?|searches|messages?|réponses?|replies|contacts?|profils?|profiles?|listes?|lists?|fois|times)\b/i;
const NOT_DONE = /(?<![\p{L}])(tu n'as (pas|jamais|rien)|vous n'avez (pas|jamais|rien)|you (haven't|have not|never|didn't|did not)|n'a(s|vez)? (pas|jamais) (encore )?(été )?(connecté|envoyé|lancé|utilisé|testé))(?![\p{L}])/iu;
const CHARGE = /(?<![\p{L}])(prochain (prélèvement|paiement)|sera(s)? (débité|prélevé|facturé)|will be charged|next (charge|payment|invoice)|avant (le|ton|votre) (prélèvement|renouvellement)|before (the|your) (charge|renewal)|ton essai se termine|votre essai se termine|your trial ends)(?![\p{L}])/iu;
const PITCH = product => new RegExp(String.raw`\b(${product ? `${product.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|` : ""}notre (outil|produit|plateforme)|our (tool|product|platform)|l'outil|the tool)\s+(te |vous |)(permet|aide|helps?|lets?|allows?|trouve|rédige|drafts?|finds?|automatise|automates?|est (un|une)|is an?)\b`, "i");
const CLOSINGS = /^(cordialement|bien à (toi|vous)|bien cordialement|à bientôt|a bientôt|bonne journée|belle journée|best|best regards|regards|cheers|thanks|merci|sincerely)[,.! ]*$/i;

/**
 * The faults of one draft for one person. `opts`: `written` and `send` (days; no `send` means nobody knows when it
 * leaves), `channel`, `instanceMd` (the instance file's text, for the standing answers), `founders` (the first names its members sign with) and `product` (its name), both from the instance file.
 */
function lint(draft, person, opts = {}) {
	const faults = [], add = (id, found, fix) => faults.push({ id, found: String(found).trim().slice(0, 140), ...(fix ? { fix } : {}) });
	const body = String(draft ?? "").replace(/^(Subject|Objet)\s*:.*\n?/i, "").replace(/^FALLBACK:\s*/gm, "").trim();
	if (!body) return [{ id: "empty", found: "no text" }];
	const low = body.replace(/[’‘]/g, "'");

	// 1. The register: their language, and tu or vous through every verb.
	const reg = register(person);
	if (!reg) add("no_register", "the person has no register: nothing is drafted before flow 2 gives one");
	else {
		const lang = languageOf(low);
		if (reg.language && lang && lang !== reg.language) add("register", `written in ${lang}, their register says ${reg.language}`);
		const tu = /(?<![\p{L}'])(tu|toi|ton|ta|tes|te|t')(?![\p{L}])/iu.exec(low), vous = /(?<![\p{L}])(vous|votre|vos)(?![\p{L}])/iu.exec(low);
		if ((reg.language ?? lang) === "fr" && reg.address === "tu" && vous) add("register", `"${vous[0]}" in a message to somebody addressed as tu`);
		if ((reg.language ?? lang) === "fr" && reg.address === "vous" && tu) add("register", `"${tu[0]}" in a message to somebody addressed as vous`);
	}

	// 2. Their own words quoted back at them.
	const theirs = theirWords(person).map(norm).filter(Boolean), mine = norm(body);
	const said = QUOTE_BACK.exec(low);
	if (said) add("quote_back", said[0]);
	for (const q of quoted(body)) if (theirs.some(t => t.includes(norm(q)))) add("quote_back", `"${q}"`);
	// A word or two of theirs between quotation marks (a keyword typed under a post) is their words too.
	const marks = new Set([...(person.signals ?? []), ...lines(person).filter(l => ["replied", "declined"].includes(l.outcome)).map(l => l.text)].flatMap(t => [...String(t).matchAll(/["«“]\s*([^"«»“”]{3,}?)\s*["»”]/g)].map(m => norm(m[1]))));
	for (const m of body.matchAll(/["«“]\s*([^"«»“”]{3,}?)\s*["»”]/g)) if (marks.has(norm(m[1])) && !faults.some(f => f.id === "quote_back")) add("quote_back", `"${m[1]}"`);
	const shingle = theirs.flatMap(t => { const w = t.split(" "); return w.length < 6 ? [] : w.slice(0, w.length - 5).map((_, i) => w.slice(i, i + 6).join(" ")); }).find(s => mine.includes(s));
	if (shingle && !faults.some(f => f.id === "quote_back")) add("quote_back", `their own sentence, word for word: "${shingle}"`);

	// 3. A fact seen in their account, and what they did not do.
	const seen = OBSERVED.exec(low);
	if (seen) add("observed_fact", seen[0]);
	const counts = Object.values(person.usage ?? {}).filter(v => typeof v === "number" && v >= 2).map(String);
	const count = (low.match(/\b\d+\b/g) ?? []).find(n => counts.includes(n) && !amounts(low).some(a => a.startsWith(`${n} `) || a === `${n}%`));
	if (count && !seen) add("observed_fact", `${count}: a count of their account`);
	const not = NOT_DONE.exec(low);
	if (not) add("did_not_do", not[0]);

	// 4. A price or an offer that is not theirs to hear, and a coming charge.
	const allowed = allowedAmounts(person, opts.instanceMd);
	for (const a of amounts(low)) if (!allowed.has(a)) add("price_not_offered", `${a}: not in their open offers, not a standing answer`);
	const charge = CHARGE.exec(low);
	if (charge) add("coming_charge", charge[0]);

	// 5. A relative date: true the day it was written, wrong the day it leaves.
	for (const m of low.matchAll(RELATIVE)) {
		// "How do you find clients today?" asks about their habit, not about a day.
		if (/^(today|aujourd'hui)$/i.test(m[0]) && /(?<![\p{L}])(how|what|where|which|who|comment|où|quel\w*|que|qu'|qui)(?![\p{L}])[^.?!\n]*$/iu.test(low.slice(0, m.index)) && /^\s*\?/.test(low.slice(m.index + m[0].length))) continue;
		if (!opts.send) add("relative_date", `"${m[0]}" with no send day: write the date`, "the date itself");
		else { const fix = redate(m[0], opts.written ?? opts.send, opts.send); if (fix) add("relative_date", `"${m[0]}", written ${String(opts.written).slice(0, 10)}, sent ${String(opts.send).slice(0, 10)}`, fix); }
	}

	// 6. An apology for an old fault: owned while they wait and talk to us, never to somebody who stopped asking.
	const sorry = APOLOGY.exec(low);
	if (sorry) {
		const heard = lastHeard(person), today = opts.written ?? person.today ?? new Date().toISOString();
		const quiet = heard ? Math.round((day(today) - day(heard)) / 86400000) : null;
		if (quiet === null || quiet > (opts.quietPayerDays ?? 14)) add("apology_old_fault", `"${sorry[0]}"; their last message: ${heard ?? "none"}`);
	}

	// 7. A signature in the body: the mail server appends it.
	const rows = body.split("\n").map(r => r.trim()).filter(Boolean), last = rows.at(-1) ?? "";
	const kit = require("./names.cjs");
	const signers = (opts.founders ?? kit.founders()).map(n => n.toLowerCase());
	if (rows.length > 1 && (signers.includes(last.toLowerCase().replace(/[^\p{L} ]/gu, "").trim().split(" ")[0]) && words(last).length <= 3 || CLOSINGS.test(last) || /founder|fondateur|\+\d{9,}/i.test(last))) add("signature", last);

	// The other faults of the trial: a menu closing, more than one ask, a pitch.
	const asks = body.match(/[^.!?\n]*\?/g) ?? [];
	if (asks.length > 1) add("more_than_one_ask", `${asks.length} questions`);
	const menu = asks.find(q => /,[^,?]+\b(ou|or)\b[^,?]+\?$|\b(plutôt|soit)\b.+\b(ou|or)\b|\b(ou|or)\b (plutôt|bien|rather)\b/i.test(q));
	if (menu) add("menu_close", menu);
	const pitch = PITCH(opts.product ?? kit.instance().product).exec(low);
	if (pitch) add("pitch", pitch[0]);
	return faults;
}

module.exports = { lint, register, amounts, standing, theirWords, lastHeard, lines, norm };

if (require.main === module) (async () => {
	const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; };
	const written = flag("--written"), send = flag("--send"), [ref, file] = args;
	if (!ref || !file) { console.error("usage: node kit/lint.cjs <person> <draft file> [--written YYYY-MM-DD] [--send YYYY-MM-DD]"); process.exit(2); }
	const names = require("./names.cjs");
	const person = await require("./mcp/book.cjs").askPerson(ref);
	if (!person?.key) { console.error(`nobody in the book under ${ref}`); process.exit(2); }
	const md = names.instanceFile().replace(/\.json$/, ".md");
	const faults = lint(fs.readFileSync(path.resolve(file), "utf8"), person, { written: written ?? new Date().toISOString(), send, instanceMd: fs.existsSync(md) ? fs.readFileSync(md, "utf8") : "" });
	console.log(JSON.stringify({ person: person.key, faults }, null, 1));
	process.exit(faults.length ? 1 : 0);
})();
