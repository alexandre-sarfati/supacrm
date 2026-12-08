#!/usr/bin/env node
// The regression set of the next action (flow 3): the owner's corrections, replayed through both deciders.
//   node kit/replay.cjs [--rules] [--only <id,id>]
// Cases: one JSON a line in <state>/cases.jsonl (KIT_CASES), never in git: each holds a customer's record as it stood
// when the owner gave his verdict. None there: the three invented ones of cases.example.jsonl. Three kinds:
//   decision  { id, kind, truth: [decisions he accepts], evidence, person }   next.cjs decides, both ways
//   lint      { id, kind, draft, written, send, expect: { fault, fix }, person }   lint.cjs must find it
//   go        { id, kind, words, cards, expect: [n] }                           which cards his words cover
// A change to rules.json or to the kit's prose ships when this does not get worse. --rules: the table alone (the
// small model still reads its yes/no facts), no agent call. Exit 1 under the trial of 4 Dec: the table 13 of 14,
// and every case where both agree right.
const fs = require("node:fs");
const path = require("node:path");
const names = require("./names.cjs");
const next = require("./next.cjs");
const { mapLimited } = require("./conversations.cjs");
const { lint } = require("./lint.cjs");

const FLOOR = { rules: 13, of: 14 };
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
const own = process.env.KIT_CASES || path.join(process.env.KIT_STATE || names.state, "cases.jsonl");
// A fresh clone has no corrections of its own yet: three invented cases show the replay running.
const file = fs.existsSync(own) ? own : path.join(__dirname, "cases.example.jsonl");

/** The voice file as the trial read it: a message corrected for one of the cases is taken out, so a case is not shown its answer. */
function blindVoice() {
	let v = next.voice();
	const a = v.indexOf("The same message, wrong and right"), b = v.indexOf("**Check before showing him a message**");
	if (a >= 0 && b > a) v = v.slice(0, a) + v.slice(b);
	return v.replace(/\n1\. 17 Nov 2026, to a customer gone quiet:[^\n]*/, "\n1. (withheld for the test)");
}

async function main() {
	console.log(`cases: ${file}${file === own ? "" : ` (invented; the owner's own go in ${own})`}\n`);
	const cases = fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).filter(c => !only || only.includes(c.id));
	const decisions = cases.filter(c => c.kind === "decision"), system = args.includes("--rules") ? null : next.kit(blindVoice());
	const got = await mapLimited(decisions, async c => {
		try { return await next.decide(c.person, { today: c.person.today, system, agent: system !== null }); } catch (e) { return { failed: String(e.message).slice(0, 200) }; }
	});
	let rules = 0, agent = 0, agreed = 0, agreedRight = 0, split = 0, splitHeld = 0, other = 0, otherRight = 0;
	for (const [i, c] of decisions.entries()) {
		const d = got[i];
		if (d.failed) { console.log(`${c.id.padEnd(10)} FAILED ${d.failed}`); continue; }
		const r = c.truth.includes(d.rules.decision), a = d.agent && c.truth.includes(d.agent.decision);
		rules += r; agent += !!a;
		if (d.agent) { if (d.agree) { agreed++; agreedRight += r; } else { split++; splitHeld += r || a; } }
		console.log(`${c.id.padEnd(10)} truth ${c.truth.join("/").padEnd(13)} rules ${`${d.rules.rule} ${d.rules.decision}`.padEnd(12)} ${r ? "ok  " : "MISS"}${d.agent ? ` agent ${d.agent.decision.padEnd(8)} ${a ? "ok  " : "MISS"} ${d.agree ? "agree" : "QUESTION"}` : ""}`);
	}
	for (const c of cases.filter(c => c.kind !== "decision")) {
		other++;
		let ok, said;
		if (c.kind === "lint") {
			const f = lint(c.draft, c.person, { written: c.written, send: c.send }).find(f => f.id === c.expect.fault);
			ok = !!f && (!c.expect.fix || f.fix === c.expect.fix); said = f ? `${f.id}: ${f.found} -> ${f.fix}` : "not found";
		} else {
			const n = next.go(c.words, c.cards).map(x => x.n);
			ok = JSON.stringify(n) === JSON.stringify(c.expect); said = `"${c.words}" covers ${JSON.stringify(n)}, expected ${JSON.stringify(c.expect)}`;
		}
		otherRight += ok;
		console.log(`${c.id.padEnd(10)} ${c.kind.padEnd(5)} ${ok ? "ok  " : "MISS"} ${said}`);
	}
	const n = decisions.length;
	console.log(`\nrule table: ${rules} of ${n}${system ? `\nagent (kit prose): ${agent} of ${n}\nboth agree: ${agreed} of ${n}, right ${agreedRight} of ${agreed}\nquestions for the owner: ${split}, his answer among the two options in ${splitHeld}` : ""}\nlint and go cases: ${otherRight} of ${other}\nmatches: ${rules + otherRight} of ${n + other} (the table and the code checks)`);
	const worse = (!only && rules * FLOOR.of < FLOOR.rules * n) || agreedRight < agreed || otherRight < other || got.some(d => d.failed);
	if (worse) { console.log("WORSE than the trial of 4 Dec (table 13 of 14, every agreement right): do not ship this change."); process.exit(1); }
}

main().catch(e => { console.error(String(e.message ?? e)); process.exit(1); });
