#!/usr/bin/env node
// EVERYBODY'S PHOTO, ONCE A DAY: each person the book holds with a LinkedIn address and no photo gets a small copy of
// their profile photo (128 px a side, jpeg), or `none` when their profile shows none, so nobody is asked for twice.
//   node kit/avatars.cjs           read and write; a second run only asks for who is left
//   node kit/avatars.cjs --dry     read the book and the free source and say what a run would do: no paid read, nothing written
// run.sh starts it beside the day's first run. Where a photo comes from, the cheapest first:
//   1. the account's own contacts in BeReach (`GET /contacts/search`, free): BeReach already keeps a copy of their photo;
//   2. BeReach's public profile read (`POST /public/profile`, `save: false`): the public page or the record of it, read
//      through BeReach's own proxies and never through anybody's LinkedIn account, so no account is at risk. One credit
//      a person asked (EUR 0.005 on Pro), found or not; 25 people a call.
// MAX people a run are asked of the paid read (KIT_AVATARS_MAX, else 300: 12 calls, EUR 1.50 a day at most); the free
// source has no cap. Who is worked comes first: the latest line (a planned next action is the latest of all), then
// the newest signal, then everybody else. A profile that could not be read is asked again a week later (avatars.json
// in the state folder); a refusal for credits or a usage limit stops the run.
// What is written: `facts.avatar`, the image as a `data:` address (the book keeps it as its own file, under a name
// nobody can guess, and shows it), with `source` "bereach contacts <day>" or "bereach profile <day>". A LinkedIn
// address expires, so it is never written. The same read also says who they are: its headline, current company and
// country are written with the photo (`facts.role`, `company`, `country`), each only where the book holds none, so the
// persona pass of the next day has something to judge from. It contacts nobody and writes nothing to LinkedIn or BeReach.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const crm = require("./mcp/book.cjs");
const names = crm.names;

const DRY = process.argv.includes("--dry") || process.env.KIT_RUN_MODE === "dry";
const MAX = Number(process.env.KIT_AVATARS_MAX) || 300;
const LIST = 25; // the profile read's ceiling of one call
const LOG_GAP_MS = 1200; // about 50 writes a minute: the book allows 120 a key
const RETRY_DAYS = 7;
const SIDE = 128;
const BYTES_MAX = 48000; // what the book takes
const KEPT = () => path.join(crm.STATE(), "avatars.json");
const LAST = () => path.join(crm.STATE(), "avatars-last.json");

/** A profile's name as the book keeps it (lower case), from an address or a bare name. */
function slugOf(s) {
	let v = (/linkedin\.com\/in\/([^/?#\s]+)/i.exec(s ?? "")?.[1] ?? String(s ?? "")).trim();
	try { v = decodeURIComponent(v); } catch {}
	return v.toLowerCase() || null;
}
const daysFrom = (a, b) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/**
 * Who is asked for, in order, and where. `people`: who has no photo yet, `{ key, slugs, last, signal }`; `contacts`:
 * the account's own (`{ id, vanity, avatar }`); `members`: LinkedIn's spelling of a member id the book keeps in lower
 * case; `unread`: key → the day their profile could not be read.
 */
function plan(people, contacts, members, { max = MAX, unread = {}, today }) {
	const held = new Map();
	for (const c of contacts) if (c.avatar) for (const s of [c.id, c.vanity]) if (s) held.set(slugOf(s), c);
	const order = [...people].sort((a, b) => String(b.last ?? "").localeCompare(String(a.last ?? "")) || String(b.signal ?? "").localeCompare(String(a.signal ?? "")) || a.key.localeCompare(b.key));
	const out = { free: [], paid: [], left: 0, later: 0, noName: 0 };
	for (const p of order) {
		const slugs = p.slugs.map(slugOf).filter(Boolean);
		const contact = slugs.map(s => held.get(s)).find(Boolean);
		// A profile is asked by its public name; by its member id only in LinkedIn's own spelling of it.
		const name = slugs.find(s => !/^acoa/.test(s)) ?? slugs.map(s => members[s]?.id).find(Boolean);
		if (contact) out.free.push({ key: p.key, url: contact.avatar, ...wordsOf({ headline: contact.headline }, p.has) });
		else if (!name) out.noName++;
		else if (unread[p.key] && daysFrom(unread[p.key], today) < RETRY_DAYS) out.later++;
		else if (out.paid.length < max) out.paid.push({ key: p.key, profile: `https://www.linkedin.com/in/${encodeURIComponent(name)}` });
		else out.left++;
	}
	return out;
}

/** What one row of the profile read says: their photo's address, `none` with why, or `again` (not read: ask later; `stop` when no call will pass now). */
function verdictOf(row) {
	if (row?.outcome === "found") return row.profile?.imageUrl ? { url: row.profile.imageUrl } : { none: "no photo" };
	if (row?.outcome === "not_found") return { none: "no such profile" };
	return { again: row?.reason ?? "not answered", stop: ["credits", "usage_limit", "trial_limit"].includes(row?.reason) };
}

/** What a profile says of who they are, for the fields the book holds nothing in (`has`): the headline as the role, the current company, the country. */
function wordsOf(profile, has = {}) {
	const text = v => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, 300) : null);
	const country = /^[a-z]{2}$/i.test(profile?.countryCode ?? "") ? profile.countryCode.toUpperCase() : null;
	const said = { role: text(profile?.headline), company: text(profile?.company) ?? text(profile?.positions?.find(p => p.isCurrent)?.companyName), country };
	return Object.fromEntries(Object.entries(said).filter(([k, v]) => v && !has[k]));
}

/** The `log` call that writes a photo, or that there is none, with what the same read said of who they are. */
const callOf = (person, avatar, source, words = {}) => ({ person, facts: { avatar, ...words, source } });

/** An image's address as a small jpeg in a `data:` address; null when it cannot be fetched or made small enough. */
async function small(url) {
	const res = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
	if (!res?.ok) return null;
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "avatar-"));
	try {
		const [from, to] = [path.join(dir, "in"), path.join(dir, "out.jpg")];
		fs.writeFileSync(from, Buffer.from(await res.arrayBuffer()));
		// sips is macOS's own (the kit lives on the founder's Mac): the longest side to SIDE, jpeg.
		execFileSync("sips", ["-Z", String(SIDE), "-s", "format", "jpeg", "-s", "formatOptions", "75", from, "--out", to], { stdio: "ignore" });
		const bytes = fs.readFileSync(to);
		return bytes.length <= BYTES_MAX ? `data:image/jpeg;base64,${bytes.toString("base64")}` : null;
	} catch { return null; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Everybody with a LinkedIn address: who holds a photo or a `none`, and who has neither yet. */
async function readBook() {
	const { rows } = require("./persona.cjs");
	const of = new Map();
	const at = k => of.get(k) ?? of.set(k, { key: k, slugs: [], last: null, signal: null, avatar: undefined, has: {} }).get(k);
	for (const r of await rows("SELECT person, linkedin FROM record WHERE linkedin IS NOT NULL ORDER BY seq")) at(r.person).slugs.push(r.linkedin);
	for (const c of await rows("SELECT person, value FROM contact c WHERE kind='linkedin' AND confidence='sure' AND NOT EXISTS (SELECT 1 FROM contact x WHERE x.person=c.person AND x.kind='linkedin' AND x.value=c.value AND x.confidence='wrong') ORDER BY seq")) at(c.person).slugs.push(c.value);
	for (const f of await rows("SELECT person, field, value FROM fact WHERE field IN ('linkedinUrl','avatar') ORDER BY seq")) {
		if (f.field === "avatar") at(f.person).avatar = f.value;
		else if (f.value) at(f.person).slugs.unshift(f.value);
	}
	// Who they are, where the book already says it (a fact, or what a source's record gave): never written over.
	for (const f of await rows("SELECT DISTINCT person, field FROM fact WHERE field IN ('role','company','country') AND value <> '' ORDER BY person, field")) if (of.has(f.person)) of.get(f.person).has[f.field] = true;
	for (const r of await rows("SELECT * FROM (SELECT seq, person, coalesce(data::jsonb->>'role', data::jsonb->'identity'->>'role') AS role, coalesce(data::jsonb->>'company', data::jsonb->'identity'->>'company') AS company, coalesce(data::jsonb->>'country', data::jsonb->'identity'->>'country') AS country FROM record WHERE linkedin IS NOT NULL) r WHERE role IS NOT NULL OR company IS NOT NULL OR country IS NOT NULL ORDER BY seq"))
		for (const k of ["role", "company", "country"]) if (r[k] && of.has(r.person)) of.get(r.person).has[k] = true;
	for (const t of await rows("SELECT person, max(at) AS last FROM touch WHERE removed=0 GROUP BY person ORDER BY person")) if (of.has(t.person)) of.get(t.person).last = t.last;
	for (const s of await rows("SELECT person, max(at) AS last FROM signal GROUP BY person ORDER BY person")) if (of.has(s.person)) of.get(s.person).signal = s.last;
	return [...of.values()].filter(p => p.slugs.length);
}

async function main() {
	const li = require("./linkedin.cjs");
	const today = new Date().toISOString().slice(0, 10);
	const unread = fs.existsSync(KEPT()) ? JSON.parse(fs.readFileSync(KEPT(), "utf8")) : {};
	const people = await readBook();
	const open = people.filter(p => p.avatar === undefined);
	const todo = plan(open, await li.touched(), li.members(), { unread, today });
	const done = { withLinkedin: people.length, hadPhoto: people.filter(p => p.avatar?.startsWith("/")).length, hadNone: people.filter(p => p.avatar === "none").length, free: 0, paid: 0, none: 0, said: 0, unread: 0, failed: 0, credits: 0 };
	const has = new Map(people.map(p => [p.key, p.has]));
	const write = async (key, avatar, source, words = {}) => {
		await new Promise(r => setTimeout(r, LOG_GAP_MS));
		try { await crm.log(callOf(key, avatar, source, words)); done.said += Object.keys(words).length ? 1 : 0; return true; } catch (e) { done.failed++; console.error(`${key}: ${e.message}`); return false; }
	};
	const photo = async (key, url, source, count, words) => {
		const image = await small(url);
		if (!image) done.failed++;
		else if (await write(key, image, source, words)) done[count]++;
	};
	if (!DRY) {
		for (const { key, url, ...words } of todo.free) await photo(key, url, `bereach contacts ${today}`, "free", words);
		const source = `bereach profile ${today}`;
		asking: for (let i = 0; i < todo.paid.length; i += LIST) {
			const asked = todo.paid.slice(i, i + LIST);
			const j = await li.api("/public/profile", { profileUrls: asked.map(p => p.profile), save: false });
			done.credits += Number(j.creditsUsed) || 0;
			// One row per address, in the order asked.
			for (const [n, p] of asked.entries()) {
				const v = verdictOf(j.profiles?.[n]);
				const words = wordsOf(j.profiles?.[n]?.profile, has.get(p.key));
				if (v.url) await photo(p.key, v.url, source, "paid", words);
				else if (v.none) { if (await write(p.key, "none", `${source}: ${v.none}`, words)) done.none++; }
				else if (v.stop) { console.error(`stopped: BeReach refused the read (${v.again})`); break asking; }
				else { unread[p.key] = today; done.unread++; }
			}
			fs.mkdirSync(crm.STATE(), { recursive: true });
			fs.writeFileSync(KEPT(), JSON.stringify(unread));
		}
	}
	const left = todo.left + (DRY ? todo.paid.length + todo.free.length : done.failed);
	const summary = { at: new Date().toISOString(), ...(DRY ? { dry: true, wouldTakeFree: todo.free.length, wouldAsk: todo.paid.length } : {}), ...done, left, askedAgainLater: todo.later + done.unread, noPublicName: todo.noName, daysLeft: Math.ceil(left / MAX) };
	fs.mkdirSync(crm.STATE(), { recursive: true });
	fs.writeFileSync(LAST(), JSON.stringify(summary, null, 1));
	console.log(JSON.stringify(summary));
}

module.exports = { slugOf, plan, verdictOf, wordsOf, callOf };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
