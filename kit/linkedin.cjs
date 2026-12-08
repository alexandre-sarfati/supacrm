// One founder's LinkedIn, read through BeReach's API (free reads), in the shape of conversations.cjs:
// `{ account, channel: "linkedin", handles, name, events }`, events oldest first `{ externalId: "linkedin:<message urn>", at, out, text }`.
//   conversations()           every one-to-one thread of the account (a company's page and group threads left out)
//   since({ linkedin, checkpoint })  the thread with one person (their profile addresses, as the book holds them),
//                             only what came after the checkpoint (the last message read); null when there is no thread
// Somebody of a thread the book does not hold goes to the to-confirm list like any stranger (collect.cjs, then reconcile.cjs).
// A person's handles: their member id address (linkedin.com/in/ACoA…, stable) first, their vanity address (can change) after.
// Settings, in the founder's local file (names.cjs: ~/.gtmsync/instance.json):
//   linkedin: { account: "linkedin:<whose>", owner: "<the member whose account it is: its lines are theirs>" }; the BeReach API key in the Keychain (names.cjs, `secret`), account
//   KIT_LINKEDIN_KEY (the environment variable of that name overrides it). Never writes to LinkedIn or BeReach: only reads.
const fs = require("node:fs");
const path = require("node:path");
const x = require("./conversations.cjs");
const crm = require("./mcp/book.cjs");
const names = crm.names;

const API = process.env.KIT_BEREACH_API || "https://api.bereach.ai";
const GAP_MS = 2000; // between two calls through the account
const MEMBERS = () => path.join(x.STATE, "linkedin-members.json");
// The threads already read, by conversation: { at: its last activity, events }. A thread whose last activity has not
// moved is not read again; one that moved is read only back to its last message kept. The account's inbox allows 180
// reads an hour (BeReach's ceiling, shared with the founder's own assistant): a run stopped by it goes on where it stopped.
const THREADS = () => path.join(x.STATE, "linkedin-threads.json");

function settings() {
	const s = names.local().linkedin ?? {};
	const key = names.secret("KIT_LINKEDIN_KEY");
	if (!key || !s.account) throw new Error("linkedin: set linkedin.account in the local file (~/.gtmsync/instance.json) and the key in the Keychain (security add-generic-password -U -s " + names.name + " -a KIT_LINKEDIN_KEY -w)");
	return { ...s, key };
}

let last = 0;
async function api(p, body) {
	const { key } = settings();
	for (let attempt = 0; ; attempt++) {
		const wait = last + GAP_MS - Date.now();
		if (wait > 0) await new Promise(r => setTimeout(r, wait));
		last = Date.now();
		const res = await fetch(API + p, { method: body ? "POST" : "GET", signal: AbortSignal.timeout(90000), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
		const json = await res.json().catch(() => ({}));
		const pause = Number(json.error?.retryAfter ?? json.retryAfter) || 30;
		if (res.status === 429 && pause > 120) throw new Error(`linkedin: the account's hourly ceiling of inbox reads is reached; read again in ${Math.ceil(pause / 60)} min (what was read is kept)`);
		if (res.status === 429 && attempt < 3) { await new Promise(r => setTimeout(r, Math.max(5, pause) * 1000)); continue; }
		if (!res.ok || json.success === false) throw new Error(`linkedin: ${p.split("?")[0]} ${res.status} ${String(json.error?.message ?? "").slice(0, 160)}`);
		return json;
	}
}

const member = urn => /ACoA[\w-]+/.exec(urn ?? "")?.[0] ?? null;
const memberUrl = id => `https://www.linkedin.com/in/${id}`;
const vanityOf = u => { const m = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(u ?? ""); return m && !/^ACoA/.test(m[1]) ? m[1] : null; };
const handlesOf = (id, vanity) => [{ kind: "linkedin", value: memberUrl(id) }, ...(vanity ? [{ kind: "linkedin", value: memberUrl(vanity) }] : [])];
const event = m => ({ externalId: `linkedin:${m.messageUrn}`, at: new Date(m.deliveredAt).toISOString(), out: Boolean(m.isOutbound), text: String(m.text ?? "") });

/** Member id (lower case, as the book keeps slugs) → { id, vanity }: the book holds slugs in lower case, the API wants the id as it is. */
function members() {
	return fs.existsSync(MEMBERS()) ? JSON.parse(fs.readFileSync(MEMBERS(), "utf8")) : {};
}
function remember(people) {
	const m = members();
	for (const p of people) if (p.id) m[p.id.toLowerCase()] = { id: p.id, vanity: p.vanity ?? m[p.id.toLowerCase()]?.vanity ?? null };
	fs.mkdirSync(x.STATE, { recursive: true });
	fs.writeFileSync(MEMBERS(), JSON.stringify(m, null, 1));
}

/** The account's people BeReach knows it touched (invited, messaged, connected, answered): id, vanity, name, headline, profile. */
async function touched() {
	const out = [];
	for (let offset = 0; ; offset += 200) {
		const j = await api(`/contacts/search?limit=200&offset=${offset}`);
		for (const c of j.contacts ?? []) {
			const id = member(c.profileUrn);
			if (id) out.push({ id, vanity: c.publicIdentifier ?? vanityOf(c.linkedinUrl), name: c.name, headline: c.profileData?.headline ?? null, status: c.outreachStatus ?? null, profile: c.profileData ?? {}, avatar: c.avatarUrl ?? null });
		}
		if ((j.contacts ?? []).length < 200) return out;
	}
}

/** The whole thread, oldest first; with `stop`, older pages are read only until that message is seen. */
async function thread(urn, stop) {
	const all = [];
	let cursor;
	for (;;) {
		const j = await api(`/chats/linkedin/messages?conversationUrn=${encodeURIComponent(urn)}${cursor ? `&deliveredAt=${cursor}` : ""}`);
		all.push(...(j.messages ?? []).map(event));
		if (!j.prevCursor || j.prevCursor === cursor || (stop && all.some(e => e.externalId === stop))) break;
		cursor = j.prevCursor;
	}
	return dedupe(all);
}
const dedupe = events => { const seen = new Set(); return events.filter(e => !seen.has(e.externalId) && seen.add(e.externalId)).sort((a, b) => a.at.localeCompare(b.at)); };

/** The other person of a one-to-one thread with a member, or null (a group, a company's page, nobody). */
function other(c, self) {
	if (c.groupChat) return null;
	const them = (c.participants ?? []).filter(p => member(p.profileUrn) !== self);
	if (them.length !== 1 || !/fsd_profile:/.test(them[0].profileUrn ?? "")) return null;
	const p = them[0];
	return { id: member(p.profileUrn), vanity: p.publicIdentifier ?? vanityOf(p.profileUrl), name: [p.firstName, p.lastName].filter(Boolean).join(" ").trim(), headline: p.headline ?? null };
}

/** Every one-to-one thread of the account, its messages whole. */
async function conversations() {
	const { account } = settings();
	const known = new Map((await touched()).map(p => [p.id, p]));
	const list = [];
	for (let cursor; ;) {
		const j = await api("/chats/linkedin", { count: 25, ...(cursor ? { nextCursor: cursor } : {}) });
		list.push(...(j.conversations ?? []));
		if (!j.nextCursor || j.nextCursor === cursor || !(j.conversations ?? []).length) break;
		cursor = j.nextCursor;
	}
	const self = list.flatMap(c => (c.participants ?? []).map(p => member(p.profileUrn))).reduce((m, id) => (m[id] = (m[id] ?? 0) + 1, m), {});
	const me = Object.entries(self).sort((a, b) => b[1] - a[1])[0]?.[0];
	const out = [];
	const kept = fs.existsSync(THREADS()) ? JSON.parse(fs.readFileSync(THREADS(), "utf8")) : {};
	fs.mkdirSync(x.STATE, { recursive: true });
	for (const c of list) {
		const p = other(c, me);
		if (!p) continue;
		const vanity = p.vanity ?? known.get(p.id)?.vanity ?? null;
		let k = kept[c.conversationUrn];
		if (k?.at !== c.lastActivityAt) {
			k = kept[c.conversationUrn] = { at: c.lastActivityAt, events: dedupe([...(k?.events ?? []), ...await thread(c.conversationUrn, k?.events.at(-1)?.externalId)]) };
			fs.writeFileSync(THREADS(), JSON.stringify(kept));
		}
		if (k.events.length) out.push({ account, channel: "linkedin", handles: handlesOf(p.id, vanity), name: p.name, headline: p.headline ?? known.get(p.id)?.headline ?? null, events: k.events });
	}
	remember([...known.values(), ...out.map(c => ({ id: member(c.handles[0].value), vanity: vanityOf(c.handles[1]?.value) }))]);
	return out;
}

/** One person's thread (any of their profile addresses), only what came after the checkpoint; null when there is none. */
async function since({ linkedin = [], checkpoint = null } = {}) {
	const { account } = settings();
	const m = members();
	// A member id in lower case (the book's slug) is rebuilt from the members seen; one as LinkedIn writes it is used as it is.
	const asked = linkedin.map(u => { const slug = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(u)?.[1] ?? u; return m[slug.toLowerCase()] ?? (/^ACoA/.test(slug) ? { id: slug, vanity: null } : /^acoa/i.test(slug) ? null : { id: null, vanity: slug }); }).filter(Boolean);
	const byId = asked.find(a => a.id), byVanity = asked.find(a => a.vanity);
	const profile = byId ? `urn:li:fsd_profile:${byId.id}` : byVanity ? memberUrl(byVanity.vanity) : null;
	if (!profile) return null;
	const j = await api("/chats/linkedin/find", { profile, includeMessages: true });
	if (!j.found || !j.messages?.length) return null;
	let events = dedupe(j.messages.map(event));
	const stop = checkpoint?.startsWith("linkedin:") ? checkpoint : null;
	if (j.conversation?.conversationUrn && j.prevCursor && !(stop && events.some(e => e.externalId === stop))) events = await thread(j.conversation.conversationUrn, stop);
	const at = stop ? events.findIndex(e => e.externalId === stop) : -1;
	const fromUs = j.userProfileUrn ? member(j.userProfileUrn) : null;
	const theirs = j.messages.find(msg => member(msg.senderProfileUrn) && member(msg.senderProfileUrn) !== fromUs);
	const id = byId?.id ?? member(theirs?.senderProfileUrn);
	const vanity = byVanity?.vanity ?? (id ? m[id.toLowerCase()]?.vanity : null) ?? null;
	const name = theirs?.sender ? [theirs.sender.firstName, theirs.sender.lastName].filter(Boolean).join(" ") : null;
	return { account, channel: "linkedin", handles: id ? handlesOf(id, vanity) : [{ kind: "linkedin", value: memberUrl(vanity) }], name, events: at >= 0 ? events.slice(at + 1) : events };
}

module.exports = { conversations, since, api, touched, members };
