#!/usr/bin/env node
// REVIEW, the first of the three processes (agents.md): compares what happened (Gmail sent and received,
// cal.com bookings) with the pipeline's lines, checks the invariants, and writes
// every difference as a finding ranked by severity in <state>/findings.json. It finds; it fixes nothing.
//   review.cjs review [--since <ISO time>]   read only, whatever the mode; default window: the last 96 hours
//   review.cjs skip <address|@domain> "<why>"  this sender or recipient is no sales conversation: never a finding again
// Writes nothing but files of the state folder. Never sends. The lines of what happened are written by the collector
// (collect.cjs, every few minutes): a line still missing here is a finding about the collector, not something to log.
const fs = require("node:fs");
const path = require("node:path");

const crm = require("./mcp/book.cjs");
const gmail = require("./mcp/gmail.cjs");
const names = crm.names;
const INSTANCE = names.instance();
const TZ = process.env.KIT_TZ || INSTANCE.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
const PLACE = TZ.split("/").pop().replace(/_/g, " ");
const STATE = crm.STATE();
const file = name => path.join(STATE, name);
const readJson = (name, empty) => { try { return JSON.parse(fs.readFileSync(file(name), "utf8")); } catch { return empty; } };
const readLines = name => { try { return fs.readFileSync(file(name), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
const writeJson = (name, v) => { fs.mkdirSync(STATE, { recursive: true }); fs.writeFileSync(file(name), JSON.stringify(v, null, 1)); };

const WINDOW_HOURS = 96; // Friday evening to Monday morning, with room
const MAX_ATTEMPTS = 2; // tries at one finding before it stays with the founder
const SEVERITY = { high: 0, medium: 1, low: 2 };
const day = d => new Date(d).toISOString().slice(0, 10);
const plain = crm.unfence;

// Mail no person wrote: never a conversation (sweep.md, Never logged, the part a rule can decide).
const ROBOT = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|bounces?|billing|invoices?|receipts?|support|help|care|team|hello|news|newsletter|info|accounts?|security|alerts?|dmarc|calendar)([._+-][^@]*)?@|@(.*\.)?(google|stripe|vercel|github|instantly|cal|calendly|linkedin|discord|slack|notion|apple|paypal|qonto|anthropic|postmarkapp|withorb|mailinblack)\.(com|ai|io|co)$/i;
const AUTO_SUBJECT = /^(automatic reply|auto(matic)?[- ]?reply|out of office|réponse automatique|absence|abwesenheit|undeliverable|delivery status notification|accepted:|declined:|invitation:|updated invitation)/i;

async function mapLimited(items, fn, width = 4) {
	const out = new Array(items.length);
	let next = 0;
	await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
	return out;
}

/** Every message a Gmail search matches, with the headers the review reads. */
async function messages(query) {
	const ids = [];
	for (let page = ""; ;) {
		const list = await gmail.api(`/messages?q=${encodeURIComponent(query)}&maxResults=100${page ? `&pageToken=${page}` : ""}`);
		ids.push(...(list.messages ?? []).map(m => m.id));
		if (!list.nextPageToken || ids.length >= 500) break;
		page = list.nextPageToken;
	}
	const heads = ["From", "To", "Cc", "Subject", "Auto-Submitted", "List-Unsubscribe", "Precedence", "X-Autoreply"].map(h => `&metadataHeaders=${h}`).join("");
	return mapLimited(ids, async id => {
		const m = await gmail.api(`/messages/${id}?format=metadata${heads}`);
		const h = name => gmail.header(m, name);
		return { id: m.id, threadId: m.threadId, at: new Date(Number(m.internalDate)), from: gmail.addresses(h("From"))[0] ?? "", to: gmail.outside(h("To")), cc: gmail.outside(h("Cc")),
			subject: h("Subject"), snippet: m.snippet ?? "", labels: m.labelIds ?? [],
			automatic: Boolean(h("List-Unsubscribe") || h("X-Autoreply") || /bulk|list|junk/i.test(h("Precedence")) || (h("Auto-Submitted") && !/^no$/i.test(h("Auto-Submitted")))) || AUTO_SUBJECT.test(h("Subject")) };
	}, 5);
}

/** One person of the pipeline by address, read once a review. `null`: the pipeline holds nobody. */
const people = new Map();
function person(ref) {
	if (!people.has(ref)) people.set(ref, crm.askPerson(ref));
	return people.get(ref);
}

/**
 * Which of these events (one person, one outcome) the pipeline's lines do not hold. A line holds an event when it
 * names its id; else, tolerant of lines written by hand, when it is of the same day and outcome and names the
 * thread, or names no id at all. One line holds one event. Pure.
 */
function missingFrom(lines, events, words) {
	const free = lines.filter(l => l.includes(` ${words}`));
	const take = test => { const i = free.findIndex(test); if (i < 0) return false; free.splice(i, 1); return true; };
	const left = events.filter(e => !take(l => l.toLowerCase().includes(e.id.toLowerCase())));
	return left.filter(e => !take(l => l.startsWith(day(e.at)) && Boolean(e.threadId) && l.includes(e.threadId)))
		.filter(e => !take(l => l.startsWith(day(e.at)) && !/\b(message|booking|thread)\s+[A-Za-z0-9_-]{10,}/i.test(l)));
}

async function reviewGmail(since, skip, findings, sources) {
	const after = Math.floor(since.getTime() / 1000);
	const skipped = a => skip.some(s => (s.ref.startsWith("@") ? a.endsWith(s.ref) : a === s.ref));
	const [sent, received] = await Promise.all([
		messages(`in:sent after:${after}`),
		messages(`-in:sent -in:drafts -from:me after:${after} -category:promotions -category:social -category:updates -category:forums`),
	]);
	// A mail of ours counts for each outside person it is addressed to; a robot's address is nobody.
	const ours = sent.filter(m => !m.automatic).map(m => ({ ...m, to: m.to.filter(a => !ROBOT.test(a) && !skipped(a)) })).filter(m => m.to.length);
	const theirs = received.filter(m => !m.automatic && m.from && !gmail.INSIDE.test(m.from) && !ROBOT.test(m.from) && !skipped(m.from));
	sources.gmail = `read: ${sent.length} sent (${ours.length} to outside people), ${received.length} received (${theirs.length} from people) since ${since.toISOString()}`;

	// Who each mail is about: the first recipient the pipeline holds (as send_draft decides), or its sender.
	const about = new Map(); // key -> { who, lines, sent: [], replied: [] }
	const unknown = new Map(); // address -> { sent: n, received: n, subjects, threads }
	const note = (addr, kind, m) => { const u = unknown.get(addr) ?? { sent: 0, received: 0, subjects: new Set(), threads: new Set() }; u[kind]++; u.subjects.add(m.subject); u.threads.add(m.threadId); unknown.set(addr, u); };
	const file = (p, kind, m) => { const a = about.get(p.key) ?? { who: plain([p.identity?.name, p.identity?.company].filter(Boolean).join(", ")) || p.identity?.email || p.key, lines: p.done ?? [], next: p.next, sent: [], replied: [] }; a[kind].push(m); about.set(p.key, a); };
	await mapLimited(ours, async m => {
		const found = (await Promise.all(m.to.map(person))).find(Boolean);
		if (found) file(found, "sent", m); else note(m.to[0], "sent", m);
	});
	await mapLimited(theirs, async m => {
		const found = await person(m.from);
		if (found) file(found, "replied", m); else note(m.from, "received", m);
	});

	let held = 0;
	for (const [key, a] of about) {
		for (const [kind, words, by] of [["sent", "email sent", "sent by hand from Gmail"], ["replied", "email replied", ""]]) {
			const events = a[kind].sort((x, y) => x.at - y.at);
			const missing = missingFrom(a.lines, events, words);
			held += events.length - missing.length;
			for (const m of missing) {
				findings.push({ id: `line:gmail:${m.id}`, severity: "high", kind: kind === "sent" ? "send_without_line" : "reply_without_line", person: key, who: a.who,
					detail: `${kind === "sent" ? "mail sent" : "mail received"} ${m.at.toISOString()} "${m.subject}" (thread ${m.threadId}) is not in the pipeline`,
					fixBy: "collector", how: "collect.cjs writes it at its next pass; still here an hour later: run.sh doctor (collector)" });
			}
		}
	}
	for (const [addr, u] of unknown) {
		// Somebody the founder wrote to, or who wrote in a thread he answered, is a conversation; a first mail from a stranger may be anything.
		const commercial = u.sent > 0, answers = [...u.subjects].some(x => /^(re|tr|aw)\s*:/i.test(x));
		findings.push({ id: `unknown:${addr}`, severity: commercial ? "high" : answers ? "medium" : "low", kind: commercial ? "unknown_recipient" : answers ? "reply_from_unknown_address" : "unknown_sender", who: addr,
			detail: `${u.sent} sent, ${u.received} received, not in the pipeline; subjects: ${[...u.subjects].slice(0, 3).map(s => `"${s}"`).join(", ")}; threads ${[...u.threads].slice(0, 3).join(", ")}`,
			fixBy: "steward", how: "first search the mailbox for this name: a person the pipeline holds under another address gets the line there (`person` = their key). Then sweep.md sections 2 to 5: a deal enters as a founder lead with its dated story and a next action; anything else: review.cjs skip <address> \"<why>\"" });
	}
	return { held, about };
}

async function reviewBookings(since, findings, sources) {
	const now = new Date();
	const got = await crm.callTool("calcom", "get_bookings", { afterStart: new Date(since.getTime() - 30 * 86400000).toISOString(), beforeEnd: new Date(now.getTime() + 30 * 86400000).toISOString() });
	const all = got?.data ?? [];
	// What changed in the window: a booking made, moved or cancelled; and a meeting whose hour passed in it.
	const fresh = all.filter(b => new Date(b.createdAt) >= since || new Date(b.updatedAt) >= since || (new Date(b.end) >= since && new Date(b.end) <= now));
	sources.calcom = `read: ${all.length} bookings 30 days around, ${fresh.length} made, changed or held since ${since.toISOString()}`;
	let held = 0;
	for (const b of fresh) {
		const guest = (b.attendees ?? []).find(a => !gmail.INSIDE.test(a.email) && !(b.hosts ?? []).some(h => h.email === a.email));
		if (!guest) continue;
		const p = await person(guest.email.toLowerCase());
		const when = new Date(b.start), paris = when.toLocaleString("en-GB", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
		const made = { channel: "meeting", outcome: "booked", at: new Date(b.createdAt).toISOString(), externalId: `calcom:${b.uid}`, note: `Booked ${b.eventType?.slug ?? "a meeting"} for ${paris} ${PLACE} (cal.com booking ${b.uid}); ${b.title}` };
		const signal = { source: "calendar", kind: "call_booked", at: made.at, detail: `Booked ${b.eventType?.slug ?? "a meeting"} for ${paris} ${PLACE}` };
		const next = when > now && b.status !== "cancelled" ? { channel: "call", due: day(when), what: `meeting at ${paris} ${TZ}, ${b.eventType?.slug ?? "cal.com"} (booking ${b.uid})` } : undefined;
		if (!p) {
			findings.push({ id: `booking:${b.uid}`, severity: "high", kind: "booking_by_unknown", who: `${guest.name} <${guest.email}>`, detail: `booked ${b.title} for ${paris} ${PLACE} on ${day(b.createdAt)} (status ${b.status}); not in the pipeline`,
				fixBy: "steward", how: "act.md, Meeting, step 4: enters with `lead` and the same signal, unless it is a test booking", fix: { lead: { id: guest.email.toLowerCase(), email: guest.email.toLowerCase(), name: guest.name }, signal, done: made, ...(next ? { next } : {}) } });
			continue;
		}
		const who = plain([p.identity?.name, p.identity?.company].filter(Boolean).join(", ")) || guest.email;
		const lines = p.done ?? [];
		if (missingFrom(lines, [{ id: b.uid, at: b.createdAt }], "meeting booked").length) {
			findings.push({ id: `line:calcom:${b.uid}`, severity: "high", kind: "booking_without_line", person: p.key, who, detail: `booked ${b.title} for ${paris} ${PLACE}, made ${b.createdAt}; no line in the pipeline`, fixBy: "collector", how: "collect.cjs writes it at its next pass; still here an hour later: run.sh doctor (collector)" });
		} else held++;
		if (b.status === "cancelled" && p.next !== "none" && String(p.next?.what ?? "").includes(b.uid)) findings.push({ id: `cancelled:${b.uid}`, severity: "medium", kind: "booking_cancelled", person: p.key, who, detail: `the booking for ${paris} ${PLACE} was cancelled; their next action still names it`, fixBy: "steward", how: "act.md, Meeting, step 5: replace `next` with what is true now" });
		// A meeting whose hour passed, with nothing written from that day on: only the founder knows whether it was held.
		if (b.status !== "cancelled" && !p.followed && new Date(b.end) < now && !lines.some(l => l.slice(0, 10) >= day(when) && / (meeting|call) (talked|no_answer)/.test(l)))
			findings.push({ id: `held:${b.uid}`, severity: "medium", kind: "meeting_outcome_unknown", person: p.key, who, detail: `the meeting of ${paris} ${PLACE} has no line after it: held or not, and what was agreed`, fixBy: "founder", how: "his to say in chat, from today.md: their call card answered with what was said, else a read-only line there; never logged as held without a written proof (sweep.md, section 3)" });
	}
	return held;
}

/** The invariants of the chain, counted on the to-do and on the local files. Each broken one is a finding. */
async function reviewInvariants(todo, findings, sources, sendsBroken) {
	const today = todo.today, rows = todo.todo ?? [];
	// Late with a reason: the founder has them in today.md (a card or a question of today, or withheld by the holdout).
	const cards = readJson("cards.json", {});
	const who = r => plain(r.who);
	const named = r => cards[r.key]?.day === today;
	const inv = {};
	const add = (name, broken, checked) => { inv[name] = { broken: broken.length, checked }; return broken; };
	inv.every_send_has_its_line = { broken: sendsBroken.broken, checked: sendsBroken.checked };
	for (const r of add("short_list_has_a_brief", rows.filter(r => r.hasBrief === false), rows.length))
		findings.push({ id: `brief:${r.key}`, severity: "medium", kind: "no_brief", person: r.key, who: who(r), detail: `on the short list (${r.onTheList}) with no brief`, fixBy: "steward", how: "SKILL.md: read the person, research, one log with brief, facts and next" });
	for (const r of add("short_list_has_a_dated_next_action", rows.filter(r => r.next === "none"), rows.length))
		findings.push({ id: `next:${r.key}`, severity: "medium", kind: "no_next_action", person: r.key, who: who(r), detail: `on the short list (${r.onTheList}) with no next action; last done: ${String(r.lastDone).slice(0, 140)}`, fixBy: "steward", how: "SKILL.md, The next action; a closed conversation is `done` skipped only on the founder's word" });
	const deals = todo.openDeals ?? [];
	for (const d of add("open_proposal_has_a_next_step", deals.filter(d => d.nextStep === "none"), deals.length))
		findings.push({ id: `deal:${d.key}`, severity: "high", kind: "open_proposal_without_next_step", person: d.key, who: plain(d.who), detail: `${d.proposal}, sent ${d.sentOn}, ${d.daysSilent} days silent, no next step`, fixBy: "steward", how: "sweep.md, section 5: the proposal's follow-up ladder" });
	const limit = day(new Date(new Date(`${today}T12:00:00Z`).getTime() - 2 * 86400000));
	const planned = rows.filter(r => r.next !== "none");
	for (const r of add("no_next_action_two_days_late_without_a_reason", planned.filter(r => r.next.due < limit && !named(r)), planned.length))
		findings.push({ id: `late:${r.key}`, severity: "medium", kind: "late_without_a_reason", person: r.key, who: who(r), detail: `${r.next.channel} due ${r.next.due}, more than 2 days ago, and they are not on today's cards`, fixBy: "steward", how: "hourly.md: replace `next` with what is true now, or ask the founder (next.cjs --ask)" });
	// A draft counts as checked when create_draft kept its fact check (drafts.jsonl).
	try {
		const list = await gmail.api("/drafts?maxResults=50");
		const checked = new Set(readLines("drafts.jsonl").filter(d => d.factCheck).map(d => d.draftId));
		const drafts = await mapLimited(list.drafts ?? [], async d => {
			const full = await gmail.api(`/drafts/${d.id}?format=metadata&metadataHeaders=To&metadataHeaders=Subject`);
			return { id: d.id, to: gmail.outside(gmail.header(full.message, "To")), subject: gmail.header(full.message, "Subject") };
		});
		const waiting = drafts.filter(d => d.to.length);
		for (const d of add("every_draft_was_fact_checked", waiting.filter(d => !checked.has(d.id)), waiting.length))
			findings.push({ id: `draft:${d.id}`, severity: "medium", kind: "draft_unchecked", who: d.to.join(", "), detail: `draft ${d.id} "${d.subject}" holds no recorded fact check`, fixBy: "founder", how: "a draft nobody checked waits in Gmail: his to read there, send or delete (a text of ours is a card of today.md, drafted only at his go)" });
	} catch (e) { inv.every_draft_was_fact_checked = { broken: 0, checked: 0, unread: String(e.message).slice(0, 120) }; }
	// Whose a row is, the book knows: it lists what is broken under `broken`.
	inv.no_row_owned_by_nobody = { broken: (todo.broken?.items ?? []).filter(i => i.invariant === "not_an_owner").length, checked: rows.length };
	const outbox = crm.readOutbox();
	if (outbox.length) findings.push({ id: "outbox", severity: "high", kind: "outbox_not_empty", who: `${outbox.length} log(s)`, detail: outbox.map(o => `${o.what} (${o.tries} tries${o.refused ? ", refused by the pipeline" : ""}): ${o.lastError}`).join("; ").slice(0, 500), fixBy: outbox.every(o => o.refused) ? "founder" : "collector" });
	return inv;
}

async function review(since) {
	const findings = [], sources = {}, skip = readJson("not-sales.json", []);
	let gmailHeld = 0, bookingsHeld = 0;
	try { gmailHeld = (await reviewGmail(since, skip, findings, sources)).held; } catch (e) { sources.gmail = `NOT READ: ${String(e.message).slice(0, 200)}`; }
	try { bookingsHeld = await reviewBookings(since, findings, sources); } catch (e) { sources.calcom = `NOT READ: ${String(e.message).slice(0, 200)}`; }
	// The book fetches the recorded calls itself (a `calls` source): a line on whoever holds the call's number or email, else nothing kept.
	sources.calls = "not read here: the book takes the recorded calls itself";
	const lineMissing = findings.filter(f => f.id.startsWith("line:")).length;
	let invariants = {};
	try {
		const todo = await crm.ask();
		sources.pipeline = `read: ${todo.todo?.length ?? 0} rows on the to-do, ${(todo.openDeals ?? []).length} open proposals`;
		invariants = await reviewInvariants(todo, findings, sources, { broken: lineMissing + crm.readOutbox().length, checked: gmailHeld + bookingsHeld + lineMissing });
	} catch (e) { sources.pipeline = `NOT READ: ${String(e.message).slice(0, 200)}`; }
	// A finding tried twice without success stays with the founder.
	const attempts = readJson("attempts.json", {});
	for (const f of findings) { f.attempts = attempts[f.id] ?? 0; f.status = "open"; if (f.attempts >= MAX_ATTEMPTS && f.fixBy !== "founder") { f.fixBy = "founder"; f.detail += ` (tried ${f.attempts} times, left to the founder)`; } }
	findings.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || a.kind.localeCompare(b.kind));
	const broken = Object.values(invariants).reduce((n, i) => n + i.broken, 0);
	const out = { reviewedAt: new Date().toISOString(), since: since.toISOString(), sources, held: { mailLines: gmailHeld, bookingLines: bookingsHeld }, invariants: { broken, ...invariants }, counts: Object.fromEntries(["high", "medium", "low"].map(s => [s, findings.filter(f => f.severity === s).length])), findings };
	writeJson("findings.json", out);
	return out;
}

function summary(out) {
	const lines = [`REVIEW ${out.reviewedAt}: ${out.findings.length} findings (${out.counts.high} high, ${out.counts.medium} medium, ${out.counts.low} low); ${out.held.mailLines} mails and ${out.held.bookingLines} bookings already hold their line; invariants broken: ${out.invariants.broken}`];
	for (const [k, v] of Object.entries(out.sources)) lines.push(`  ${k}: ${v}`);
	for (const [k, v] of Object.entries(out.invariants)) if (k !== "broken") lines.push(`  invariant ${k}: ${v.unread ? `not checked (${v.unread})` : `${v.broken} broken of ${v.checked}`}`);
	for (const f of out.findings) lines.push(`  [${f.severity}] ${f.kind} · ${f.who} · ${f.detail} · fix by ${f.fixBy}${f.status !== "open" ? ` · ${f.status}` : ""}`);
	return lines.join("\n");
}

async function main() {
	const [cmd = "review", ...rest] = process.argv.slice(2);
	if (cmd === "review") {
		const i = rest.indexOf("--since");
		const since = i >= 0 ? new Date(rest[i + 1]) : new Date(Date.now() - WINDOW_HOURS * 3600000);
		if (Number.isNaN(since.getTime())) throw new Error("--since takes an ISO time");
		console.log(summary(await review(since)));
	} else if (cmd === "skip") {
		if (!rest[0] || !rest[1]) throw new Error('skip <address|@domain> "<why>"');
		const list = readJson("not-sales.json", []).filter(s => s.ref !== rest[0].toLowerCase());
		writeJson("not-sales.json", [...list, { ref: rest[0].toLowerCase(), why: rest[1], at: new Date().toISOString() }]);
		console.log(`skipped from now on: ${rest[0]}`);
	} else throw new Error("review | skip");
}

main().catch(e => { console.error(`review: ${e.message}`); process.exit(1); });
