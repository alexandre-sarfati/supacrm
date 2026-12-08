#!/usr/bin/env node
// HOW RIGHT RECONCILE IS: its cascade (reconcile.cjs: the rules propose, the model confirms) replayed on the handles
// already settled, and scored.
//   labels   reconcile.json as the founder left it (attach: that person; create or discard: nobody the book held),
//            confirmed.json (his own yes), and the LinkedIn threads of discarded.json (nobody; one the book holds by
//            its own profile is no stranger and is left out);
//   blind    the book without what those very decisions wrote (reconcile.cjs, `blind`): a link to a record the
//            founder made since is no link;
//   parts    `held`: 30% of the handles of each channel, links and non-links apart, picked by the handle's hash, so
//            the same ones every run; `tune`: the rest. A rule is written looking at `tune` only and judged on `held`.
//   node kit/reconcile-eval.cjs [held|tune|all] [--fresh] [--misses]
// Scored: precision (right attaches of all attaches), recall (true links attached), the share left to the founder
// (ask), the wrong attaches among discarded handles (must be 0), and what each rule brought. `--misses` lists the true
// links not attached and the wrong attaches, with the rules' and the model's word.
// What was read and what the model answered is kept in <state>/reconcile-eval.json (message text: it stays on this
// Mac); `--fresh` reads the conversations again.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const x = require("./conversations.cjs");
const reconcile = require("./reconcile.cjs");

const HELD = 0.3;
const MODEL = process.env.KIT_RECONCILE_MODEL || "sonnet";
const sha = s => crypto.createHash("sha1").update(s).digest("hex");
const state = (f, empty) => (fs.existsSync(path.join(x.STATE, f)) ? JSON.parse(fs.readFileSync(path.join(x.STATE, f), "utf8")) : empty);

/** Each part's handles: of every group (`groupOf`), the first 30% by the handle's hash are held out. Pure. */
function split(rows, groupOf) {
	const groups = new Map();
	for (const r of rows) (groups.get(groupOf(r)) ?? groups.set(groupOf(r), []).get(groupOf(r))).push(r);
	const held = new Set();
	for (const g of groups.values()) {
		g.sort((a, b) => sha(a.handle).localeCompare(sha(b.handle)));
		for (const r of g.slice(0, Math.round(g.length * HELD))) held.add(r.handle);
	}
	return held;
}

/** The scores of one part. `rows`: `{ handle, truth, discarded, decision, person, rule }` (rule: the rule that proposed, if any, and whom). Pure. */
function score(rows) {
	const attached = rows.filter(r => r.decision === "attach");
	const right = attached.filter(r => r.person === r.truth), wrong = attached.filter(r => r.person !== r.truth);
	const links = rows.filter(r => r.truth);
	const asked = rows.filter(r => r.decision === "ask");
	const rules = new Map();
	for (const r of rows.filter(r => r.rule)) {
		const t = rules.get(r.rule.rule) ?? rules.set(r.rule.rule, { rule: r.rule.rule, proposed: 0, proposedRight: 0, attached: 0, right: 0, wrong: 0 }).get(r.rule.rule);
		t.proposed++;
		if (r.rule.person === r.truth) t.proposedRight++;
		if (r.decision === "attach") { t.attached++; t[r.person === r.truth ? "right" : "wrong"]++; }
	}
	const ratio = (a, b) => (b ? Math.round((a / b) * 100) / 100 : null);
	return { handles: rows.length, links: links.length, attached: attached.length, right: right.length, wrong: wrong.length, precision: ratio(right.length, attached.length), recall: ratio(right.length, links.length),
		toFounder: asked.length, toFounderShare: ratio(asked.length, rows.length), linksToFounder: asked.filter(r => r.truth).length, wrongAmongDiscarded: wrong.filter(r => r.discarded).length, rules: [...rules.values()] };
}

/** The labelled handles: each with the list's item, whom it truly is (a person the blind book holds, or null) and whether it was discarded. */
async function labelled() {
	const decisions = state("reconcile.json", {}), confirmed = state("confirmed.json", {}), discarded = state("discarded.json", {});
	// A person the founder's decisions made is nobody the book held.
	const made = new Set((await x.sql("SELECT person FROM record GROUP BY person HAVING bool_and(source = 'founder')")).map(r => r.person));
	const truth = h => { const p = confirmed[h] ?? (decisions[h]?.decision === "attach" ? decisions[h].person : null); return p && !made.has(p) ? p : null; };
	const rows = Object.entries(decisions).map(([handle, d]) => ({ handle, item: { handle, name: d.name, account: d.account, messages: d.messages, fromThem: "?", fromUs: "?", last: d.last } }));
	const whatsapp = rows.find(r => r.item.account.startsWith("whatsapp:"))?.item.account;
	for (const handle of Object.keys(confirmed)) if (handle.startsWith("+") && !decisions[handle] && whatsapp) rows.push({ handle, item: { handle, name: null, account: whatsapp, messages: "?", fromThem: "?", fromUs: "?", last: new Date().toISOString().slice(0, 10) } });
	return { rows: rows.map(r => ({ ...r, truth: truth(r.handle), discarded: r.handle in discarded })), discarded, known: new Set(rows.map(r => r.handle)) };
}

/** The LinkedIn threads the founder's verdicts dropped (discarded.json), as the list would name them. */
async function linkedinDropped(discarded, known) {
	const out = [];
	for (const c of await x.linkedin().conversations()) {
		const h = c.handles.find(h => h.value in discarded);
		if (h && !known.has(h.value)) out.push({ handle: h.value, truth: null, discarded: true, item: { handle: h.value, handles: c.handles.map(h => h.value), name: c.name, account: c.account, messages: c.events.length, fromThem: c.events.filter(e => !e.out).length, fromUs: c.events.filter(e => e.out).length, last: c.events.at(-1).at.slice(0, 10) } });
	}
	return out;
}

async function main() {
	const part = ["held", "tune", "all"].find(p => process.argv.includes(p)) ?? "held";
	const file = path.join(x.STATE, "reconcile-eval.json");
	const kept = process.argv.includes("--fresh") ? { read: {}, answers: state("reconcile-eval.json", { answers: {} }).answers } : state("reconcile-eval.json", { read: {}, answers: {} });
	const save = () => fs.writeFileSync(file, JSON.stringify(kept));
	const { rows, discarded, known } = await labelled();
	// The LinkedIn threads are listed once (kept with what was read of them).
	kept.linkedin ??= await linkedinDropped(discarded, known);
	rows.push(...kept.linkedin);
	const held = split(rows, r => `${r.item.account.split(":")[0]} ${r.truth ? "link" : "none"}`);
	const scope = rows.filter(r => part === "all" || (part === "held") === held.has(r.handle));
	let next = 0, failed = 0, strangers = 0;
	const out = [];
	await Promise.all(Array.from({ length: 4 }, async () => {
		while (next < scope.length) {
			const r = scope[next++];
			try {
				const ev = kept.read[r.handle] ??= await reconcile.read(r.item);
				const { cands, proposal, prompt } = await reconcile.evidence(r.item, { blind: true, ev });
				if (r.item.account.startsWith("linkedin:") && proposal?.evidence.some(w => w.fact === "handle")) { strangers++; continue; }
				const key = sha(`${MODEL}\n${reconcile.system()}\n${prompt}`);
				const d = { ...(kept.answers[key] ??= await reconcile.ask(prompt)) };
				if (d.decision === "attach" && !cands.some(c => c.person === d.person)) d.decision = "ask";
				const s = reconcile.settle(d, proposal);
				out.push({ handle: r.handle, name: r.item.name, channel: r.item.account.split(":")[0], truth: r.truth, discarded: r.discarded, decision: s.decision, person: s.person ?? null, rule: proposal ? { rule: proposal.rule, person: proposal.person, evidence: proposal.evidence.map(w => w.text) } : null, model: s.model, why: d.why });
				if (out.length % 20 === 0) { save(); console.error(`${out.length}/${scope.length}`); }
			} catch (e) { failed++; console.error(`failed ${r.handle}: ${String(e.message).slice(0, 200)}`); }
		}
	}));
	kept.scored = { ...kept.scored, [part]: out };
	save();
	const s = score(out);
	if (process.argv.includes("--misses")) for (const r of out.filter(r => (r.truth && r.person !== r.truth) || (r.decision === "attach" && r.person !== r.truth)))
		console.error(`${r.decision === "attach" ? "WRONG ATTACH" : "missed"} ${r.handle} (${r.name ?? "no name"}): truly ${r.truth ?? "nobody"}; the rules ${r.rule ? `${r.rule.person} by ${r.rule.rule} [${r.rule.evidence.join("; ")}]` : "nobody"}; the model ${r.model.decision} ${r.model.person ?? ""}: ${r.why}`);
	const byChannel = Object.fromEntries([...new Set(out.map(r => r.channel))].map(c => [c, (({ handles, links, right, wrong }) => ({ handles, links, right, wrong }))(score(out.filter(r => r.channel === c)))]));
	console.log(JSON.stringify({ part, model: MODEL, failed, heldByTheBook: strangers, ...s, byChannel }, null, 1));
	console.log(["", "| rule | proposed | proposed the true person | attached (the model agreed) | right | wrong |", "|---|---|---|---|---|---|", ...reconcile.RULES.map(({ rule }) => s.rules.find(t => t.rule === rule) ?? { rule, proposed: 0, proposedRight: 0, attached: 0, right: 0, wrong: 0 }).map(t => `| ${t.rule} | ${t.proposed} | ${t.proposedRight} | ${t.attached} | ${t.right} | ${t.wrong} |`)].join("\n"));
	process.exit(0);
}

module.exports = { split, score, labelled };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
