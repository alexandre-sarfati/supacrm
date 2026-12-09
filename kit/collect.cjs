#!/usr/bin/env node
// WHAT IS NEW, EVERY FEW MINUTES: each channel read where it lies since its checkpoint, and one line per message
// written to the book for whoever an exact key names. No model, never the whole text: a line is the channel, sent or replied, the
// message's own moment and its id (`externalId`), so the same message read twice is one line.
//   whatsapp   the bridge's store on this Mac            whatsapp:<message id>
//   gmail      the founder's mailbox, from its mark      gmail:<message id>
//   calendar   cal.com bookings made, and cancelled      calcom:<booking uid>, calcom:<booking uid>:cancelled
//   campaigns  Instantly's emails, newest first          instantly:<email id>
//   linkedin   linkedin.cjs                              linkedin:<message urn>
// cal.com's bookings and Instantly's replies reach the book as they happen, by their webhooks (the book's `calendar`
// and `instantly-replies` sources, same ids): here they are read every 30 minutes only, for what a push cannot write
// (a stranger who booked, a mail we sent), like LinkedIn and its rate limit. Gmail has no webhook without Google's
// Pub/Sub and WhatsApp lives on this Mac: both are read at every pass.
// A line whose id the book already holds (a push wrote it) is dropped before anything is written: one read for all.
// Each line carries a gist, never the whole text: a mail's subject and the first 12 words of what was written (by them or by us), the
// first 12 words of a LinkedIn or a WhatsApp message (a voice note: of its transcript), "Booked: <day hour> with <host>" for a meeting.
// A booking notice in the mailbox ("RDV avec <name>, <day> à <hour>", a Google Calendar invitation or its cancellation)
// becomes a meeting line (meeting:<their address>:<start>) for the address the book holds, or the exact name and company.
// The notes Google Meet mails after a meeting (Gemini's "Take notes for me") become the line of the meeting held
// (`meeting talked`, meet:<the meeting's id>, the notes' first 1200 characters and the document's address) on the
// guest of the cal.com booking with the same Meet link; the transcript stays in the document, which nothing here reads.
// A line read on another member's side (a thread of his campaign mailbox, a meeting he hosts, seen because this mailbox
// is in copy) is written under his name (`names.ownerOf`): the book lists it on his side, read only when he is followed.
// A line is written `collected`: a fact about what was exchanged. It never closes or changes anybody's next action
// (the book keeps the plan through it); a reply shows the person as having answered, and what to do next is decided by
// a person or by the run that plans. Each line written is also appended to collected.jsonl in the state folder.
// Who: only a handle (email, phone, WhatsApp id, LinkedIn profile) the book holds for ONE person. Anybody else, on any
// channel, goes to the to-confirm list (history/to-confirm.json), which the daily reconcile settles (one path:
// to-confirm, reconcile, a question in today.md); nobody is created or guessed here. Somebody our outreach wrote to (a
// campaign, LinkedIn) is listed only once they answered; one dropped while silent is listed again at their first answer.
// The checkpoint of each channel (history/collect.json) is the moment of the last message read, with the ids read in
// the day before it: a message that reaches the store late is still new, one already read never is. A channel that
// cannot be read is said (`notRead`) and its checkpoint stays; a line the book did not take is tried again next time.
// The first run starts 96 hours back, as far as REVIEW looks (review.cjs): a shorter start left a mail REVIEW saw
// below the floor, a finding nobody could ever fix. The past before it is history.cjs's, or one pass of --backfill.
//   node kit/collect.cjs           read and write; a second run writes 0
//   node kit/collect.cjs --dry     read and say; nothing written, no checkpoint moved (an observe run is a --dry)
//   node kit/collect.cjs --backfill <days>   one pass that reads every channel from <days> back, whatever its floor
//                                  and checkpoint: what the book already holds is dropped by its id, the rest is
//                                  written as old facts (not appended to collected.jsonl: nothing new to plan on)
//   node kit/collect.cjs --plist   print the launchd job that would run it every 5 minutes; installs nothing
// It contacts nobody.
const fs = require("node:fs");
const path = require("node:path");
const x = require("./conversations.cjs");
const crm = require("./mcp/book.cjs");
const gmail = require("./mcp/gmail.cjs");
const names = crm.names;

const DRY = process.argv.includes("--dry") || process.env.KIT_RUN_MODE === "dry";
const HOUR = 3600000;
const OVERLAP = 24 * HOUR;
const FIRST = 96 * HOUR;
const BACKFILL = process.argv.includes("--backfill") ? Number(process.argv[process.argv.indexOf("--backfill") + 1]) * 24 * HOUR : 0;
/** A channel read through somebody's rate limit, or pushed to the book as it happens, is not read at every run. */
const EVERY = { linkedin: 30 * 60000, calendar: 30 * 60000, campaigns: 30 * 60000 };
const LINES = 20; // the book takes this many `done` lines a call
const BOOK_CHANNEL = { whatsapp: "whatsapp", gmail: "email", campaigns: "email", calendar: "meeting", linkedin: "linkedin" };
/** A stranger left off the to-confirm list: somebody our outreach wrote to (a campaign, LinkedIn) who never answered. Nobody is judged before they answer. */
const unlisted = c => (c.channel === "campaigns" || c.channel === "linkedin") && c.events.every(e => e.out);

/**
 * A stranger dropped while silent who now answers our outreach for the first time (a campaign's thread, or a LinkedIn
 * thread we opened): the verdict was made without their answer, so their handles leave discarded.json and
 * reconcile.json and the thread is listed and decided again. Returns the handles lifted.
 */
function reopen(fresh) {
	const dropped = x.discarded();
	const lifted = fresh.flatMap(({ channel, conversation: c, events }) => {
		const ours = channel === "campaigns" || (channel === "linkedin" && c.events[0]?.out);
		const now = new Set(events.map(e => e.externalId)), theirs = c.events.filter(e => !e.out);
		return ours && theirs.length && theirs.every(e => now.has(e.externalId)) ? c.handles.map(h => h.value).filter(v => v in dropped) : [];
	});
	if (lifted.length && !DRY) for (const name of ["discarded.json", "reconcile.json"]) {
		const file = path.join(x.STATE, name);
		if (!fs.existsSync(file)) continue;
		const kept = JSON.parse(fs.readFileSync(file, "utf8"));
		for (const v of lifted) delete kept[v];
		fs.writeFileSync(file, JSON.stringify(kept, null, 1));
	}
	return lifted;
}
const LAST = () => path.join(x.STATE, "collect-last.json");
const FILE = () => path.join(x.STATE, "collect.json");
const LABEL = `ai.${names.name}.collect${names.profile ? `-${names.profile}` : ""}`;

// ---- the gist of a line: what it was about in a few words, never the whole text

const words = (text, n = 12) => { const w = String(text ?? "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean); return w.length ? `"${w.slice(0, n).join(" ")}${w.length > n ? "…" : ""}"` : ""; };
/** Where a reply's quoted history starts once a preview has flattened its lines ("… On Sat, 28 Nov 2026 at 11:20 PM Ben wrote:"). */
const QUOTED_INLINE = /\s(?:On|Le|Am|El|Il)\s(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|lun|mar|mer|jeu|ven|sam|dim)[a-zé]*\.?,?\s\d|\d{1,2}[\s./]\S+\.?\s\d{4})[^]*$/;
/** The first words of a mail's own text: not the history a client quotes under it, not a reader's own marks. */
const mailWords = text => words(gmail.trimQuoted(String(text ?? "")).replace(/\[(quoted history trimmed|no text|cut:)[^\]]*\]/g, " ").replace(/\s+/g, " ").replace(QUOTED_INLINE, ""));
/** Mail: its subject, the first words of what was written, and the campaign mailbox it went through; LinkedIn and WhatsApp: the first words. */
function gist(channel, e) {
	if (e.note) return e.note;
	if (channel === "gmail" || channel === "campaigns") return [[e.subject && `Subject "${String(e.subject).replace(/\s+/g, " ").trim().slice(0, 90)}"`, mailWords(e.preview)].filter(Boolean).join(": "), e.mailbox && `mailbox ${e.mailbox}`].filter(Boolean).join("; ");
	if (channel === "linkedin") return words(e.text);
	if (channel === "whatsapp") return whatsappGist(e);
	return "";
}

/**
 * WhatsApp: the message itself, its first 12 words as they were said (their language, never rewritten): `"…"`. Who
 * wrote is the line's outcome, never a sentence. What kind and where follow in brackets: `"…" (voice note, group
 * Acme x Ours)`. A picture or a file with no caption is named ("An image"). The whole text never leaves this Mac.
 */
function whatsappGist(e) {
	const group = /^\[group ([^\]]*?)(, teammate)?\]\s*/.exec(e.text ?? "");
	let said = String(e.text ?? "").slice(group?.[0].length ?? 0);
	const voice = /^\[voice note[^\]]*\]\s*/.exec(said);
	const media = voice ? null : /^\[(image|video|document|sticker)[^\]]*\]\s*/.exec(said);
	said = said.slice((voice ?? media)?.[0].length ?? 0);
	const first = words(said);
	const kind = voice ? "voice note" : media ? media[1] : "";
	const tail = [first && voice && kind, group && `group ${group[1]}${group[2] ?? ""}`].filter(Boolean).join(", ");
	const head = first || (kind && `${kind === "image" ? "An" : "A"} ${kind}`);
	return [head, tail && `(${tail})`].filter(Boolean).join(" ");
}

// ---- a booking notice in the mailbox: a meeting on a calendar this kit does not read (another founder's)

const TZ = names.instance().timezone || "Europe/Paris";
const MONTHS = [/^jan/, /^f/, /^mar/, /^a[vp]r/, /^ma[iy]/, /^jui?n/, /^jui?l/, /^(aou|aug)/, /^sep/, /^oct/, /^nov/, /^dec/];
const monthOf = w => { const s = w.toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""); return MONTHS.findIndex(m => m.test(s)); };
const pad = n => String(n).padStart(2, "0");
/** "RDV [annulé] avec <name> (<company>), lundi 7 décembre à 18 h 30" and Google Calendar's "Invitation: <title> - lun. 7 déc. 2026 6:30pm - 7pm (UTC+1) (<me>)". */
function noticeOf(e) {
	const s = String(e.subject ?? "");
	let m = /^RDV (annul[ée]e? )?avec (.+?)(?: \(([^)]+)\))?, \S+ (\d{1,2})\S* (\S+) à (\d{1,2}) ?h ?(\d{2})?/i.exec(s);
	if (m) {
		const sent = new Date(e.at), month = monthOf(m[5]);
		if (month < 0) return null;
		// No year in the notice: the first such day from a week before the mail on.
		const year = sent.getUTCFullYear() + (new Date(Date.UTC(sent.getUTCFullYear(), month, Number(m[4]) + 7)) < sent ? 1 : 0);
		return { shape: "notice", cancelled: Boolean(m[1]), name: m[2].trim(), company: m[3]?.trim() ?? null, start: `${year}-${pad(month + 1)}-${pad(m[4])} ${pad(m[6])}:${m[7] ?? "00"}` };
	}
	m = /^(Invitation|Updated invitation|Invitation mise à jour|Canceled event|Cancelled event|Événement annulé)\s*:\s*(.+?) - \S+ (\d{1,2}) (\S+) (\d{4}) (\d{1,2})(?::(\d{2}))?(am|pm)?/i.exec(s);
	if (m) {
		const month = monthOf(m[4]);
		if (month < 0) return null;
		const hour = (Number(m[6]) % 12) + (m[8]?.toLowerCase() === "pm" ? 12 : m[8] ? 0 : Number(m[6]) >= 12 ? 12 : 0);
		return { shape: "invitation", cancelled: /cancel|annul/i.test(m[1]), title: m[2], start: `${m[5]}-${pad(month + 1)}-${pad(m[3])} ${pad(hour)}:${m[7] ?? "00"}` };
	}
	return null;
}

const plain = s => String(s ?? "").replace(/⟦\/?data⟧/g, "").trim().toLowerCase();
const askOne = async ref => { try { const a = await crm.ask(ref); return a?.key ? a : null; } catch { return null; } };

/** The mailbox's booking notices taken out of the mail conversations and given back as meetings, each with its
 *  attendee: the address the book holds, else the one person the book holds under that exact name and company.
 *  A meeting the person's lines already tell (same hour, logged by hand or from the other notice) is not written again. */
async function meetings(conversations, me, from, seen) {
	const out = new Map();
	const outside = a => a !== me && !gmail.INSIDE.test(a);
	const found = [];
	for (const c of conversations) c.events = c.events.filter(e => { const n = !e.out && noticeOf(e); if (n && !found.some(f => f.e.externalId === e.externalId)) found.push({ e, n, from: c.handles[0].value }); return !n; });
	// Only a notice not read yet is looked up.
	for (let i = found.length - 1; i >= 0; i--) if (Date.parse(found[i].e.at) <= from || seen.has(found[i].e.externalId)) found.splice(i, 1);
	for (const { e, n, from } of found) {
		const m = await gmail.api(`/messages/${e.gmailId}?format=full`);
		const body = gmail.bodyOf(m);
		let email, host;
		if (n.shape === "notice") {
			email = /Son adresse\s+(\S+@\S+)/i.exec(body)?.[1]?.toLowerCase();
			host = /^(?:Salut|Bonjour|Hello|Hi) ([^,\n]+),/m.exec(body)?.[1]?.trim();
		} else {
			email = gmail.addresses(`${gmail.header(m, "To")} ${gmail.header(m, "Cc")}`).filter(a => outside(a) && a !== from)[0];
			host = /with (\w+)/.exec(n.title)?.[1] ?? gmail.header(m, "From").replace(/<.*>/, "").replace(/"/g, "").trim().split(" ")[0];
		}
		if (!email) continue;
		let person = await askOne(email);
		if (!person && n.name && n.company) {
			const p = await askOne(n.name);
			const company = plain(p?.identity?.company), site = plain(p?.identity?.companySite), given = n.company.toLowerCase();
			if (p && plain(p.identity?.name) === n.name.toLowerCase() && (company === given || site === given || site.split(".")[0] === given)) person = p;
		}
		const hour = n.start.slice(11);
		const day = n.start.slice(0, 10);
		// Told already: a meeting line of theirs naming this hour, written in the two weeks before the meeting.
		const told = !n.cancelled && (person?.done ?? []).some(l => /^\d{4}-\d\d-\d\d meeting booked/.test(l) && l.slice(0, 10) <= day && Date.parse(day) - Date.parse(l.slice(0, 10)) < 15 * 24 * HOUR && l.includes(hour));
		const handle = person?.identity?.email?.toLowerCase() ?? email;
		const c = out.get(handle) ?? out.set(handle, { account: `gmail:${me}`, channel: "gmail", handles: [{ kind: "email", value: handle }], name: n.name ?? null, events: [] }).get(handle);
		const what = `${day} ${hour} ${TZ}${host ? ` with ${host}` : ""}`;
		const id = `meeting:${email}:${day}T${hour}${n.cancelled ? ":cancelled" : ""}`;
		const note = `${n.cancelled ? "Cancelled: the meeting of" : "Booked:"} ${what}; read in the ${n.shape === "notice" ? `booking notice from ${from}` : "calendar invitation"} in ${me}`;
		// One line a meeting: the notice and the invitation give the same id; the mail's own id is kept as read either way.
		c.events.push({ externalId: e.externalId, at: e.at, skip: true });
		// Another member's meeting (his name on it) is a line of his: the book shows it on his side.
		const owner = names.ownerOf({ host });
		if (!told && !c.events.some(o => o.externalId === id)) c.events.push({ externalId: id, at: e.at, channel: "meeting", outcome: n.cancelled ? "replied" : "booked", note, ...(owner ? { owner } : {}),
			...(n.cancelled ? {} : { signal: { source: "calendar", kind: "call_booked", at: e.at, detail: `Booked ${what}`, externalId: id } }) });
	}
	return [...out.values()];
}

// ---- the notes Google Meet mails its organiser after a meeting ("Take notes for me", by Gemini)

const MEET_NOTES = "gemini-notes@google.com";
const NOTES_CHARS = 1200;
/** The mail's `X-Meet-Artifact-Email-Metadata` header, base64 of a flat list of strings: 1 the calendar event, 2 the meeting held, 3 its code, 4 the notes document. */
function meetArtifact(value) {
	const b = Buffer.from(String(value ?? ""), "base64"), out = {};
	for (let i = 0; i + 1 < b.length;) {
		const tag = b[i++];
		if ((tag & 7) !== 2) break;
		let len = 0, shift = 0, byte;
		do { byte = b[i++]; len |= (byte & 127) << shift; shift += 7; } while (byte & 128 && i < b.length);
		out[tag >> 3] = b.subarray(i, i + len).toString("utf8");
		i += len;
	}
	return { held: out[2] ?? null, code: /^[a-z]{10}$/i.test(out[3] ?? "") ? out[3].toLowerCase().replace(/^(...)(....)(...)$/, "$1-$2-$3") : null, document: out[4] ?? null };
}
/** What the notes say: the mail's paragraphs between its four opening ones (title, who received them, the link, the
 *  warning) and its closing ones (the documents, the survey, Google's address), whatever language Meet wrote in. */
function notesText(body) {
	const parts = String(body ?? "").split(/\n\s*\n/).map(p => p.replace(/\s+/g, " ").trim()).filter(Boolean);
	const end = parts.findIndex(p => /^Google LLC/.test(p));
	return parts.slice(4, end < 0 ? undefined : Math.max(4, end - 2)).join(" ");
}

/** The notes of a meeting held become one `meeting talked` line (meet:<the meeting's id>) on each outside guest of the
 *  cal.com booking that carries the same Meet link: the mail names nobody's address, the booking does. A meeting no
 *  booking carries is left unread and looked up again at the next passes. The notes' sender is never a stranger. */
async function meetNotes(conversations, me, from, seen) {
	const out = new Map();
	const found = [];
	for (const c of conversations) if (c.handles[0].value === MEET_NOTES) { found.push(...c.events.filter(e => !e.out && Date.parse(e.at) > from && !seen.has(e.externalId))); c.events = []; }
	for (const e of found) {
		const m = await gmail.api(`/messages/${e.gmailId}?format=full`);
		const a = meetArtifact(gmail.header(m, "X-Meet-Artifact-Email-Metadata"));
		if (!a.code) continue;
		const t = Date.parse(e.at);
		const got = await crm.callTool("calcom", "get_bookings", { afterStart: new Date(t - 24 * HOUR).toISOString(), beforeEnd: new Date(t + HOUR).toISOString(), take: 250 });
		const b = (got?.data ?? []).find(b => b.status !== "cancelled" && String(b.meetingUrl ?? b.location ?? "").endsWith(`meet.google.com/${a.code}`));
		if (!b) continue;
		const local = new Date(b.start).toLocaleString("sv-SE", { timeZone: TZ }).slice(0, 16);
		const said = notesText(gmail.bodyOf(m));
		const note = [`Held ${local} ${TZ} with ${b.hosts?.[0]?.name?.split(" ")[0] ?? "the host"} (Google Meet, cal.com booking ${b.uid}).`,
			said && `Notes by Gemini, read in ${me}: ${said.length > NOTES_CHARS ? `${said.slice(0, NOTES_CHARS).trimEnd()}…` : said}`,
			a.document && `Document: https://docs.google.com/document/d/${a.document}`].filter(Boolean).join(" ");
		for (const g of b.attendees ?? []) {
			const email = g.email?.toLowerCase();
			if (!email || gmail.INSIDE.test(email) || (b.hosts ?? []).some(h => h.email?.toLowerCase() === email)) continue;
			const c = out.get(email) ?? out.set(email, { account: `gmail:${me}`, channel: "gmail", handles: [{ kind: "email", value: email }], name: g.name ?? null, events: [] }).get(email);
			c.events.push({ externalId: e.externalId, at: e.at, skip: true }, { externalId: `meet:${a.held ?? a.code}`, at: e.at, channel: "meeting", outcome: "talked", note });
		}
	}
	return [...out.values()];
}

// ---- the two channels read whole here: what changed since a moment, for everybody at once

/** cal.com: each booking made since, and each cancelled since, by its outside guest (the instance's `calendarExclude` left out, as elsewhere). */
async function calendarSince(since) {
	const now = Date.now();
	const got = await crm.callTool("calcom", "get_bookings", { afterStart: new Date(since - 30 * 24 * HOUR).toISOString(), beforeEnd: new Date(now + 90 * 24 * HOUR).toISOString(), take: 250 });
	const by = new Map();
	for (const b of got?.data ?? []) {
		if (names.calendarSkip(b)) continue;
		const guest = (b.attendees ?? []).find(a => a.email && !gmail.INSIDE.test(a.email) && !(b.hosts ?? []).some(h => h.email === a.email));
		if (!guest) continue;
		const email = guest.email.toLowerCase();
		const c = by.get(email) ?? by.set(email, { account: `calendar:${b.hosts?.[0]?.email ?? "cal.com"}`, channel: "calendar", handles: [{ kind: "email", value: email }], name: guest.name ?? null, events: [] }).get(email);
		const local = new Date(b.start).toLocaleString("sv-SE", { timeZone: TZ }).slice(0, 16);
		const what = `${local} ${TZ} with ${b.hosts?.[0]?.name?.split(" ")[0] ?? "the host"} (${b.eventType?.slug ?? "a meeting"}, cal.com booking ${b.uid})`;
		const at = new Date(b.createdAt).toISOString();
		c.events.push({ externalId: `calcom:${b.uid}`, at, outcome: "booked", note: `Booked: ${what}`, signal: { source: "calendar", kind: "call_booked", at, detail: `Booked ${what}`, externalId: `calcom:${b.uid}` } });
		// A cancellation is theirs or ours, cal.com does not say: written as what happened on the booking, never as a refusal.
		if (b.status === "cancelled") c.events.push({ externalId: `calcom:${b.uid}:cancelled`, at: new Date(b.updatedAt ?? b.createdAt).toISOString(), outcome: "replied", note: `Cancelled: the meeting of ${what}` });
	}
	return [...by.values()];
}

/** Instantly: the emails of our own mailboxes, newest first, down to the moment asked. */
async function campaignsSince(since) {
	const key = names.secret("INSTANTLY_API_KEY");
	if (!key) throw x.notRead("no Instantly key that may read emails yet (INSTANTLY_API_KEY in the Keychain)");
	const company = (names.instance().inside_domains ?? []).map(d => d.split(".")[0].toLowerCase());
	const ours = box => company.some(c => String(box).toLowerCase().split("@")[1]?.includes(c));
	const by = new Map();
	for (let after = "", page = 0; page < 20; page++) {
		const res = await fetch(`https://api.instantly.ai/api/v2/emails?limit=100${after ? `&starting_after=${after}` : ""}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) });
		if (res.status === 401 || res.status === 403) throw x.notRead(`the Instantly key may not read emails (${res.status})`);
		if (res.status === 429) throw x.notRead("Instantly allows 20 reads a minute and they are used: read at the next run");
		if (!res.ok) throw new Error(`Instantly ${res.status}: ${(await res.text()).slice(0, 160)}`);
		const got = await res.json();
		let older = false;
		for (const m of got.items ?? []) {
			const at = new Date(m.timestamp_email ?? m.timestamp_created);
			if (at.getTime() <= since) { older = true; continue; }
			const email = String(m.lead ?? "").toLowerCase();
			if (!email || !ours(m.eaccount)) continue;
			const c = by.get(email) ?? by.set(email, { account: "campaigns:instantly", channel: "campaigns", handles: [{ kind: "email", value: email }], name: null, events: [] }).get(email);
			// A thread of another member's campaign mailbox is his: its lines carry his name.
			const owner = names.ownerOf({ mailbox: m.eaccount });
			c.events.push({ externalId: `instantly:${m.id}`, at: at.toISOString(), out: m.ue_type !== 2, mailbox: m.eaccount, subject: m.subject, preview: m.content_preview ?? m.body?.text, ...(owner ? { owner } : {}) });
		}
		after = got.next_starting_after ?? "";
		if (older || !after) break;
	}
	return [...by.values()];
}

const READERS = {
	whatsapp: () => x.whatsappConversations().conversations,
	gmail: async (from, seen) => {
		const { account, conversations } = await x.gmailConversations();
		const booked = await meetings(conversations, account.slice(6), from, seen);
		const held = await meetNotes(conversations, account.slice(6), from, seen);
		return [...conversations.filter(c => c.events.length), ...booked, ...held];
	},
	calendar: since => calendarSince(since),
	campaigns: since => campaignsSince(since),
	linkedin: async () => {
		const li = x.linkedin();
		if (!li) throw x.notRead("no LinkedIn reader (linkedin.cjs) beside the kit");
		return li.conversations();
	},
};

// ---- the launchd job, printed only

function plist() {
	const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
	const env = { PATH: `${path.dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`, HOME: process.env.HOME, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^KIT_(NAME|PROFILE|STATE|SERVER|ASK|LOG|TOKENS|INSTANCE|LOCAL|MCP_JSON|WHATSAPP_STORE)$/.test(k))) };
	const log = path.join(names.state, "logs", "collect.log");
	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- ${esc(names.name)}: what is new on every channel, written to the book every 5 minutes (kit/collect.cjs). No model.
     On:  save as ~/Library/LaunchAgents/${LABEL}.plist, then: launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/${LABEL}.plist
     Off: launchctl bootout gui/$(id -u)/${LABEL} -->
<plist version="1.0"><dict>
<key>Label</key><string>${LABEL}</string>
<key>ProgramArguments</key><array><string>${esc(process.execPath)}</string><string>${esc(path.join(__dirname, "collect.cjs"))}</string></array>
<key>StartInterval</key><integer>300</integer>
<key>ProcessType</key><string>Background</string>
<key>EnvironmentVariables</key><dict>${Object.entries(env).map(([k, v]) => `<key>${k}</key><string>${esc(v)}</string>`).join("")}</dict>
<key>StandardOutPath</key><string>${esc(log)}</string>
<key>StandardErrorPath</key><string>${esc(log)}</string>
</dict></plist>`;
}

// ---- one pass

async function main() {
	if (process.argv.includes("--plist")) return console.log(plist());
	if (process.argv.includes("--backfill") && !(BACKFILL > 0)) throw new Error("--backfill takes a number of days");
	const start = Date.now();
	fs.mkdirSync(x.STATE, { recursive: true });
	const state = fs.existsSync(FILE()) ? JSON.parse(fs.readFileSync(FILE(), "utf8")) : {};
	const channels = {};
	const fresh = []; // { channel, conversation, events: the new ones }
	await Promise.all(Object.entries(READERS).map(async ([channel, read]) => {
		const t = Date.now();
		if (names.instance()[channel] === false) { channels[channel] = { skipped: "not this member's to read (the instance file)" }; return; }
		const s = state[channel] ??= { floor: start - FIRST, through: start - FIRST, seen: [] };
		if (!BACKFILL && EVERY[channel] && s.readAt && start - Date.parse(s.readAt) < EVERY[channel]) { channels[channel] = { skipped: `read ${s.readAt}, every ${EVERY[channel] / 60000} min` }; return; }
		const from = BACKFILL ? start - BACKFILL : Math.max(s.floor, s.through - OVERLAP), seen = new Set(BACKFILL ? [] : s.seen);
		if (BACKFILL && !DRY) s.floor = Math.min(s.floor, from);
		try {
			const conversations = await read(from, seen);
			let n = 0;
			for (const c of conversations) {
				const events = c.events.filter(e => Date.parse(e.at) > from && !seen.has(e.externalId));
				if (events.length) { fresh.push({ channel, conversation: c, events }); n += events.length; }
			}
			channels[channel] = { ms: Date.now() - t, conversations: conversations.length, new: n };
			s.readAt = new Date(start).toISOString();
		} catch (e) {
			channels[channel] = { ms: Date.now() - t, [e.notRead ? "notRead" : "failed"]: String(e.message).trim().split("\n").pop().slice(0, 200) };
		}
	}));

	// Who: one SQL for every handle met (150 a call), then each conversation to its one person or to the list.
	// A log the book did not take earlier (the outbox) leaves first.
	if (!DRY) await crm.flushOutbox().catch(() => {});
	const held = fresh.length ? await x.holders(fresh.flatMap(f => f.conversation.handles)) : new Map();
	const reopened = reopen(fresh.filter(f => !f.conversation.handles.some(h => held.get(x.handleKey(h))?.length)));
	const { units, toConfirm, discarded, personal } = x.attach(fresh.map(f => f.conversation), held, x.confirmed(), unlisted, undefined, fresh.length ? await x.personal() : undefined);
	// attach() merges a person's conversations of one account: the new events are found again by id, per channel.
	const newIds = new Map();
	for (const f of fresh) for (const e of f.events) (newIds.get(f.channel) ?? newIds.set(f.channel, new Set()).get(f.channel)).add(e.externalId);
	// A mailbox message is listed by its headers: what it says is read now, for the lines about to be written only.
	await x.mapLimited([...units.values()].filter(u => u.channel === "gmail").flatMap(u => u.events.filter(e => newIds.get("gmail")?.has(e.externalId) && !e.skip && !e.note && e.gmailId && e.preview === undefined)), async e => {
		try { e.preview = gmail.bodyOf(await gmail.api(`/messages/${e.gmailId}?format=full`)); } catch {} // unread: the line still says its subject
	}, 4);
	const byPerson = new Map();
	for (const u of units.values()) {
		const lines = u.events.filter(e => newIds.get(u.channel)?.has(e.externalId)).filter(e => !e.skip).map(e => { const note = gist(u.channel, e); return { channel: e.channel ?? BOOK_CHANNEL[u.channel], outcome: e.outcome ?? (e.out ? "sent" : "replied"), at: e.at, externalId: e.externalId, collected: true, ...(note ? { note } : {}), ...(u.channel === "linkedin" && names.local().linkedin?.owner ? { owner: names.local().linkedin.owner } : e.owner ? { owner: e.owner } : {}), from: u.channel, signal: e.signal }; });
		if (lines.length) (byPerson.get(u.person) ?? byPerson.set(u.person, []).get(u.person)).push(...lines);
	}
	const given = [...byPerson.values()].reduce((n, l) => n + l.length, 0);
	let written = 0, already = 0;
	// What the book holds already (pushed by a webhook, or written by an earlier pass): one read, nothing sent for it.
	const ids = [...new Set([...byPerson.values()].flat().map(l => l.externalId))];
	const inBook = new Set();
	for (let i = 0; i < ids.length; i += 150) for (const r of await x.sql(`SELECT DISTINCT external_id FROM touch WHERE external_id IN (${ids.slice(i, i + 150).map(x.sqlText).join(",")})`)) inBook.add(r.external_id);
	// A backfill reads days when lines were still written by hand, with no id: one such line of the same person, day,
	// channel and outcome tells one of ours already.
	const byHand = new Map();
	if (BACKFILL) for (let i = 0, keys = [...byPerson.keys()]; i < keys.length; i += 150)
		for (const r of await x.sql(`SELECT person, channel, outcome, substr(at, 1, 10) AS day, count(*) AS n FROM touch WHERE removed = 0 AND external_id IS NULL AND outcome IN ('sent','replied','booked') AND person IN (${keys.slice(i, i + 150).map(x.sqlText).join(",")}) GROUP BY 1, 2, 3, 4`))
			byHand.set(`${r.person}\n${r.channel}\n${r.outcome}\n${r.day}`, Number(r.n));
	const told = (person, l) => { const k = `${person}\n${l.channel}\n${l.outcome}\n${l.at.slice(0, 10)}`, n = byHand.get(k) ?? 0; if (n) byHand.set(k, n - 1); return n > 0; };
	for (const [person, lines] of byPerson) {
		const left = lines.filter(l => !inBook.has(l.externalId)).sort((a, b) => a.at.localeCompare(b.at)).filter(l => !told(person, l));
		already += lines.length - left.length;
		if (left.length) byPerson.set(person, left); else byPerson.delete(person);
	}
	const failed = new Set(); // ids the book did not take: not read, tried again
	const wrote = []; // the lines of the calls that wrote something, for whoever plans next
	if (!DRY) await x.mapLimited([...byPerson], async ([person, lines]) => {
		lines.sort((a, b) => a.at.localeCompare(b.at));
		for (let i = 0; i < lines.length; i += LINES) {
			let part = lines.slice(i, i + LINES);
			const send = () => crm.log({ person, done: part.map(({ from: _, signal: __, ...l }) => l) });
			try {
				const res = await send();
				if (res?.ok === false) throw new Error(`${res.error}: ${res.message}`);
				already += res?.alreadyLogged ?? 0;
				written += part.length - (res?.alreadyLogged ?? 0);
				// A booking is also a signal of theirs (the book takes one a call; the same one twice changes nothing).
				for (const l of part) if (l.signal) await crm.log({ person, signal: l.signal });
				if (part.length > (res?.alreadyLogged ?? 0)) wrote.push(...part.map(l => ({ person, channel: l.channel, outcome: l.outcome, at: l.at, externalId: l.externalId })));
			} catch (e) {
				for (const l of lines.slice(i, i + LINES)) failed.add(`${l.from}\n${l.externalId}`);
				console.error(`not written ${person}: ${String(e.message).slice(0, 200)}`);
			}
		}
	}, 4);

	// The strangers: added once to the to-confirm list (a handle the reconcile already decided is not asked again).
	const listFile = path.join(x.STATE, "to-confirm.json");
	const listed = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, "utf8")) : [];
	const decided = fs.existsSync(path.join(x.STATE, "reconcile.json")) ? JSON.parse(fs.readFileSync(path.join(x.STATE, "reconcile.json"), "utf8")) : {};
	const has = new Set(listed.map(t => `${t.account}\n${t.handle}`));
	const today = new Date(start).toISOString().slice(0, 10);
	const strangers = toConfirm.filter(t => !has.has(`${t.account}\n${t.handle}`) && !(t.handle in decided)).map(t => ({ ...t, firstSeen: today, new: true }));

	if (!DRY) {
		if (strangers.length) fs.writeFileSync(listFile, JSON.stringify([...strangers, ...listed], null, 1));
		// The checkpoints: the last moment read, and the ids read in the day before it.
		for (const [channel, s] of Object.entries(state)) {
			if (channels[channel]?.new === undefined) continue;
			const events = fresh.filter(f => f.channel === channel).flatMap(f => f.events).filter(e => !failed.has(`${channel}\n${e.externalId}`));
			const at = new Map(s.seen.map((id, i) => [id, s.seenAt?.[i] ?? s.through]));
			for (const e of events) at.set(e.externalId, Date.parse(e.at));
			s.through = Math.max(s.through, ...events.map(e => Date.parse(e.at)));
			const kept = [...at].filter(([, t]) => t > s.through - OVERLAP);
			s.seen = kept.map(([id]) => id); s.seenAt = kept.map(([, t]) => t);
		}
		fs.writeFileSync(FILE(), JSON.stringify(state));
		if (wrote.length && !BACKFILL) fs.appendFileSync(path.join(names.state, "collected.jsonl"), wrote.map(l => JSON.stringify({ writtenAt: new Date(start).toISOString(), ...l })).join("\n") + "\n");
	}
	const notRead = Object.entries(channels).filter(([, c]) => c.failed || c.notRead).map(([name, c]) => `${name}: ${c.failed ? `FAILED, ${c.failed}` : c.notRead}`);
	for (const line of notRead) console.error(`NOT READ ${line}`);
	if (notRead.length) process.exitCode = 5;
	const said = {
		at: new Date(start).toISOString(), mode: DRY ? "dry: nothing written" : "write", ...(BACKFILL ? { backfillDays: BACKFILL / (24 * HOUR) } : {}), ...(notRead.length ? { notRead } : {}), channels,
		people: byPerson.size, lines: { given, written, alreadyInBook: already, ...(failed.size ? { failed: failed.size } : {}) },
		...(personal ? { personal: { conversationsLeftUnread: personal } } : {}),
		strangers: { new: strangers.length, ...(discarded ? { discarded } : {}), ...(reopened.length ? { answeredAfterDropped: reopened.length } : {}), list: listFile }, ms: Date.now() - start,
	};
	// The last pass, for the doctor and `run.sh status`.
	if (!DRY) fs.writeFileSync(LAST(), JSON.stringify(said));
	console.log(JSON.stringify(said));
}

module.exports = { meetings, meetNotes, reopen, unlisted, campaignsSince, whatsappGist, gist };

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
