#!/usr/bin/env node
// READ ON USE: before any brief, message or answer about one person, what is new in each of their conversations
// since its checkpoint, read now, and the checkpoint moved where a new message was read, with the last message of each
// account (when, and whose word). The book is then current when it matters; nothing behind a checkpoint is read twice.
//   node kit/fresh.cjs <person>         key, email, phone, LinkedIn address or name: reads, then writes what moved
//   node kit/fresh.cjs <person> --dry   reads and says what moved; writes nothing
// An observe run (KIT_RUN_MODE=dry) is a --dry. Each channel answers on its own, timed: read, `not read: <why>`
// (Instantly before a key that may read emails, LinkedIn without linkedin.cjs), or failed. Channels: whatsapp (the
// Mac's copy: when the Mac slept, the copy's age is said), gmail, calendar (cal.com), calls (the book's own),
// campaigns (Instantly), linkedin. Same readers, matching and checkpoints as history.cjs
// (conversations.cjs). No model. It contacts nobody.
const x = require("./conversations.cjs");
const crm = require("./mcp/book.cjs");

const args = process.argv.slice(2);
const DRY = args.includes("--dry") || process.env.KIT_RUN_MODE === "dry";
const ref = args.filter(a => !a.startsWith("--")).join(" ").trim();

const since = t => Date.now() - t;

async function main() {
	if (!ref) { console.error("usage: node kit/fresh.cjs <person key, email, phone or name> [--dry]"); process.exit(2); }
	const start = Date.now();
	const { found, person, handles, have, stand, channels, units: theirs, toConfirm, matchMs } = await x.read(ref);
	if (!found?.key) { console.log(JSON.stringify(found?.people ? { person: ref, found: "several people match: give the key", people: found.people.map(p => ({ key: p.key, who: crm.unfence(p.who) })) } : { person: ref, found: "nobody in the book" })); process.exit(found?.people ? 3 : 4); }
	const count = kind => handles.filter(k => k.startsWith(`${kind}:`)).length;
	const moved = theirs.map(u => {
		const before = stand.get(`${person}\n${u.account}`);
		const fresh = x.newSince(u, before);
		return { u, before, fresh, points: x.pointsMissing(u, have) };
	});
	const written = { history: 0, contact: 0 };
	for (const m of moved) {
		const ch = channels[m.u.channel];
		const line = { account: m.u.account.startsWith("whatsapp:") ? x.mask(m.u.account) : m.u.account, messages: m.u.events.length, checkpoint: m.before?.through ?? "none", newSinceCheckpoint: m.fresh.length,
			...(m.u.events.length ? { last: { at: m.u.events.at(-1).at, by: m.u.events.at(-1).out ? "founder" : "them" } } : {}),
			...(m.fresh.length ? { newest: m.fresh.at(-1).at } : {}), ...(m.points.length ? { pointsMissing: m.points.map(p => `${p.kind}:${p.kind === "phone" ? x.mask(p.value) : p.value}`) } : {}) };
		if (!DRY && (m.fresh.length || m.points.length)) {
			const w = Date.now();
			try {
				const r = await x.refresh(m.u, m.before, have);
				Object.assign(line, { written: { history: r.history, contact: r.contact }, writeMs: since(w) });
				written.history += r.history; written.contact += r.contact;
			} catch (e) { line.failed = String(e.message).slice(0, 200); }
		}
		(ch.accounts ??= []).push(line);
	}
	// The Mac's copy of WhatsApp is as fresh as its last write: a Mac that slept says so here.
	const whatsappCopy = channels.whatsapp.failed || channels.whatsapp.notRead ? undefined : `the Mac's copy was last written ${x.whatsappCopyAt()}`;
	// A channel that could not be read is said first and on stderr: nothing of it was written, its checkpoint did not move.
	const notRead = Object.entries(channels).filter(([, c]) => c.failed || c.notRead).map(([name, c]) => `${name}: ${c.failed ? `FAILED, ${c.failed}` : c.notRead}`);
	for (const line of notRead) console.error(`NOT READ ${line}`);
	console.log(JSON.stringify({
		...(notRead.length ? { notRead } : {}),
		person, mode: DRY ? "dry: nothing written" : "read and write",
		handles: { emails: count("email"), phones: count("phone"), whatsappIds: count("whatsapp"), linkedin: count("linkedin") },
		channels, ...(whatsappCopy ? { whatsappCopy } : {}),
		...(toConfirm.length ? { notAttached: toConfirm.map(c => ({ account: c.account, why: c.why, candidates: c.candidates })) } : {}),
		matchMs, written, totalMs: since(start),
	}, null, 1));
}

main().catch(e => { console.error(e.message); process.exit(1); });
