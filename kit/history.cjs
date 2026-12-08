#!/usr/bin/env node
// THE PAST, ONCE: every direct WhatsApp chat of the founder's number, 12 months of his mailbox and,
// when linkedin.cjs is beside this file, his LinkedIn threads, read where they lie (conversations.cjs); each one's checkpoint (its last
// message, how many, from when) written to the book with `log` `history`. Nothing is summarised: what was said is read
// raw at use. A conversation whose checkpoint has not moved writes nothing, so a second run writes nothing. The read on use (fresh.cjs) keeps each person
// current when a brief or a message needs them; this script is for the past and for what nobody asked about.
// Who: only a handle the book holds for ONE person attaches. Everything else (two people, nobody, an internal WhatsApp
// id nobody holds) goes to the to-confirm list in the state folder, with its counts and the day it was first seen;
// nobody is created here. What is new after that is collect.cjs's, every few minutes; the list is settled by reconcile.cjs.
//   node kit/history.cjs          dry run: counts, the to-confirm list; nothing written to the book
//   node kit/history.cjs --write  the same, then writes the matched conversations' checkpoints, and writes each
//                                 matched WhatsApp chat's phone and internal ids as sure points of its person
// A handle several people hold is settled in confirmed.json beside the list: `{ "<phone or email>": "<person key>" }`;
// one dropped is in discarded.json: `{ "<phone, email or LinkedIn address>": "<why>" }`, and its conversation is read no more
// unless the book holds one of its handles (a person in the book wins over that verdict).
const fs = require("node:fs");
const path = require("node:path");
const x = require("./conversations.cjs");

const WRITE = process.argv.includes("--write");
const WIDTH = 4; // writes at once

async function main() {
	fs.mkdirSync(x.STATE, { recursive: true });
	const li = x.linkedin();
	// A channel that cannot be read (no token, the bridge's copy missing) is said loudly and gives nothing: no checkpoint
	// is written for its accounts, its lines of the to-confirm list stay as they were, and the script exits 5.
	const notRead = [];
	const source = async (channel, read) => {
		try { return await read(); } catch (e) {
			notRead.push(`${channel}: ${String(e.message).trim().split("\n").pop().slice(0, 200)}`);
			console.error(`NOT READ ${notRead.at(-1)}`);
			return { account: channel, conversations: [] };
		}
	};
	const sources = [await source("whatsapp", () => x.whatsappConversations()), await source("gmail", () => x.gmailConversations()),
		...(li ? [await source("linkedin", async () => ({ account: "linkedin", conversations: await li.conversations() }))] : [])];
	if (notRead.length) process.exitCode = 5;
	const all = sources.flatMap(s => s.conversations);
	const held = await x.holders(all.flatMap(c => c.handles));
	const { units, toConfirm, discarded, personal } = x.attach(all, held, x.confirmed(), undefined, undefined, await x.personal());
	const stand = await x.checkpoints();
	const due = [...units.values()].filter(u => x.newSince(u, stand.get(`${u.person}\n${u.account}`)).length);
	// The list keeps the day each line was first seen: what the net found today is `new`.
	const listFile = path.join(x.STATE, "to-confirm.json");
	const listed = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, "utf8")) : [];
	const before = new Map(listed.map(t => [`${t.account}\n${t.handle}`, t.firstSeen ?? "2026-12-04"]));
	// Kept as they were: the lines of a channel not read now, and those of the channels only collect.cjs reads (cal.com, Instantly).
	const read = sources.filter(s => !notRead.some(n => n.startsWith(s.account.split(":")[0]))).map(s => s.account.split(":")[0]);
	toConfirm.push(...listed.filter(t => !read.includes(t.account.split(":")[0])));
	const today = new Date().toISOString().slice(0, 10);
	for (const t of toConfirm) { const k = `${t.account}\n${t.handle}`; t.firstSeen = before.get(k) ?? today; if (!before.has(k) && before.size) t.new = true; }
	toConfirm.sort((a, b) => Number(!!b.new) - Number(!!a.new) || b.messages - a.messages);
	fs.writeFileSync(listFile, JSON.stringify(toConfirm, null, 1));

	const count = (list, ch) => list.filter(u => u.account.startsWith(ch)).length;
	console.log(JSON.stringify({
		...(notRead.length ? { notRead } : {}),
		mode: WRITE ? "write" : "dry run: nothing written to the book",
		accounts: sources.map(s => s.account.startsWith("whatsapp:") ? x.mask(s.account) : s.account),
		whatsappGroupsForOneCustomer: sources[0].groups, teammatesFound: sources[0].team, gmailRead: sources[1].how ? `${sources[1].added} new messages by ${sources[1].how}` : "not read",
		conversations: Object.fromEntries(["whatsapp", "gmail", "linkedin"].map(ch => [ch, count(all, ch)])),
		matched: { people: new Set([...units.values()].map(u => u.person)).size, ...Object.fromEntries(["whatsapp", "gmail", "linkedin"].map(ch => [ch, count([...units.values()], ch)])) },
		discarded, ...(personal ? { personal } : {}),
		toConfirm: { total: toConfirm.length, new: toConfirm.filter(t => t.new).length, severalPeople: toConfirm.filter(t => t.candidates).length, strangers: toConfirm.filter(t => t.why === "not in the book").length, noPhone: toConfirm.filter(t => t.why.startsWith("no phone")).length, file: listFile },
		checkpointsToMove: due.length, alreadyAtCheckpoint: units.size - due.length,
	}, null, 1));
	if (!WRITE) return;

	// Each matched WhatsApp chat's phone and internal ids, written once as sure points (the backfill rides on the same write).
	const have = await x.whatsappPoints([...units.values()].filter(u => u.channel === "whatsapp").map(u => u.person));
	const todo = [...units.values()].filter(u => due.includes(u) || x.pointsMissing(u, have.get(u.person)).length);
	let written = 0, points = 0, failed = 0;
	await x.mapLimited(todo, async u => {
		try {
			const r = await x.refresh(u, stand.get(`${u.person}\n${u.account}`), have.get(u.person));
			written += r.history; points += r.contact;
		} catch (e) {
			failed++;
			console.error(`${u.person} ${u.channel}: ${String(e.message).slice(0, 200)}`);
		}
	}, WIDTH);
	console.log(JSON.stringify({ written, points, failed }));
}

main().catch(e => { console.error(e.message); process.exit(1); });
