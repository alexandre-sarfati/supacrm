// THE REGISTER, COUNTED: how a person and the founder write to each other, from their raw messages, by code alone.
// Five lines (`language:`, `address:`, `greeting:`, `they write:`, `we wrote:`), each starting with what a writer
// applies (the language, tu or vous) and then the counts it rests on; every day named is the day of the message it
// was read in, never the day of the read. Counted at use, never stored apart from the brief (brief.cjs, over every
// channel).
const WRITTEN = ["whatsapp", "gmail", "linkedin"]; // where the founder and the person write to each other by hand
const LAST = 40; // messages counted each way
const MAX = 700; // the book's maximum for `register`

const day = at => at.slice(0, 10);
const clip = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

const TU = /(?<!\p{L})(?:(?:tu|toi|ton|ta|tes|te)(?![\p{L}'’])|t['’](?=\p{L}))/giu;
const VOUS = /(?<!\p{L})(?:vous|votre|vos)(?!\p{L})/giu;
const FR = /(?<!\p{L})(?:le|la|les|je|pas|est|pour|que|une|des|c'est|merci|bonjour|salut|de|et|un|du|avec|ce|sur|il|nous|ne|au|tu|vous)(?!\p{L})/giu;
const EN = /(?<!\p{L})(?:the|and|is|you|for|that|this|with|thanks|hi|hello|to|of|it|we|your|are|be|have|will)(?!\p{L})/giu;
const GREET = /^\s*(?:salut|bonjour|bonsoir|hello|hi|hey|coucou|cher|chère|dear)(?!\p{L})/iu;
const NAME = /^ +@?\p{Lu}[\p{L}-]+/u; // the first name after it, by its capital
/** How a message opens: its greeting word and the name after it, or null. */
const greetingOf = t => { const g = GREET.exec(t)?.[0]; return g ? `${g}${NAME.exec(t.slice(g.length))?.[0] ?? ""}`.trim() : null; };
const EMOJI = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const count = (re, s) => (s.match(re) ?? []).length;
/** What the person typed: no subject line, no group or media label, no quoted history. */
const body = text => String(text ?? "").replace(/^Subject:.*\n?/, "").replace(/^\[group [^\]]*\]\s*/, "").replace(/^\[voice note\]\s*/, "").split("[quoted history")[0].trim();
/** A message written to several people (a customer's group): its vous is a plural, so it says nothing of tu or vous. */
const toSeveral = e => /^\[group /.test(String(e.text ?? ""));

/** One direction, over its newest `LAST` messages: language, tu and vous with their last day, the usual greeting, how long, the last message. */
function measure(events) {
	const ev = events.filter(e => body(e.text)).slice(-LAST);
	if (!ev.length) return null;
	const texts = ev.map(e => body(e.text));
	// A message is French or English by its own words; the language is the one most messages are in (one long forwarded mail does not decide).
	const votes = texts.map(t => count(FR, t) - count(EN, t));
	const fr = votes.filter(v => v > 0).length, en = votes.filter(v => v < 0).length;
	// Tu and vous message by message: a message votes once, and a vous said to a group does not vote.
	const says = (re, i) => count(re, texts[i]) > 0 && !(re === VOUS && toSeveral(ev[i]));
	const lastWith = re => { for (let i = ev.length - 1; i >= 0; i--) if (says(re, i)) return `${ev[i].channel} ${day(ev[i].at)}`; return null; };
	const greets = new Map();
	for (const t of texts) { const g = greetingOf(t); if (g) greets.set(g.toLowerCase(), { said: g, n: (greets.get(g.toLowerCase())?.n ?? 0) + 1 }); }
	const top = [...greets.values()].sort((a, b) => b.n - a.n)[0];
	const lengths = texts.map(t => t.length).sort((a, b) => a - b);
	const last = ev.at(-1);
	return {
		n: ev.length, language: fr > 2 * en ? "French" : en > 2 * fr ? "English" : fr + en === 0 ? "too little to tell" : `mixed (French in ${fr} of ${ev.length} messages, English in ${en})`,
		tu: texts.filter((_, i) => says(TU, i)).length, vous: texts.filter((_, i) => says(VOUS, i)).length, lastTu: lastWith(TU), lastVous: lastWith(VOUS), greeting: top ? `"${top.said}" (${top.n} of ${ev.length})` : `no greeting (0 of ${ev.length})`,
		median: lengths[lengths.length >> 1], emoji: texts.filter(t => EMOJI.test(t)).length, last: quote => `"${clip(texts.at(-1), quote)}" (${last.channel} ${day(last.at)})`, where: `(${last.channel} ${day(last.at)})`,
	};
}

/** Tu or vous as one direction says it: the one more messages hold; as many of each: the one said last; neither: null. */
const said = m => !m || m.tu + m.vous === 0 ? null : m.tu > m.vous ? "tu" : m.vous > m.tu ? "vous" : (m.lastTu?.slice(-10) ?? "") >= (m.lastVous?.slice(-10) ?? "") ? "tu" : "vous";

/**
 * The five lines of `register`, from the messages the two wrote each other by hand (the campaign tool's mails only
 * when nothing else). `units`: `{ channel, events }`, events with their text. The language is the one they write
 * (the founder's when they wrote nothing); tu or vous is the founder's own to them, theirs when he used neither.
 * `nothing`: what the five lines say when no such message exists.
 */
function register(units, nothing = "never talked; the default of the founder's voice file applies") {
	const events = chs => units.filter(u => chs.includes(u.channel)).flatMap(u => u.events.map(e => ({ ...e, channel: u.channel }))).sort((a, b) => a.at.localeCompare(b.at));
	let ev = events(WRITTEN);
	if (!ev.length) ev = events(["campaigns"]);
	const ours = measure(ev.filter(e => e.out)), theirs = measure(ev.filter(e => !e.out));
	if (!ours && !theirs) return ["language", "address", "greeting", "they write", "we wrote"].map(l => `${l}: unknown: ${nothing}`).join("\n");
	const known = m => m && /^(French|English)$/.test(m.language) ? m.language : null;
	const language = known(theirs) ?? known(ours) ?? theirs?.language ?? ours.language;
	const each = (who, m) => !m ? `${who}: no message` : m.language === "English" ? `${who}: English, no tu or vous to count` : `${who}: tu in ${m.tu}${m.lastTu ? ` (last ${m.lastTu})` : ""}, vous in ${m.vous}${m.lastVous ? ` (last ${m.lastVous})` : ""}`;
	const address = language === "English" ? "first name, English has no tu or vous" : said(ours) ?? (said(theirs) ? `${said(theirs)}, as they write (the founder used neither)` : "unknown, neither tu nor vous written yet");
	const voice = ev.filter(e => !e.out && /\[voice note/.test(e.text));
	// The book's maximum: the two quoted messages give way first.
	const lines = quote => [
		`language: ${language}: they write ${theirs ? `${theirs.language} ${theirs.where}` : "nothing yet"}; the founder writes ${ours ? `${ours.language} ${ours.where}` : "nothing yet"}`,
		`address: ${address}. ${each("Founder to them", ours)}; ${each("them to founder", theirs)}. Messages of the last ${LAST} each way; a vous in a group is not counted`,
		`greeting: the founder opens with ${ours?.greeting ?? "nothing: no message"}; they open with ${theirs?.greeting ?? "nothing: no message"}`,
		`they write: ${theirs ? `median ${theirs.median} characters, emoji in ${theirs.emoji} of ${theirs.n}, voice notes ${voice.length}${voice.length ? ` (last ${day(voice.at(-1).at)})` : ""}; last: ${theirs.last(quote)}` : "nothing yet"}`,
		`we wrote: ${ours ? ours.last(quote) : "nothing yet"}`,
	].map(l => l.replace(/\s+/g, " ").trim()).join("\n");
	return [140, 90, 50, 20].map(lines).find(t => t.length <= MAX) ?? lines(20).slice(0, MAX);
}

module.exports = { register };
