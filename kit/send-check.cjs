// THE SEND CHECK: what the send tool asks of one person's channels before a mail leaves, in code, so no caller can
// skip it (mcp/gmail.cjs `send_draft` runs it before the founder's click and again right after it). It is the read
// on use (`conversations.cjs` `read`, the one fresh.cjs prints), read now and judged; it writes nothing and moves
// no checkpoint. Refused, each with its plain reason, when:
//   a. a channel the person has could not be read (failed, or not readable on this Mac);
//   b. they wrote on any channel after the text was written, or a line of theirs nobody answered was never read
//      into the book (it is past its checkpoint); with no time for the text, any line of theirs left unanswered;
//   c. a message of ours still waits for its answer (rules.json `answerWaitWorkingDays`, the table's R11b);
//   d. the founder's go is older than rules.json `goMaxAgeHours`, when its time is known.
// A line of theirs read into the book before the text was written is what the text answers: it refuses nothing.
// A channel a member marked personal is left unread by his decision and refuses nothing. A call is no message.
//   sendCheck(personKey, { draftCreatedAt, goAt, now }) → { ok, at, reasons[], channels }
const fs = require("node:fs");
const path = require("node:path");

const numbers = () => JSON.parse(fs.readFileSync(path.join(__dirname, "rules.json"), "utf8")).numbers;
// conversations.cjs loads the gmail server, which loads this file: asked for at the first check, not at load.
const conversations = () => require("./conversations.cjs");

const D = s => new Date(`${String(s).slice(0, 10)}T12:00:00Z`);
/** The day `n` working days after the day of `d` (next.cjs counts the same way). */
function workingDays(d, n) { const x = D(d); while (n > 0) { x.setUTCDate(x.getUTCDate() + 1); if (![0, 6].includes(x.getUTCDay())) n--; } return x.toISOString().slice(0, 10); }
const time = v => { const t = v instanceof Date ? v.getTime() : Date.parse(v); return Number.isFinite(t) ? t : null; };

/** Which of a person's handles make a channel theirs: a channel with none of them holds nothing of them. */
const HAS = {
	whatsapp: h => h.some(k => /^(phone|whatsapp):/.test(k)),
	gmail: h => h.some(k => k.startsWith("email:")),
	calendar: h => h.some(k => k.startsWith("email:")),
	calls: () => true,
	// Campaign mail is theirs once the book holds a campaign conversation of theirs.
	campaigns: (h, accounts) => h.some(k => k.startsWith("email:")) && accounts.some(a => a.startsWith("campaigns:")),
	linkedin: h => h.some(k => k.startsWith("linkedin:")),
};

/**
 * One person's channels, read now, and whether a mail may leave to them. `draftCreatedAt`: when the text was
 * written; `goAt`: when the founder said yes, when known; `now`: the moment judged. `kit` (`read`, `covered`, `newSince` of conversations.cjs) and `rules`: a test's own.
 */
async function sendCheck(personKey, { draftCreatedAt, goAt, now = new Date(), kit, rules = numbers() } = {}) {
	const at = new Date(now).toISOString(), nowMs = time(now), reasons = [], channels = {};
	const refuse = () => ({ ok: false, at, reasons, channels });
	let got, x;
	try { x = kit ?? conversations(); got = await x.read(personKey); }
	catch (e) { reasons.push(`their channels could not be read: ${String(e.message ?? e).trim().split("\n").pop().slice(0, 200)}`); return refuse(); }
	if (!got?.found?.key) { reasons.push(`the book holds ${got?.found?.people ? "several people" : "nobody"} under ${personKey}: no channel was read`); return refuse(); }
	const { person, handles = [], stand = new Map(), units = [] } = got;
	const accounts = [...stand.keys()].filter(k => k.startsWith(`${person}\n`)).map(k => k.slice(person.length + 1));

	// a. every channel they have was read
	for (const [name, c] of Object.entries(got.channels ?? {})) {
		const mine = units.filter(u => u.channel === name), last = mine.flatMap(u => u.events).sort((p, q) => p.at.localeCompare(q.at)).at(-1);
		const why = c.failed ? `failed, ${c.failed}` : c.notRead;
		const personal = !c.failed && x.covered(got.personal, name);
		channels[name] = { read: why ? `no: ${why}` : "yes", ...(last ? { last: { at: last.at, by: last.out ? "founder" : "them" } } : {}) };
		if (why && !personal && (HAS[name] ?? (() => true))(handles, accounts)) reasons.push(`${name} could not be read (${why}): nothing leaves while a channel of theirs is unread`);
	}

	const lines = units.flatMap(u => u.events.map(e => ({ ...e, channel: u.channel })));
	const lastOf = list => list.map(e => e.at).sort().at(-1);
	const ours = lines.filter(e => e.out), theirs = lines.filter(e => !e.out);
	const lastOurs = lastOf(ours), lastTheirs = lastOf(theirs);

	// b. they wrote after the text was written, or a line of theirs nobody answered was never read
	const written = draftCreatedAt == null ? null : time(draftCreatedAt);
	if (draftCreatedAt != null && written === null) reasons.push(`the time the text was written cannot be read (${String(draftCreatedAt).slice(0, 40)})`);
	const unread = new Set(units.flatMap(u => x.newSince(u, stand.get(`${person}\n${u.account}`)).map(e => e.externalId ?? `${u.account}\n${e.at}`)));
	for (const u of units) {
		const mine = u.events.filter(e => !e.out), late = written === null ? [] : mine.filter(e => time(e.at) > written);
		const open = mine.filter(e => !late.includes(e) && (!lastOurs || e.at > lastOurs));
		if (late.length) reasons.push(`they wrote on ${u.channel} at ${late.at(-1).at}, after this text was written (${new Date(written).toISOString()}): read it, then write the text again`);
		else if (open.length && written === null) reasons.push(`their line of ${open.at(-1).at} on ${u.channel} is not answered, and nothing says this text was written after it`);
		else if (open.some(e => unread.has(e.externalId ?? `${u.account}\n${e.at}`))) reasons.push(`their line of ${open.at(-1).at} on ${u.channel} is not answered and was never read into the book: run fresh.cjs for them, read it, then write the text again`);
	}

	// c. a message of ours still waits for its answer
	const wait = rules.answerWaitWorkingDays?.value;
	const wrote = ours.filter(e => e.channel !== "calls"), lastWrote = wrote.sort((p, q) => p.at.localeCompare(q.at)).at(-1);
	if (!Number.isFinite(wait)) reasons.push("rules.json holds no `answerWaitWorkingDays`: how long a message of ours waits for its answer is unknown");
	else if (lastWrote && !(lastTheirs && lastTheirs > lastWrote.at)) {
		const until = workingDays(lastWrote.at, wait);
		if (at.slice(0, 10) < until) reasons.push(`we already wrote to them on ${lastWrote.channel} at ${lastWrote.at} and they have not answered: a message of ours waits ${wait} working days for its answer (until ${until})`);
	}

	// d. the founder's go has not expired
	const life = rules.goMaxAgeHours?.value;
	if (goAt != null) {
		const went = time(goAt);
		if (went === null) reasons.push(`the time of the founder's go cannot be read (${String(goAt).slice(0, 40)})`);
		else if (!Number.isFinite(life)) reasons.push("rules.json holds no `goMaxAgeHours`: how long a go lasts is unknown");
		else if (nowMs - went > life * 3600000) reasons.push(`the founder's go of ${new Date(went).toISOString()} is older than ${life} hours: ask him again`);
	}
	return { ok: reasons.length === 0, at, reasons, channels };
}

module.exports = { sendCheck, workingDays };
