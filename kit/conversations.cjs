// The conversations of the founder's channels, one shape for all: `{ account, channel, handles, name, events, fill? }`,
// events oldest first `{ externalId, at, out, text }` (`fill(events)` loads the text of the events that need it).
// Shared by the past once (history.cjs), the read on use (fresh.cjs), the collector (collect.cjs) and the brief (brief.cjs):
//   whatsapp   the bridge's sqlite on this Mac, read-only; a person's direct chat under their phone AND their
//              WhatsApp internal ids (LIDs), and the groups made for one customer
//   gmail      the founder's mailbox: metadata kept in the state folder, brought up to date from a mark (history.list),
//              the text read only for what the brief needs
//   calendar   cal.com bookings by attendee email (the instance's `calendarExclude` left out)
//   calls      the book's own `call` table: the calls lined on the person (the book takes them from the call tool and the recorders)
//   campaigns  Instantly's emails by lead, once a key that may read emails is set (INSTANTLY_API_KEY in the Keychain, names.cjs `secret`)
//   linkedin   linkedin.cjs beside this file, when it is there
// Who: only a handle (email, phone, WhatsApp id, LinkedIn profile) the book holds for ONE person attaches.
// The checkpoint: one per person and account, the last message read, with how many were read and from when. Nothing
// is summarised: what was said is read raw at use (the brief), never from a stored summary.
// Message text never goes to the book.
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const crm = require("./mcp/book.cjs");
const gmail = require("./mcp/gmail.cjs");
const names = crm.names;

const MONTHS = 12;
const STATE = path.join(names.state, "history");
const mask = n => n.replace(/\d(?=\d{2})/g, "•");
const iso = t => new Date(t).toISOString();

/** A channel that cannot be read now, and why: said, never a failure. */
const notRead = why => Object.assign(new Error(why), { notRead: true });

/** `fn` on each item, `width` at a time; its answers in the items' order. */
async function mapLimited(items, fn, width = 4) {
	const out = new Array(items.length);
	let next = 0;
	await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } }));
	return out;
}

// ---- WhatsApp: the bridge's store, read-only

/** The bridge's store: KIT_WHATSAPP_STORE, else the local file's `whatsapp.store`, else beside the `whatsapp` MCP server's directory in the MCP config. */
function whatsappStore() {
	const set = process.env.KIT_WHATSAPP_STORE || names.local().whatsapp?.store;
	if (set) return set.replace(/^~(?=\/)/, process.env.HOME);
	const s = JSON.parse(fs.readFileSync(names.mcpJson(), "utf8")).mcpServers?.whatsapp;
	const dir = s?.args?.[s.args.indexOf("--directory") + 1];
	if (!dir) throw new Error("no `whatsapp` server with --directory in the MCP config: set `whatsapp.store` in the local file (~/.gtmsync/instance.json) to the bridge's store folder");
	return path.join(dir, "..", "whatsapp-bridge", "store");
}

/** When the bridge last wrote its copy of the messages. */
const whatsappCopyAt = () => new Date(Math.max(...["messages.db", "messages.db-wal"].map(f => { try { return fs.statSync(path.join(whatsappStore(), f)).mtimeMs; } catch { return 0; } }))).toISOString();

/**
 * Every direct chat, one per person: WhatsApp files a person's messages under their phone or under an internal id
 * (LID), joined here by the bridge's map, so a conversation holds both handles (`phone`, `whatsapp` = the LID).
 * And each group made for one customer ("<name> and <Company>": named with the company, three outside members at most),
 * given to its outside members: what a teammate wrote there counts as ours. A teammate is who writes in three such
 * groups or more, and every number the instance file lists for a member (`phones`); the founder's number and the team's never stand for a counterpart. Broadcasts and other groups are left out.
 */
function whatsappConversations() {
	const dir = whatsappStore();
	const open = f => new DatabaseSync(path.join(dir, f), { readOnly: true });
	const session = open("whatsapp.db");
	const map = session.prepare("SELECT lid, pn FROM whatsmeow_lid_map").all();
	const lidToPn = new Map(map.map(r => [r.lid, r.pn]));
	const lidsOf = new Map();
	for (const r of map) (lidsOf.get(r.pn) ?? lidsOf.set(r.pn, []).get(r.pn)).push(r.lid);
	const own = String(session.prepare("SELECT jid FROM whatsmeow_device LIMIT 1").get()?.jid ?? "").split(/[@:.]/)[0];
	session.close();
	if (!own) throw new Error("the WhatsApp bridge holds no linked device");
	const pnOf = jid => { const user = String(jid).split(/[@:]/)[0]; return String(jid).endsWith("@lid") ? lidToPn.get(user) : lidToPn.get(user) ?? (/^\d{8,15}$/.test(user) ? user : undefined); };
	const db = open("messages.db");
	db.exec(`ATTACH DATABASE 'file:${path.join(dir, "transcripts.db")}?mode=ro' AS t`);
	const rows = db.prepare(`SELECT m.id, m.chat_jid, m.sender, m.content, m.is_from_me, m.media_type, m.filename, CAST(strftime('%s', m.timestamp) AS INTEGER) AS ts, tr.text AS transcript
		FROM messages m LEFT JOIN t.transcripts tr ON tr.message_id = m.id AND tr.chat_jid = m.chat_jid
		WHERE m.chat_jid LIKE '%@s.whatsapp.net' OR m.chat_jid LIKE '%@lid' OR m.chat_jid LIKE '%@g.us' ORDER BY ts, m.rowid`).all();
	const chatNames = new Map(db.prepare("SELECT jid, name FROM chats").all().map(r => [r.jid, r.name]));
	db.close();
	// The groups made for one customer, and who writes in them.
	// The company's names: the first label of each inside domain (acme.example).
	const company = (names.instance().inside_domains ?? []).map(d => d.split(".")[0].toLowerCase());
	const forOne = new Map();
	for (const r of rows) {
		if (!r.chat_jid.endsWith("@g.us") || r.is_from_me) continue;
		const name = String(chatNames.get(r.chat_jid) ?? "").toLowerCase();
		if (!company.some(c => name.includes(c)) || !/(\s(et|and|x|\+|&)\s)/.test(name)) continue;
		(forOne.get(r.chat_jid) ?? forOne.set(r.chat_jid, new Set()).get(r.chat_jid)).add(pnOf(r.sender) ?? `lid:${String(r.sender).split("@")[0]}`);
	}
	const seen = new Map();
	for (const members of forOne.values()) for (const m of members) seen.set(m, (seen.get(m) ?? 0) + 1);
	const team = new Set([own, ...names.team().map(h => h.slice(1)), ...[...seen].filter(([, n]) => n >= 3).map(([m]) => m)]);
	const outsideOf = new Map([...forOne].map(([jid, members]) => [jid, [...members].filter(m => !team.has(m))]).filter(([, o]) => o.length >= 1 && o.length <= 3));
	const account = `whatsapp:+${own}`;
	const by = new Map();
	// One person: `+<phone>` with the phone and every LID the map gives it, else `lid:<id>` with that LID alone.
	const handlesOf = key => key.startsWith("lid:") ? [{ kind: "whatsapp", value: key.slice(4) }]
		: [{ kind: "phone", value: key }, ...(lidsOf.get(key.slice(1)) ?? []).map(l => ({ kind: "whatsapp", value: l }))];
	const add = (key, name, e) => {
		const c = by.get(key) ?? by.set(key, { account, channel: "whatsapp", handles: handlesOf(key), name, events: [] }).get(key);
		c.events.push(e);
	};
	for (const r of rows) {
		const text = r.media_type === "audio" ? (r.transcript != null ? `[voice note] ${r.transcript}` : "[voice note, not transcribed]") : `${r.media_type ? `[${r.media_type}${r.filename ? ` ${r.filename}` : ""}] ` : ""}${r.content ?? ""}`;
		const e = { externalId: `whatsapp:${r.id}`, at: new Date(r.ts * 1000).toISOString(), text: text.trim() };
		if (r.chat_jid.endsWith("@g.us")) {
			const outside = outsideOf.get(r.chat_jid);
			if (!outside) continue;
			const from = r.is_from_me ? own : pnOf(r.sender) ?? `lid:${String(r.sender).split("@")[0]}`;
			const group = chatNames.get(r.chat_jid);
			for (const m of outside) add(m.startsWith("lid:") ? m : `+${m}`, group, { ...e, out: team.has(from), text: `[group ${group}${team.has(from) && from !== own ? ", teammate" : ""}] ${e.text}` });
			continue;
		}
		const pn = pnOf(r.chat_jid);
		if (pn && team.has(pn)) continue;
		add(pn ? `+${pn}` : `lid:${r.chat_jid.split("@")[0]}`, chatNames.get(r.chat_jid) || null, { ...e, out: !!r.is_from_me });
	}
	for (const c of by.values()) c.events.sort((a, b) => a.at.localeCompare(b.at));
	return { account, conversations: [...by.values()], team: team.size - 1, groups: outsideOf.size };
}

// ---- Gmail: the founder's own mailbox, 12 months, his own address only. gmail.cjs waits out the per-minute quota.

const BULK = m => ["List-Unsubscribe", "List-Id"].some(h => gmail.header(m, h)) || /bulk|list|junk/i.test(gmail.header(m, "Precedence")) || /auto-/i.test(gmail.header(m, "Auto-Submitted"));
const ROBOT = /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounces?)[@+.-]/i;
const NOT_MAIL = ["DRAFT", "CHAT", "SPAM", "TRASH"];

/**
 * Every message of the last months as metadata, kept in the state folder: a message is fetched once. The mailbox's
 * mark (its historyId, kept beside) says where the last read stopped: only what was added since is asked for
 * (history.list, 2 units). No mark, or one Gmail no longer keeps (404 after a week or more): the whole window is listed.
 */
async function gmailMessages() {
	fs.mkdirSync(STATE, { recursive: true });
	const cacheFile = path.join(STATE, "gmail-meta.json"), markFile = path.join(STATE, "gmail-mark.json");
	const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : {};
	const mark = fs.existsSync(markFile) ? JSON.parse(fs.readFileSync(markFile, "utf8")) : null;
	const profile = await gmail.api("/profile"); // its historyId before anything is listed: nothing added meanwhile is lost
	const me = profile.emailAddress.toLowerCase();
	let ids = null;
	if (mark?.historyId) {
		try {
			ids = [];
			let page;
			do {
				const h = await gmail.api(`/history?startHistoryId=${mark.historyId}&historyTypes=messageAdded&maxResults=500${page ? `&pageToken=${page}` : ""}`);
				for (const r of h.history ?? []) for (const a of r.messagesAdded ?? []) if (!(a.message.labelIds ?? []).some(l => NOT_MAIL.includes(l))) ids.push(a.message.id);
				page = h.nextPageToken;
			} while (page);
		} catch (e) { if (!/Gmail 404 /.test(e.message)) throw e; ids = null; }
	}
	if (!ids) {
		ids = [];
		let page;
		do {
			const list = await gmail.api(`/messages?q=${encodeURIComponent(`newer_than:${MONTHS}m -in:chats -in:drafts`)}&maxResults=500${page ? `&pageToken=${page}` : ""}`);
			ids.push(...(list.messages ?? []).map(m => m.id));
			page = list.nextPageToken;
		} while (page);
	}
	const missing = [...new Set(ids)].filter(id => !cache[id]);
	const heads = ["From", "To", "Cc", "Subject", "List-Unsubscribe", "List-Id", "Precedence", "Auto-Submitted"].map(h => `&metadataHeaders=${h}`).join("");
	let done = 0;
	await mapLimited(missing, async id => {
		const m = await gmail.api(`/messages/${id}?format=metadata${heads}`).catch(e => { if (/Gmail 404 /.test(e.message)) return null; throw e; }); // gone since
		if (m) cache[id] = { id, threadId: m.threadId, internalDate: m.internalDate, labelIds: m.labelIds ?? [], payload: { headers: m.payload?.headers ?? [] } };
		if (++done % 200 === 0) fs.writeFileSync(cacheFile, JSON.stringify(cache));
	}, 3);
	if (missing.length) fs.writeFileSync(cacheFile, JSON.stringify(cache));
	fs.writeFileSync(markFile, JSON.stringify({ historyId: profile.historyId, at: new Date().toISOString(), added: missing.length }));
	// What the founder sent from this address, and what was sent to it: a mail that reached the box for another address
	// (a redirect, an alias, a shared inbox) is left out, and so is bulk mail.
	const from = Date.now() - MONTHS * 31 * 86400000;
	const kept = Object.values(cache).filter(m => Number(m.internalDate) >= from && !m.labelIds.some(l => NOT_MAIL.includes(l)) && (m.labelIds.includes("SENT") && gmail.addresses(gmail.header(m, "From"))[0] === me
		? true : !BULK(m) && gmail.addresses(`${gmail.header(m, "To")} ${gmail.header(m, "Cc")}`).includes(me)));
	return { me, messages: kept, added: missing.length, by: mark?.historyId && ids ? "history" : "list" };
}

async function gmailConversations() {
	const { me, messages, added, by: how } = await gmailMessages();
	const account = `gmail:${me}`;
	const outside = a => a !== me && !gmail.INSIDE.test(a) && !ROBOT.test(a);
	const by = new Map();
	for (const m of messages.sort((a, b) => Number(a.internalDate) - Number(b.internalDate))) {
		const out = m.labelIds.includes("SENT");
		const them = out ? gmail.addresses(`${gmail.header(m, "To")} ${gmail.header(m, "Cc")}`) : gmail.addresses(gmail.header(m, "From")).slice(0, 1);
		for (const a of new Set(them.filter(outside))) {
			const c = by.get(a) ?? by.set(a, { account, channel: "gmail", handles: [{ kind: "email", value: a }], name: out ? null : gmail.header(m, "From").replace(/<.*>/, "").replace(/"/g, "").trim() || null, events: [], fill: fillGmailText }).get(a);
			c.events.push({ externalId: `gmail:${m.id}`, at: new Date(Number(m.internalDate)).toISOString(), out, subject: gmail.header(m, "Subject"), gmailId: m.id });
		}
	}
	return { account, conversations: [...by.values()], added, how };
}

/** The text of these mails, quoted history trimmed (`gmail.cjs`). */
async function fillGmailText(events) {
	await mapLimited(events, async e => {
		if (e.text !== undefined) return;
		const m = await gmail.api(`/messages/${e.gmailId}?format=full`);
		e.text = `Subject: ${e.subject}\n${gmail.bodyOf(m)}`;
	}, 4);
}

// ---- cal.com: bookings by attendee email

/** Each booking is an event (`calcom:<uid>`, as REVIEW logs it), its cancellation another. Bookings the instance's `calendarExclude` (a regular expression on title and event slug) matches are left out. */
async function calendarConversations(emails) {
	const by = new Map();
	for (const email of emails) {
		const got = await crm.callTool("calcom", "get_bookings", { attendeeEmail: email, take: 250 });
		for (const b of got?.data ?? []) {
			if (names.calendarSkip(b)) continue;
			const account = `calendar:${b.hosts?.[0]?.email ?? "cal.com"}`;
			const guest = (b.attendees ?? []).find(a => a.email?.toLowerCase() === email);
			const c = by.get(account) ?? by.set(account, { account, channel: "calendar", handles: [], name: guest?.name ?? null, events: [] }).get(account);
			if (!c.handles.some(h => h.value === email)) c.handles.push({ kind: "email", value: email });
			if (c.events.some(e => e.externalId === `calcom:${b.uid}`)) continue;
			const notes = b.bookingFieldsResponses?.notes || b.description || "";
			c.events.push({ externalId: `calcom:${b.uid}`, at: iso(b.createdAt), out: false, text: `Booked "${b.title}" (${b.eventType?.slug ?? "cal.com"}) for ${b.start}, status ${b.status}${guest?.language ? `, page language ${guest.language}` : ""}${notes ? `. Their notes: ${notes}` : ""}` });
			if (b.status === "cancelled") c.events.push({ externalId: `calcom:${b.uid}:cancelled`, at: iso(b.updatedAt ?? b.createdAt), out: false, text: `Cancelled the booking of ${b.start}${b.cancellationReason ? `: ${b.cancellationReason}` : ""}` });
		}
	}
	for (const c of by.values()) c.events.sort((a, b) => a.at.localeCompare(b.at));
	return [...by.values()];
}

// ---- calls: the book's own, the calls lined on the person

/**
 * Each answered call the book holds a line of on this person (`call:<id>`, the line's own external id), one
 * conversation per source; already theirs (`person`), so no handle is matched. The call report and the transcript are
 * read only when a brief needs them (`fill`).
 */
async function callConversations(person) {
	const rows = await sql(`SELECT c.external_id, c.at, c.source, c.duration_s FROM call c WHERE c.answered = 1 AND (c.summary IS NOT NULL OR c.transcript IS NOT NULL)
		AND c.external_id IN (SELECT t.external_id FROM touch t WHERE t.person = ${sqlText(person)} AND t.channel = 'call' AND t.removed = 0) ORDER BY c.at`);
	const fill = async events => {
		const want = events.filter(e => e.text === undefined);
		if (!want.length) return;
		const got = new Map((await sql(`SELECT external_id, summary, transcript FROM call WHERE external_id IN (${want.map(e => sqlText(e.externalId)).join(",")})`)).map(r => [r.external_id, r]));
		for (const e of want) {
			const r = got.get(e.externalId);
			e.text = `[call${e.minutes ? `, ${e.minutes} min` : ""}]${r?.summary ? ` Report: ${r.summary}\n` : "\n"}${r?.transcript ?? ""}`;
		}
	};
	const bySource = new Map();
	for (const r of rows) {
		const account = `calls:${r.source}`;
		const c = bySource.get(account) ?? bySource.set(account, { account, channel: "calls", person, handles: [], name: null, events: [], fill }).get(account);
		c.events.push({ externalId: r.external_id, at: iso(r.at), out: true, max: 8000, ...(r.duration_s ? { minutes: Math.max(1, Math.round(r.duration_s / 60)) } : {}) });
	}
	return [...bySource.values()];
}

// ---- Instantly: the lead's emails (Unibox), with a key that may read emails

const instantlyKey = () => names.secret("INSTANTLY_API_KEY") || "";

async function instantly(p, body) {
	for (let attempt = 0; ; attempt++) {
		const res = await fetch(`https://api.instantly.ai/api/v2${p}`, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), headers: { authorization: `Bearer ${instantlyKey()}`, ...(body ? { "content-type": "application/json" } : {}) }, signal: AbortSignal.timeout(30000) });
		const text = await res.text();
		if (res.status === 429 && attempt < 4) { await new Promise(r => setTimeout(r, 3000 * 2 ** attempt)); continue; } // 20 email reads a minute
		if (res.status === 401 || res.status === 403) throw notRead(`the Instantly key may not read emails (${res.status}: ${text.slice(0, 120)})`);
		if (!res.ok) throw new Error(`Instantly ${res.status} on ${p.split("?")[0]}: ${text.slice(0, 200)}`);
		return JSON.parse(text);
	}
}

/** The LinkedIn address an Instantly lead carries in its own fields (the list it was loaded from), or null. */
const leadLinkedin = l => [l.linkedin_url, l.linkedinUrl, ...Object.entries(l.payload ?? {}).filter(([k]) => /^linkedin(_?url)?$/i.test(k)).map(([, v]) => v)]
	.map(v => /linkedin\.com\/in\/[^/?#\s]+/i.exec(String(v ?? ""))?.[0]).find(Boolean) ?? null;
/** The mailbox of ours that last wrote to an Instantly lead, or null. */
const leadMailbox = l => l.last_contacted_from || l.status_summary?.lastStep?.from || null;

/**
 * Every email to and from this lead in our own mailboxes (the workspace is shared, so a mailbox counts when its domain
 * holds the company's name: acmehq.com for acme.example), each with the mailbox it went through; and the LinkedIn address
 * the lead carries in Instantly's own fields, as a likely point (`points`, written by `refresh` when missing).
 */
async function campaignConversations(emails) {
	if (!instantlyKey()) throw notRead("no Instantly key that may read emails yet (INSTANTLY_API_KEY in the Keychain)");
	const company = (names.instance().inside_domains ?? []).map(d => d.split(".")[0].toLowerCase());
	const ours = box => company.some(c => String(box).toLowerCase().split("@")[1]?.includes(c));
	const c = { account: "campaigns:instantly", channel: "campaigns", handles: [], name: null, events: [], points: [] };
	const mine = email => { if (!c.handles.some(h => h.value === email)) c.handles.push({ kind: "email", value: email }); };
	for (const email of emails) {
		let after = "";
		do {
			const page = await instantly(`/emails?lead=${encodeURIComponent(email)}&limit=100${after ? `&starting_after=${after}` : ""}`);
			for (const m of page.items ?? []) {
				if (!ours(m.eaccount)) continue;
				mine(email);
				const body = m.body?.text || (m.body?.html ? gmail.htmlToText(m.body.html) : "") || m.content_preview || "";
				c.events.push({ externalId: `instantly:${m.id}`, at: iso(m.timestamp_email ?? m.timestamp_created), out: m.ue_type !== 2, mailbox: m.eaccount, text: `Mailbox: ${m.eaccount}\nSubject: ${m.subject ?? ""}\n${gmail.trimQuoted(body)}` });
			}
			after = page.next_starting_after ?? "";
		} while (after);
		for (const l of (await instantly("/leads/list", { contacts: [email], limit: 10 })).items ?? []) {
			const url = leadLinkedin(l);
			if (!url || c.points.some(p => p.value === url)) continue;
			mine(email);
			c.points.push({ kind: "linkedin", value: url, source: "instantly", seenAt: iso(l.timestamp_updated ?? l.timestamp_created), externalId: `instantly:lead:${l.id}`, confidence: "likely",
				detail: `the LinkedIn address on their Instantly lead${leadMailbox(l) ? `, written to from ${leadMailbox(l)}` : ""}` });
		}
	}
	c.events.sort((a, b) => a.at.localeCompare(b.at));
	return c.events.length || c.points.length ? [c] : [];
}

// ---- LinkedIn: linkedin.cjs beside this file (its own reader), when it is there

function linkedin() {
	try { return require("./linkedin.cjs"); } catch (e) { if (e.code === "MODULE_NOT_FOUND" && String(e.message).includes("linkedin.cjs")) return null; throw e; }
}

// ---- who: one person per handle, or the to-confirm list

/** The book's form of a handle: `kind:value`, a LinkedIn profile by its slug (the part after /in/, lower case). */
function handleKey(h) {
	if (h.kind !== "linkedin") return `${h.kind}:${h.value}`;
	const m = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(h.value);
	return `linkedin:${(m ? decodeURIComponent(m[1]) : String(h.value)).toLowerCase()}`;
}

const sqlText = v => `'${String(v).replace(/'/g, "''")}'`;
/** One read-only SELECT on the book (book.cjs waits out its per-minute limit). */
async function sql(q) {
	const out = await crm.book(names.ask, { sql: q });
	if (out?.ok === false) throw new Error(`${out.error}: ${out.message}`);
	return out.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === "string" ? crm.unfence(v) : v])));
}

/** Every handle the book holds, as `kind:value`, with whose: its records and its sure or likely contact points, none said wrong for that person. */
const HELD = `SELECT k, person FROM (SELECT 'email:' || email AS k, person FROM record WHERE email IS NOT NULL
	UNION ALL SELECT 'phone:' || phone, person FROM record WHERE phone IS NOT NULL
	UNION ALL SELECT 'linkedin:' || linkedin, person FROM record WHERE linkedin IS NOT NULL
	UNION ALL SELECT kind || ':' || value, person FROM contact WHERE confidence IN ('sure','likely') AND kind IN ('email','phone','whatsapp','linkedin')) h
	WHERE NOT EXISTS (SELECT 1 FROM contact x WHERE x.person=h.person AND x.kind || ':' || x.value=h.k AND x.confidence='wrong')`;

/** `kind:value` → the people who hold it. */
async function holders(handles) {
	const keys = [...new Set(handles.map(handleKey))];
	const out = new Map();
	for (let i = 0; i < keys.length; i += 150) {
		const rows = await sql(`SELECT k, string_agg(DISTINCT person, ',') AS people FROM (${HELD}) x WHERE k IN (${keys.slice(i, i + 150).map(sqlText).join(",")}) GROUP BY k`);
		for (const r of rows) out.set(r.k, r.people.split(","));
	}
	return out;
}

/**
 * What one answer of the book about a person (`ask` with `person`) says of their handles and of what was read, so a
 * read on use is ONE call: `held` (`kind:value` → who holds it: them, and whoever else the point names), `have` (the
 * WhatsApp points already written as sure) and `stand` (the checkpoint of each account, as `checkpoints` gives it;
 * its `through` is to the minute).
 */
function ofAnswer(answer) {
	const held = new Map(), have = new Set(), stand = new Map();
	for (const line of answer.contact ?? []) {
		const m = /^(email|phone|whatsapp|linkedin) (\S+?)(?: \(on WhatsApp\))?: (.*)$/s.exec(String(line).replace(/⟦data⟧.*?⟦\/data⟧/gs, ""));
		if (!m) continue;
		const k = handleKey({ kind: m[1], value: m[2] });
		const others = /; also held by (.+)$/.exec(m[3])?.[1].split(", ") ?? [];
		held.set(k, [answer.key, ...others]);
		if (/(^|; )whatsapp \d{4}-\d\d-\d\d sure/.test(m[3]) || m[1] === "linkedin") have.add(k);
	}
	for (const c of answer.channels ?? []) for (const h of c.history ?? [])
		stand.set(`${answer.key}\n${h.account}`, { person: answer.key, account: h.account, through: h.through, since: h.since ?? null, messages: h.messages });
	return { held, have, stand };
}

/** The latest checkpoint of each person and account (one person, or everybody): checkpoint, through, since, messages. */
async function checkpoints(person) {
	const out = new Map();
	for (let offset = 0; ; offset += 200) {
		const rows = await sql(`SELECT person, account, checkpoint, through, since, messages FROM history h WHERE ${person ? `person = ${sqlText(person)} AND ` : ""}seq = (SELECT max(seq) FROM history x WHERE x.person = h.person AND x.account = h.account) ORDER BY seq LIMIT 200 OFFSET ${offset}`);
		for (const r of rows) out.set(`${r.person}\n${r.account}`, r);
		if (rows.length < 200) return out;
	}
}

/** The WhatsApp points already written for these people (`kind:value` per person), so a backfill writes only what is missing. */
async function whatsappPoints(people) {
	const out = new Map();
	const list = [...new Set(people)];
	for (let i = 0; i < list.length; i += 150) {
		const rows = await sql(`SELECT person, kind || ':' || value AS k FROM contact WHERE source = 'whatsapp' AND confidence = 'sure' AND kind IN ('phone','whatsapp') AND person IN (${list.slice(i, i + 150).map(sqlText).join(",")})`);
		for (const r of rows) (out.get(r.person) ?? out.set(r.person, new Set()).get(r.person)).add(r.k);
	}
	return out;
}

/** A reader's channel as the book's lines name it: what a personal mark is said in. */
const LINE_CHANNEL = { gmail: "email", campaigns: "email", calls: "call", calendar: "meeting" };
/** Whether a personal mark (`{ channels }`, the book's words, or `all`) covers a reader's channel. */
const covered = (mark, channel) => !!mark && (mark.channels.includes("all") || mark.channels.includes(LINE_CHANNEL[channel] ?? channel));
/** What a member said is personal, not business (the book's `personal`, a human decision): person → `{ channels, by, on }`.
 *  No reader gives a covered conversation: it is neither written, nor counted, nor shown to a model. */
async function personal() {
	const rows = await sql(`SELECT person, value, actor, at FROM fact f WHERE field = 'personal' AND seq = (SELECT max(seq) FROM fact x WHERE x.person = f.person AND x.field = 'personal')`);
	return new Map(rows.filter(r => r.value).map(r => [r.person, { channels: String(r.value).split(" "), by: r.actor, on: String(r.at).slice(0, 10) }]));
}
/** The same, read in one person's answer. */
const personalOf = answer => answer?.personal ? { channels: Array.isArray(answer.personal.what) ? answer.personal.what : ["all"], by: answer.personal.decidedBy, on: answer.personal.on } : null;

/** What the founder settled from the list: `{ "<phone, email or WhatsApp id>": "<person key>" }`, for a handle several people hold. */
function confirmed() {
	const f = path.join(STATE, "confirmed.json");
	return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
}

/** What the founder or the reconcile dropped for good: `{ "<phone, email or LinkedIn address>": "<why>" }`. */
function discarded() {
	const f = path.join(STATE, "discarded.json");
	return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
}

/**
 * Each conversation to its one person, or to the to-confirm list (a conversation with a discarded handle to neither,
 * unless the book holds one of its handles: a person in the book wins over an older verdict): `units` (person + account
 * → one conversation, its events merged and sorted) and `toConfirm`. A conversation the book already gave its person
 * (`person`, a call) is theirs. `skip(c)`: a conversation left off the list (decided elsewhere). `marks` (`personal()`):
 * a conversation a member said is personal goes nowhere, counted under `personal`.
 */
function attach(all, held, settledBy = confirmed(), skip = () => false, dropped = discarded(), marks = new Map()) {
	const units = new Map();
	const toConfirm = [];
	let gone = 0, kept = 0;
	for (const c of all) {
		const found = c.person ? [c.person] : [...new Set(c.handles.flatMap(h => held.get(handleKey(h)) ?? []))];
		if (!found.length && c.handles.some(h => h.value in dropped)) { gone++; continue; }
		const settled = c.handles.map(h => settledBy[h.value]).find(p => p && found.includes(p));
		const people = settled ? [settled] : found;
		if (people.length === 1) {
			if (covered(marks.get(people[0]), c.channel)) { kept++; continue; }
			const k = `${people[0]}\n${c.account}`;
			const u = units.get(k) ?? units.set(k, { person: people[0], account: c.account, channel: c.channel, handles: [], events: [], points: [], fill: c.fill }).get(k);
			u.events.push(...c.events);
			u.points.push(...(c.points ?? []).filter(p => !u.points.some(x => x.value === p.value)));
			for (const h of c.handles) if (!u.handles.some(x => x.kind === h.kind && x.value === h.value)) u.handles.push(h);
			continue;
		}
		if (skip(c)) continue;
		const phone = c.handles.find(h => h.kind !== "whatsapp")?.value;
		toConfirm.push({ why: c.channel === "whatsapp" && !phone ? "no phone: WhatsApp gives only an internal id, which nobody in the book holds" : people.length ? "held by several people" : "not in the book",
			...(people.length ? { candidates: people } : {}), account: c.account.startsWith("whatsapp:") ? mask(c.account) : c.account, handle: phone ?? c.handles[0]?.value ?? "none",
			...(c.handles.length > 1 ? { handles: c.handles.map(h => h.value) } : {}), name: c.name, messages: c.events.length,
			fromThem: c.events.filter(e => !e.out).length, fromUs: c.events.filter(e => e.out).length, last: c.events.at(-1)?.at.slice(0, 10) });
	}
	for (const u of units.values()) {
		const seen = new Set();
		u.events = u.events.filter(e => !seen.has(e.externalId) && seen.add(e.externalId)).sort((a, b) => a.at.localeCompare(b.at));
	}
	return { units, toConfirm, discarded: gone, personal: kept };
}

// ---- one person, read now: every channel's conversations that hold one of their handles

/**
 * One person's conversations on every channel, read now (fresh.cjs, brief.cjs). `ref`: key, email, phone, LinkedIn
 * address or name. One call to the book: its answer (`found`) holds their handles, who else holds one, and where each
 * checkpoint stands. Answers `{ found }` alone when the book holds nobody or several under it; else `person`, `handles`
 * (`kind:value`), `have` and `stand` (`ofAnswer`), `channels` (each: ms, conversations, or `notRead` / `failed` with
 * why), `units` (theirs, one per account, events oldest first) and `toConfirm` (a conversation somebody else's handle
 * also claims: not theirs until the founder settles it, history.cjs's to-confirm list).
 */
async function read(ref) {
	const found = await crm.askPerson(ref);
	if (!found?.key) return { found };
	const person = found.key;
	const { held, have, stand } = ofAnswer(found);
	const handles = [...held.keys()];
	const of = kind => handles.filter(k => k.startsWith(`${kind}:`)).map(k => k.slice(kind.length + 1));
	const emails = of("email"), profiles = of("linkedin");
	const mine = c => c.handles.some(h => handles.includes(handleKey(h)));
	const li = linkedin();
	const readers = {
		whatsapp: async () => whatsappConversations().conversations.filter(mine),
		gmail: async () => emails.length ? (await gmailConversations()).conversations.filter(mine) : [],
		calendar: () => emails.length ? calendarConversations(emails) : [],
		calls: () => callConversations(person),
		campaigns: () => emails.length ? campaignConversations(emails) : [],
		linkedin: async () => {
			if (!li) throw notRead("no LinkedIn reader (linkedin.cjs) beside the kit");
			if (!profiles.length) return [];
			const c = await li.since({ linkedin: profiles.map(p => `https://www.linkedin.com/in/${p}`) });
			return c ? [c] : [];
		},
	};
	const mark = personalOf(found);
	const channels = {};
	const all = (await Promise.all(Object.entries(readers).map(async ([name, fn]) => {
		const t = Date.now();
		try {
			if (covered(mark, name)) throw notRead(`personal, not business (${mark.by} said so on ${mark.on})`);
			const got = await fn();
			channels[name] = { ms: Date.now() - t, conversations: got.length };
			return got;
		} catch (e) {
			channels[name] = { ms: Date.now() - t, [e.notRead ? "notRead" : "failed"]: String(e.message).trim().split("\n").pop().slice(0, 200) };
			return [];
		}
	}))).flat();
	const t = Date.now();
	// A handle the answer did not show (an internal WhatsApp id met since) is the only thing asked again.
	const unseen = all.flatMap(c => c.handles).filter(h => !held.has(handleKey(h)));
	if (unseen.length) for (const [k, people] of await holders(unseen)) held.set(k, people);
	const { units, toConfirm } = attach(all, held);
	return { found, person, handles, have, stand, channels, personal: mark, units: [...units.values()].filter(u => u.person === person), toConfirm, matchMs: Date.now() - t };
}

// ---- the model: one call, no tool

/** One child process fed `input`. A failure says the exit code (or signal) and what the child wrote, stderr first, shortened. */
function child(cmd, args, input) {
	return new Promise((resolve, reject) => {
		const c = execFile(cmd, args, { timeout: 240000, maxBuffer: 32 << 20 }, (err, out, errOut) => {
			if (!err) return resolve(out);
			const said = (errOut.trim() || out.trim() || err.message).replace(/\s+/g, " ");
			reject(Object.assign(new Error(`${cmd} exit ${err.killed ? "timeout" : err.code ?? err.signal}: ${said.slice(0, 300)}`), { code: err.code, out }));
		});
		c.stdin.on("error", () => {});
		c.stdin.end(input);
	});
}

/**
 * One model call, no tool, no MCP: `{ result, model }`. Through omp when it is installed (`omp auth-gateway stdio`:
 * the profile and accounts the unattended run itself uses), else Claude Code (`claude -p`). Claude Code says a refusal
 * (a subscription it may not use, HTTP 403) in the `result` of its JSON on stdout and exits 1 with nothing on stderr:
 * that sentence is the error.
 */
async function claude(prompt, system, model) {
	const ask = { id: 1, path: "/v1/messages", body: { model, max_tokens: 4000, system, messages: [{ role: "user", content: prompt }] } };
	let out;
	try { out = await child("omp", [...(names.profile ? ["--profile", names.profile] : []), "auth-gateway", "stdio"], JSON.stringify(ask) + "\n"); }
	catch (e) { if (e.code !== "ENOENT") throw e; }
	const said = text => { try { return JSON.parse(text); } catch { return null; } };
	if (out !== undefined) {
		const run = out.split("\n").map(said).find(l => l?.id === 1);
		if (run?.status !== 200) throw new Error(`omp status ${run?.status ?? "none"}: ${JSON.stringify(run?.body ?? out).slice(0, 300)}`);
		return { result: run.body.content.filter(c => c.type === "text").map(c => c.text).join(""), model: run.body.model };
	}
	const args = ["-p", "--model", model, "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}', "--tools", "", "--setting-sources", "", "--no-session-persistence", "--output-format", "json", "--system-prompt", system];
	try { out = await child("claude", args, prompt); }
	catch (e) { const j = said(e.out ?? ""); throw j?.result ? new Error(`claude exit ${e.code}: ${j.api_error_status ?? ""} ${j.api_error_code ?? ""} ${j.result}`.replace(/\s+/g, " ").slice(0, 300)) : e; }
	const j = said(out);
	if (!j) throw new Error(`claude answered no JSON: ${out.slice(0, 200)}`);
	return { result: j.result, model: Object.keys(j.modelUsage ?? {})[0] ?? model };
}

/** The first complete JSON object of a model's answer: what follows its closing brace is not read. */
function jsonOf(text) {
	const s = String(text ?? ""), a = s.indexOf("{");
	let depth = 0, inString = false;
	for (let i = a; a >= 0 && i < s.length; i++) {
		const c = s[i];
		if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; }
		else if (c === '"') inString = true;
		else if (c === "{") depth++;
		else if (c === "}" && --depth === 0) return JSON.parse(s.slice(a, i + 1));
	}
	throw new Error(`the model answered no JSON: ${s.slice(0, 160)}`);
}

/** The messages of a unit after its checkpoint: those after its checkpoint's moment (to the minute when the book's answer gave it so), or all of them. */
const newSince = (u, before) => !before ? u.events : String(before.through).length <= 17 ? u.events.filter(e => e.at.slice(0, 16) > String(before.through).slice(0, 16)) : u.events.filter(e => e.at > before.through);

/** The points a unit shows of its person, minus those already in the book (`have`: `kind:value`): a WhatsApp chat's
 *  phone and internal ids (sure), an Instantly lead's LinkedIn address (likely). */
function pointsMissing(u, have = new Set()) {
	if (u.channel !== "whatsapp") return (u.points ?? []).filter(p => !have.has(handleKey(p)));
	const at = u.events.at(-1)?.at ?? new Date().toISOString();
	return u.handles.filter(h => (h.kind === "phone" || h.kind === "whatsapp") && !have.has(`${h.kind}:${h.value}`))
		.map(h => ({ kind: h.kind, value: h.value, source: "whatsapp", seenAt: at, externalId: `whatsapp:${h.kind}:${h.value}`, confidence: "sure", detail: h.kind === "whatsapp" ? "WhatsApp's internal id (LID) of their chat" : "the number of their WhatsApp chat" }));
}

/**
 * Moves one unit's checkpoint to its newest message, and writes the missing WhatsApp points with it. Nothing new and no
 * point missing: nothing is written. Answers what was written.
 */
async function refresh(u, before, have) {
	const fresh = newSince(u, before);
	const contact = pointsMissing(u, have);
	if (!fresh.length && !contact.length) return { history: 0, contact: 0 };
	const last = fresh.at(-1);
	// The book answers `since` to the day ("2026-04-20") and supacrm_log takes a full ISO time: the earlier of that
	// day's start and the oldest message read (2026-12-09: the log was refused, "Invalid ISO datetime at history[0].since").
	const since = [before?.since && iso(before.since), u.events[0]?.at].filter(Boolean).sort()[0];
	const history = last && [{ channel: u.channel, account: u.account, checkpoint: last.externalId, through: last.at, since, messages: (before?.messages ?? 0) + fresh.length }];
	const res = await crm.log({ person: u.person, ...(history ? { history } : {}), ...(contact.length ? { contact } : {}) });
	return { history: res.history?.new ?? 0, contact: contact.length };
}

module.exports = {
	STATE, mask, notRead, mapLimited, sql, sqlText,
	whatsappStore, whatsappConversations, whatsappCopyAt, gmailConversations, calendarConversations, callConversations, campaignConversations, instantly, linkedin,
	handleKey, holders, ofAnswer, checkpoints, whatsappPoints, confirmed, discarded, personal, covered, attach, read,
	claude, jsonOf, newSince, pointsMissing, refresh,
};
