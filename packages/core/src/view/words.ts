/**
 * THE BOARD'S PLAIN WORDS: the one place a code name of the rules becomes what a founder reads, and a date becomes
 * a day. What is specific to one product (how its signals read in a timeline, which counts a panel shows, where its
 * own admin keeps a customer) is its catalogue's `board` section, never written here. Pure.
 */
import type { Config } from "../config.ts";
import { WORKING_DAY_HOURS, localDay, signalDef } from "@gtmsync/rules";
import type { BoardColumn, Channel, Entrance, Outcome, Rulebook, Stage } from "@gtmsync/rules";

/** What a product's catalogue may say for its board: all optional, the core words stand without it. */
type BoardWords = {
  /** A signal as a line of a person's timeline ("Opened the checkout, did not pay"). Default: the catalogue's own line. */
  signals?: Record<string, string>;
  /** The counts a person's panel shows, in this order, when above zero. */
  numbers?: { metric: string; label: string }[];
  /** Where the customer keeps this account: `{id}` is the account's id. */
  links?: { label: string; href: string }[];
  /** The board's own names: a column's title and the line under it, by column. Default: `vocabularyOf`. */
  columns?: Partial<Record<BoardColumn, { title?: string; rule?: string }>>;
  /** The names of the three ways in ("Who"), by entrance. Default: `vocabularyOf`. */
  lanes?: Partial<Record<Entrance, string>>;
  /** What the team calls its assistant in "Brief written with Ben's …". Default: "assistant". */
  assistant?: string;
};

/** The `board` section of a catalogue, when it has one. */
export const boardWords = (catalogue: object): BoardWords => ("board" in catalogue && typeof catalogue.board === "object" && catalogue.board !== null ? catalogue.board : {});

export const CHANNEL_WORDS: Record<Channel, string> = { email: "Email", linkedin: "LinkedIn", call: "Phone call", meeting: "Meeting", whatsapp: "WhatsApp", chat: "Chat", event: "Event" };

const OUTCOME_WORDS: Record<Outcome, string> = {
  sent: "Sent, waiting",
  talked: "Talked",
  no_answer: "No answer",
  replied: "They replied",
  booked: "Call booked",
  proposed: "Proposal sent",
  declined: "They said no",
  accepted: "They said yes",
  skipped: "Skipped, not worth it",
  planned: "Planned",
  resolved: "Request closed",
  let_be: "Left as it is",
  decided: "Decided by a member",
};

const STAGE_WORDS: Record<string, string> = { trial: "In trial", trial_ended: "Trial ended", card_failed: "Card failed", paying: "Paying", churned: "Left", cold: "Not signed up" };
/** Where a person is with the product, in two words: every activation stage of a free account is "Never paid". */
const stageWords = (stage: Stage): string => STAGE_WORDS[stage] ?? "Never paid";

/** The board's columns, left to right: the name, and the fact that puts a person there. */
export const COLUMN_WORDS: Record<BoardColumn, { title: string; rule: string }> = {
  to_contact: { title: "To contact", rule: "Worth a founder's time, nothing done yet" },
  contacted: { title: "Contacted", rule: "Written to or called, no answer yet" },
  talking: { title: "In conversation", rule: "They answered" },
  meeting: { title: "Meeting", rule: "A call is booked" },
  trial: { title: "Proposal or trial", rule: "A proposal is out, or they answered and are in a trial now" },
  won: { title: "Won", rule: "Pays after we reached out" },
  lost: { title: "Lost", rule: "Said no, or left" },
};

const ENTRANCE_WORDS: Record<Entrance, string> = { signup: "Product signups", customer: "Customers at risk", cold: "Cold" };

/**
 * A WORKSPACE'S OWN WORDS for its board. One that reads a product (a source in its config, or an account in its book: sign-ups, trials, payments)
 * keeps the product's words: "Proposal or trial", "Never paid", the three ways in, the priority number. One that
 * reads none (every new workspace) gets the plain ones: New, Contacted, In conversation, Meeting, Proposal, Won and
 * Lost, no word about an account nobody has, no number nobody set. The catalogue's `board` section renames either.
 */
export type Vocabulary = { product: boolean; /** Why now, as this workspace reads it: without a product nobody is "cold". */ why: (why: string) => string; columns: Record<BoardColumn, { title: string; rule: string }>; lanes: Record<Entrance, string>; stage: (stage: Stage) => string };
const PLAIN_COLUMNS: Record<BoardColumn, { title: string; rule: string }> = {
  ...COLUMN_WORDS,
  to_contact: { title: "New", rule: "A reminder is set, nothing done yet" },
  trial: { title: "Proposal", rule: "A proposal is out" },
  won: { title: "Won", rule: "They said yes" },
  lost: { title: "Lost", rule: "They said no" },
};
const PLAIN_LANES: Record<Entrance, string> = { signup: "Signed up", customer: "Customers", cold: "Leads" };
/** `fed`: somebody in the book has an account of the product (a feed written without a configured source). */
export function vocabularyOf(cfg: { sources: readonly unknown[]; catalogue: object }, fed = false): Vocabulary {
  const product = fed || cfg.sources.length > 0;
  const own = boardWords(cfg.catalogue);
  const base = product ? COLUMN_WORDS : PLAIN_COLUMNS;
  return {
    product,
    why: (why) => (product || why !== "Cold, no signal yet" ? why : "Nothing new from them yet"),
    columns: Object.fromEntries(Object.entries(base).map(([id, words]) => [id, { ...words, ...own.columns?.[id as BoardColumn] }])) as Vocabulary["columns"],
    lanes: { ...(product ? ENTRANCE_WORDS : PLAIN_LANES), ...own.lanes },
    stage: (stage) => (product || stage !== "cold" ? stageWords(stage) : ""),
  };
}

/** They spoke or decided (a reply, a no, a yes); anything else is ours. */
export const isTheirs = (t: { outcome: string }): boolean => t.outcome === "replied" || t.outcome === "declined" || t.outcome === "accepted";

/** One thing done, in a few words: "Phone call: no answer", "Call booked", "Proposal sent", "They replied (email)". */
export function touchWords({ channel, outcome }: { channel: Channel; outcome: Outcome }): string {
  // Something that happened in a tool (a form filled, a checkout completed): the line itself says what.
  if (channel === "event") return CHANNEL_WORDS.event;
  if (outcome === "booked" || outcome === "proposed" || outcome === "declined" || outcome === "accepted" || outcome === "skipped" || outcome === "planned" || outcome === "let_be") return OUTCOME_WORDS[outcome];
  const brand = channel === "linkedin" || channel === "whatsapp";
  if (outcome === "replied") return `${OUTCOME_WORDS.replied} (${brand ? CHANNEL_WORDS[channel] : CHANNEL_WORDS[channel].toLowerCase()})`;
  return `${CHANNEL_WORDS[channel] ?? channel}: ${(OUTCOME_WORDS[outcome] ?? outcome).toLowerCase()}`;
}

/** A thing done as the head of its line in a person's timeline: "Email sent", "Meeting", "They replied (email)". */
export function lineWords(touch: { channel: Channel; outcome: Outcome }): string {
  const { channel, outcome } = touch;
  if (outcome === "sent" && channel === "email") return "Email sent";
  if (outcome === "sent" && (channel === "linkedin" || channel === "whatsapp" || channel === "chat")) return `${CHANNEL_WORDS[channel]} message sent`;
  if (outcome === "talked" && (channel === "meeting" || channel === "call")) return CHANNEL_WORDS[channel];
  return touchWords(touch);
}

/** How a line names its own channel at its start ("WhatsApp: …", "Email: …", "Call +33…"). */
const CHANNEL_HEAD: Record<Channel, string> = { whatsapp: "whatsapp", email: "e-?mail|mail", call: "phone call|call|phone", linkedin: "linkedin", meeting: "meeting|meet", chat: "chat", event: "event" };

/** A sequence's own label before a reminder ("Touch 2 (value): Check her reply"): an assistant's bookkeeping, not what to do. */
const STEP_HEAD = /^(?:touch|step) \d+(?: \([^)]*\))?\s*:\s*/i;

/**
 * A line as a page shows it beside its channel's chip: without the channel's own word at its start, which the chip
 * already says ("WhatsApp: tell David…" reads "Tell David…"), and without a sequence's label before it. The word goes when a colon follows it, or a phone
 * number ("Call +33 6…"); "Call back Hugo" keeps its verb. What is stored is untouched.
 */
export function withoutChannel(whole: string, channel: Channel): string {
  const clean = cleanMail(whole);
  const text = clean.replace(STEP_HEAD, "") || clean;
  const rest = new RegExp(`^(?:${CHANNEL_HEAD[channel] ?? channel})(?:\\s*:\\s*|\\s+(?=[+\\d]))`, "i").exec(text);
  if (!rest || rest[0].length >= text.length) return text;
  const said = text.slice(rest[0].length);
  return said[0]!.toUpperCase() + said.slice(1);
}

/** A wait in the unit a person counts in: hours under two working days, then whole working days. */
export const waitedWords = (hours: number): string => (hours < 2 * WORKING_DAY_HOURS ? `${n(hours)} h` : `${n(Math.floor(hours / WORKING_DAY_HOURS))} working days`);

/** A rule's reasons as one sentence a page shows: their ISO days in words, a capital first. */
export function reasonWords(reasons: readonly string[], now: Date, timeZone: string): string {
  const said = reasons.join("; ").replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => dayWords(new Date(`${d}T12:00:00Z`), now, timeZone));
  return said.slice(0, 1).toUpperCase() + said.slice(1);
}

/** The first sentence of a line: up to the first ". ", "! ", "? " or line break; the whole line when it has none. A card shows this, the panel the whole line. */
export const firstSentence = (text: string): string => /^[^\n]*?[.!?](?= |\n|$)|^[^\n]*/.exec(text.trim())![0];

const SUPPORT_HEAD = /^Support \([^)]*\): /;
/** A support line in the story of a request: "They asked: the export fails", "We answered", "Request closed: seat added". */
export function supportWords({ outcome, note }: { outcome: Outcome; note: string | null }): string {
  // A line of `support` repeats what they asked: said once, on the line where they asked it.
  const said = gistOf(SUPPORT_HEAD.test(note ?? "") && outcome !== "replied" ? null : note?.replace(SUPPORT_HEAD, ""));
  const head = outcome === "replied" ? "They asked" : outcome === "sent" ? "We answered" : OUTCOME_WORDS[outcome];
  return said ? `${head}: ${said}` : head;
}

/** A signal as a timeline line: the product's own wording, else the catalogue's line. */
export const signalWords = (book: Rulebook, words: BoardWords, kind: string): string => words.signals?.[kind] ?? signalDef(book, kind).line ?? signalDef(book, kind).did;

/** "1,234". */
export const n = (v: number): string => v.toLocaleString("en-GB");

/** A count with its noun, never "1 people": "1 person", "37 people", "1,204 lines". */
export const count = (v: number, one: string, many: string): string => `${n(v)} ${v === 1 ? one : many}`;

export const SIGN: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };
const PER: [RegExp, string][] = [[/^ a month$/, "/mo"], [/^ a year$/, "/yr"], [/^ for the first month$/, " first mo"]];

/** Every amount in one form, whatever wrote it ("99 EUR", "EUR 1,440 a month", "CHF 900 for the first month"): "€99", "€1,440/mo", "CHF 900 first mo". */
export const shortAmount = (text: string): string => amount(text, (rest) => PER.find(([re]) => re.test(rest))?.[1] ?? rest);

/** The same amount where there is room for its words (a person's panel): "€520 a month", "CHF 900 for the first month". */
export const amountWords = (text: string): string => amount(text, (rest) => rest);

function amount(text: string, said: (rest: string) => string): string {
  const m = /^([A-Z]{3}) ([\d.,\s]+?)( .*)?$/.exec(text) ?? /^([\d.,\s]+?) ([A-Z]{3})( .*)?$/.exec(text);
  if (!m) return text;
  const [code, figure] = /^[A-Z]/.test(m[1]!) ? [m[1]!, m[2]!] : [m[2]!, m[1]!];
  return `${SIGN[code] ?? `${code} `}${figure.trim()}${said(m[3] ?? "")}`;
}

/** On a card: the figure and its rhythm, nothing else ("CHF 900"); what it is for is in the person's panel. */
export const cardAmount = (text: string): string => /^\S+?[\d.,]+(?:\/(?:mo|yr))?|^[A-Z]{3} [\d.,]+(?:\/(?:mo|yr))?/.exec(shortAmount(text))?.[0] ?? shortAmount(text);

/** "5 Dec", with the year when it is not this one. Days are the team's (`config.timezone`). */
export function dayWords(d: Date, now: Date, timeZone: string): string {
  const year = (x: Date) => x.toLocaleDateString("en-GB", { year: "numeric", timeZone });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: year(d) === year(now) ? undefined : "numeric", timeZone });
}

/** "today", "yesterday", "3 days ago", then the date. */
export function agoWords(d: Date, now: Date, timeZone: string): string {
  const days = localDay(now, timeZone) - localDay(d, timeZone);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return days < 30 ? `${days} days ago` : dayWords(d, now, timeZone);
}

/**
 * An instant said for the team, in its time zone: "just now", "12 min ago", "today 21:45", "yesterday 09:10", then the
 * day as every other page writes it, "2 Dec, 09:10". Said on the server, so the page and the browser never disagree.
 */
export function momentWords(iso: string | null, timeZone: string, now: Date): string {
  if (!iso) return "never";
  const at = new Date(iso);
  const mins = Math.round((now.getTime() - at.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const time = at.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
  const days = localDay(now, timeZone) - localDay(at, timeZone);
  return `${days === 0 ? "today" : days === 1 ? "yesterday" : `${dayWords(at, now, timeZone)},`} ${time}`;
}

/** A deadline as a founder reads it: "today", "tomorrow", "in 3 days (8 Dec)", "2 days late (1 Dec)"; `short` is the same without the date. */
export function deadlineWords(deadline: Date, now: Date, timeZone: string): { text: string; short: string; late: boolean } {
  const days = localDay(deadline, timeZone) - localDay(now, timeZone);
  const short = days < 0 ? `${-days} ${days === -1 ? "day" : "days"} late` : days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return { text: `${short} (${dayWords(deadline, now, timeZone)})`, short, late: days < 0 };
}

const GIST_MAX = 70;

/**
 * A mail an assistant sent is logged "<subject> (thread …, message …); gist: <how it starts>; sent by …": what was
 * said is the gist, the subject is only its envelope. A collected mail or WhatsApp line is read the same way
 * (`mailSaid`, `whatsappSaid`). Any other note is read as it is.
 */
export const saidIn = (note: string): string => cleanMail(/; gist: (.+?)(?:; sent by |$)/s.exec(note)?.[1] ?? mailSaid(note) ?? whatsappSaid(note));

/** Where a mail quotes the one before it: "On <date> … wrote:", "Le <date> … a écrit :", an "Original Message" rule, a forwarded head. */
const QUOTED = /(?:\bOn\b[^\n]{0,200}?\d[^\n]{0,200}?\bwrote\s?:|\bLe\b[^\n]{0,200}?\d[^\n]{0,200}?\ba écrit\s?:|-{2,}\s*(?:Original Message|Message d'origine)\s*-{2,}|^(?:From|De)\s?:[^\n]*\n(?:Sent|Envoyé|Date)\s?:).*/ms;
/**
 * WHAT A MAIL PROGRAM ADDS IS NOT THEIR WORDS: the quoted history, "[image: …]", "[cid:…]", "<https://…>" and the
 * asterisks of bold. Cleaned as a page is made; what is stored is untouched. A cut note may leave a marker open.
 */
export const cleanMail = (text: string): string =>
  text
    .replace(QUOTED, "")
    .replace(/^[ \t]*>.*(?:\n|$)/gm, "")
    .replace(/\[(?:image|cid):[^\]\n]*\]?/gi, "")
    .replace(/<(?:https?:\/\/|mailto:)[^>\s]*>?/gi, "")
    .replace(/(?<![\w*])\*{1,2}(?=[^\s*])([^*\n]*?[^\s*])\*{1,2}(?![\w*])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

/** A calendar's notice by its mail subject, or as the calendar's own line writes it: "Cancelled: …", "Accepted: …", "Invitation: … @ Tue 8 Dec". */
const NOTICE = /^(?:Subject ")?(?:(?:Accepted|Tentatively accepted|Declined|Cancell?ed(?: event)?|Updated invitation(?: with note)?|Accepté|Acceptée|Refusé|Refusée|Invitation acceptée|Invitation refusée|Invitation mise à jour|Événement annulé|Annulé)\s?:|(?:Invitation|Updated)\s?:(?=[^\n]*(?: @ | - \S+ \d{1,2} \S+ \d{4})))/i;
/**
 * A LINE THAT IS SOMETHING THAT HAPPENED, not a message from them: a meeting cancelled or moved on their calendar, an
 * invitation answered by mail, an invitation accepted on LinkedIn. Nobody owes it an answer.
 */
export const isNotice = (t: { channel: Channel; outcome: string; note?: string | null }): boolean =>
  t.outcome === "replied" &&
  (t.channel === "meeting" || (t.channel === "email" && NOTICE.test(t.note ?? "")) || (t.channel === "linkedin" && (t.note ?? "").startsWith("Accepted your invitation")));

/** Said in a WhatsApp group, in any of the ways a line has named it: it was not said to us alone. */
export const inGroup = (t: { channel: Channel; note?: string | null }): boolean =>
  t.channel === "whatsapp" && /^\[group |\((?:[^()"”]*, )?group [^"”]*\)$|\bwrote in the group /.test(t.note ?? "");

/** One part of a refusal, accents and punctuation gone. */
const REFUSAL = /^(?:(?:and |but )?(?:no|nope|non|no thanks?|no thank you|non merci|not interested|not for me|(?:i m|i am|we re|we are) not interested|(?:non )?pas interesse(?:e|s|es)?|(?:je ne suis|je suis|nous ne sommes) pas interesse(?:e|s|es)?|(?:ca )?(?:ne )?m interesse pas|stop|unsubscribe(?: me)?|remove me(?: from (?:your|the|this) (?:mailing )?list)?|(?:me )?(?:desabonnez|desinscrivez)(?: moi)?|desinscription))(?: thanks| thank you| merci(?: beaucoup)?| sorry| for me)?$/;
/** What may stand around a refusal without making it anything else. */
const POLITE = /^(?:(?:hi|hello|hey|bonjour|salut)(?: \p{L}+)?|thanks?|thank you(?: very much)?|thanks anyway|merci(?: beaucoup| a vous| quand meme)?|sorry|desolee?|bonne (?:journee|soiree|continuation)|belle journee|good luck)$/u;
/** A sign-off: what follows it is a signature. */
const SIGNOFF = /^(?:best(?: regards)?|kind regards|regards|cheers|cordialement|bien a vous|sent from my .*|envoye de mon .*)$/;

/**
 * THE MESSAGE IS A PLAIN NO, the whole of it once the quoted history and the signature are gone: "no", "non merci",
 * "not interested", "stop". Anything more ("No problem, Tuesday", "No, but call me in March") is not: it is answered.
 */
export function isRefusal(note: string): boolean {
  const said = unquoted(saidIn(note).replace(/^\[group [^\]]*\]\s*/, "").replace(/^(?:WhatsApp|Email|E-mail|LinkedIn)\s?:\s*/i, ""));
  // A signature under its "-- " line, or a name alone after a blank line.
  const body = said.split(/^-- ?$| -- /m)[0]!.replace(/\n\s*\n\s*\p{Lu}[\p{L}'.-]*(?: \p{Lu}[\p{L}'.-]*){0,3}\s*$/u, "");
  // Cut short, it is not the whole message.
  if (/…$|\.{3}$/.test(body.trim())) return false;
  let refused = false;
  for (const part of body.split(/[.!?;,\n]+| [-–—] /)) {
    const words = part.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!words) continue;
    if (REFUSAL.test(words)) refused = true;
    else if (refused && SIGNOFF.test(words)) return true;
    else if (!POLITE.test(words) && !SIGNOFF.test(words)) return false;
  }
  return refused;
}

/** A mail as a collector writes it, `Subject "<subject>": "<its first words>"; mailbox <ours>`: the words, else the subject. Null for any other note. */
function mailSaid(note: string): string | null {
  // The kit writes the words in quote marks, a campaign's push without them.
  const mail = /^Subject "(.*?)"(?:: (.*?))?(?:; mailbox \S+)?$/s.exec(note);
  return mail ? (mail[2] ?? mail[1]!) : null;
}

/** Who wrote, where and what kind, as the kit's collector once opened a WhatsApp line: "The founder wrote in the group Acme x Ours, a voice note: …". */
const WHATSAPP_HEAD = /^(?:They|The founder|A teammate) wrote(?: in the group [^:"“]*?)?(?:, (a voice note|an image|a (?:video|document|sticker)))?(?:: |$)/;
/** Where and what kind, as the collector closes a line now: "… (voice note, group Acme x Ours)". */
const WHATSAPP_TAIL = / \((?:voice note|group )[^"”]*\)$/;
/** A message with no words of anybody: what it was is a fact, never a quote. */
const MEDIA_ONLY = /^(?:A voice note|An image|A (?:video|document|sticker))$/;
/**
 * A WHATSAPP LINE IS THE MESSAGE: what was said, without who wrote it (the line's outcome says so) or the group it was
 * said in. A picture or a voice note with no words stays named ("An image"). Any other note is read as it is.
 */
function whatsappSaid(note: string): string {
  const head = WHATSAPP_HEAD.exec(note);
  if (!head) return note.replace(WHATSAPP_TAIL, "");
  const kind = head[1] ?? "";
  return note.slice(head[0].length) || kind.slice(0, 1).toUpperCase() + kind.slice(1);
}

/**
 * WHAT A THING DONE WAS, from its note, by rule: the note's first clause (up to the end of its first sentence, a
 * semicolon or an opening bracket), cut at a word once it runs past 70 characters.
 */
export function gistOf(note: string | null | undefined): string | null {
  const text = saidIn(note ?? "").replace(/\s+/g, " ").trim();
  const end = text.search(/[.!?;](?= |$)| \(/);
  const clause = (end < 0 ? text : text.slice(0, end)).trim();
  if (clause.length <= GIST_MAX) return clause || null;
  const cut = clause.slice(0, GIST_MAX);
  const word = cut.lastIndexOf(" ");
  return `${(word > 0 ? cut.slice(0, word) : cut).replace(/[,:;]$/, "")}…`;
}

/** A head the collector or a founder writes before a quote ("Wrote in Slack: …", "WhatsApp: …"): short, no quote mark of its own; the colon of an hour ("11:30") is none. */
const SAID_HEAD = /^([^:"“”]{1,40}):(?!\d)\s*["“]?(.+?)["”]?$/s;
/** A line that opens on words in quote marks ("\"Sure\"; his whole answer…"): those words, without their marks; a quote cut before its end loses its opening mark. */
const unquoted = (said: string): string => /^["“](.+)["”]$/s.exec(said)?.[1] ?? /^["“]([^"”]+)["”]/.exec(said)?.[1] ?? said.replace(/^["“]/, "");
const lowerFirst = (s: string) => s.slice(0, 1).toLowerCase() + s.slice(1);

/**
 * Their own answer, in their words: what "They said" keeps. A reply always; a yes or a no only when its note is their
 * words, not our own note of how it ended ("Closed: …", "Parked: …").
 */
export function saidByThem(t: { channel: Channel; outcome: string; note: string | null | undefined }): boolean {
  if (t.outcome === "replied") return true;
  if (t.outcome !== "declined" && t.outcome !== "accepted") return false;
  const quotable = t.channel === "email" || t.channel === "whatsapp" || t.channel === "linkedin" || t.channel === "chat";
  return quotable && !!t.note && !SAID_HEAD.test(firstSentence(t.note));
}

/**
 * A member as a line's doer, said to whoever reads: "You" for their own, the other's first name, else "We". A read
 * with no member behind it is "You" where the workspace has only one.
 */
export function usOf(cfg: Pick<Config, "owners" | "former">, viewer: string | null, by: string | null | undefined): string {
  if (by && (by === viewer || (viewer === null && cfg.owners.length <= 1))) return "You";
  return [...cfg.owners, ...(cfg.former ?? [])].find((o) => o.key === by)?.name.split(/\s+/)[0] ?? "We";
}

/**
 * A thing done in the voice of a person's page: who did what to whom, by their first name ("You called Maya", "Maya
 * wrote on WhatsApp", "Maya filled the demo form"), and what was said, word for word, as its own quote. `from` is
 * whose act it was (`them` or `us`); the quote is the note's first sentence, without the head a channel wrote before it,
 * and `quoted` says whether it is somebody's own words (a message) or a fact (a call's note, a proposal, a tool's record).
 */
export function voiceOf(t: { channel: Channel; outcome: Outcome; note: string | null | undefined }, first: string, from: "us" | "them" | "product", /** Who on our side did it or was written to (`usOf`). */ us = "You"): { act: string; quote: string | null; quoted: boolean } {
  const me = us === "You" ? "you" : us === "We" ? "us" : us;
  const said = t.note ? firstSentence(saidIn(t.note)) : "";
  const head = SAID_HEAD.exec(said);
  const { channel: c, outcome: o } = t;
  const quote = head?.[2] ?? (unquoted(said) || null);
  // Words somebody wrote are quoted; a call's or a meeting's note, a proposal, a member's decision, what a tool recorded or a picture with no words is a fact about it.
  const quoted = (c === "email" || c === "whatsapp" || c === "linkedin" || c === "chat") && (o === "sent" || o === "replied" || o === "declined" || o === "accepted") && !(c === "whatsapp" && MEDIA_ONLY.test(said));
  // Something that happened in a tool (a form filled, a checkout paid): its head is the act, done by them ("Filled your form: 40 seats").
  if (c === "event") return { act: said ? `${first} ${lowerFirst(head?.[1] ?? said)}` : `${first} did something in a tool`, quote: head?.[2] ?? null, quoted: false };
  if (o === "declined") return { act: `${first} said no`, quote, quoted };
  if (o === "accepted") return { act: `${first} said yes`, quote, quoted };
  if (o === "booked") return { act: from === "them" ? `${first} booked a call` : `${us} booked a call with ${first}`, quote, quoted };
  if (o === "proposed") return { act: `${us} sent ${first} a proposal`, quote, quoted };
  if (from === "them" || o === "replied") {
    const act = c === "call" ? `${first} called ${me}` : c === "meeting" ? `${us} met ${first}` : c === "whatsapp" ? `${first} wrote on WhatsApp` : c === "linkedin" ? `${first} replied on LinkedIn` : `${first} wrote to ${me}`;
    return { act, quote, quoted };
  }
  if (o === "no_answer") return { act: c === "call" ? `${us} called ${first}, no answer` : `${first} did not answer`, quote, quoted };
  if (o === "sent" || o === "talked") {
    const act = c === "call" ? `${us} called ${first}` : c === "meeting" ? `${us} met ${first}` : c === "email" ? `${us} emailed ${first}` : c === "whatsapp" ? `${us} wrote to ${first} on WhatsApp` : c === "linkedin" ? `${us} messaged ${first} on LinkedIn` : `${us} wrote to ${first}`;
    return { act, quote, quoted };
  }
  return { act: lineWords(t), quote, quoted };
}

/** "France", "French": a code as a founder reads it; null for one the runtime does not know. */
export function placeName(type: "region" | "language", code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames("en", { type }).of(type === "region" ? code.toUpperCase() : code) ?? null;
  } catch {
    return null;
  }
}

/**
 * A TEXT WITHOUT A TOOL'S OWN IDS: "(thread 1a23c6a45eb23b71)", "in thread 1a23…", "draft r-1100777…" are for a machine.
 * The whole aside or phrase goes with its id; no word is put in its place.
 * A page drops them; the note itself keeps them, so an assistant still reads which thread it was.
 */
const ID = String.raw`(?:id )?(?=[\w-]*\d)[A-Za-z]{0,3}-?[0-9A-Za-z_-]{8,}`;
const THING = "(?:drafts?|threads?|messages?|msg|conversations?|campaigns?|bookings?)";
/** The tool a thing is named with ("cal.com booking …"): it goes with the phrase. */
const TOOL = String.raw`(?:[a-z0-9-]+\.[a-z]{2,} )?`;
const ID_ASIDE = new RegExp(String.raw`\s*\((?:${THING} ${ID}(?:, | and |; )?)+\)`, "gi");
const ID_PLACE = new RegExp(String.raw`\s+(?:in|on|of) ${THING} ${ID}`, "gi");
/** A draft is the thing to send: it stays, without its id ("Send the draft waiting"). */
const ID_DRAFT = new RegExp(String.raw`\b((?:the |a )?drafts?) ${ID}`, "gi");
const ID_NAMED = new RegExp(String.raw`\s*\b(?:the |a )?${TOOL}${THING} ${ID}`, "gi");
/** A tool's account named by its prefix ("u:cm…", the feed's own key of somebody), with the word that placed it ("live on u:…"). */
const ID_KEYED = /,?\s*(?:\b(?:on|in|of|as|at) )?\b[a-z]{1,3}:(?=[a-z0-9]*\d)[a-z0-9]{16,}\b/gi;
/** A rule's code word in a sentence ("decision is LET_BE", "(let_be, owner 3 Dec)"); never a part of an address. */
const CODE = /(?<![\w@./:-])[A-Za-z]{2,}(?:_[A-Za-z]{2,})+(?![\w@/-]|\.\w)/g;
/** A machine's moment in a sentence ("2026-12-08 11:30 Europe/Paris"): the day and the hour as a person reads them. A date field (ISO, with its T) is never one. */
const MOMENT = /\b(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d)(?::\d\d)?(?: [A-Z][A-Za-z_]+\/[A-Za-z_]+)?(?![\d:])/g;
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
export const textWithoutIds = (text: string): string =>
  text
    .replace(ID_ASIDE, "")
    .replace(ID_PLACE, "")
    .replace(ID_DRAFT, "$1")
    .replace(ID_NAMED, "")
    .replace(ID_KEYED, "")
    .replace(MOMENT, (all, _y, m, d, hour) => (MONTH[Number(m) - 1] ? `${Number(d)} ${MONTH[Number(m) - 1]}, ${hour}` : all))
    // A code word alone is a value ("to_contact"); in a sentence it reads as words.
    .replace(CODE, (word) => (text.includes(" ") ? word.toLowerCase().replace(/_/g, " ") : word))
    .replace(/,\s*\)/g, ")")
    .replace(/\(\s*,\s*/g, "(")
    .replace(/ +([,.;:])/g, "$1")
    .trim();
/** Every text of a view, cleaned once on its way out (`textWithoutIds`); keys, addresses and dates are left as they are. */
export function withoutIds<T>(view: T): T {
  if (typeof view === "string") return (/\d|_/.test(view) ? textWithoutIds(view) : view) as T;
  if (Array.isArray(view)) return view.map(withoutIds) as T;
  // A person's key is never text, even when it is a feed's own ("u:cm…"): a page opens them by it.
  if (view && typeof view === "object") return Object.fromEntries(Object.entries(view).map(([k, v]) => [k, k === "key" ? v : withoutIds(v)])) as T;
  return view;
}
