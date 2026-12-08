/**
 * WHAT THE TEAM'S CHANNEL IS TOLD, as text. Pure: `notify.ts` reads the book, claims and posts.
 *
 *   a strong signal   they asked for the product or for us (a checkout opened, a reply, a call booked): one line a
 *                     person and kind a day, for an act under two days old. Weak signals are the morning list's.
 *   a thing done      they replied, a call is booked, a meeting was held, a proposal went out, they said no. A message
 *                     sent, a call nobody picked up and a planned action are never a post: the evening sums the day.
 *   the morning       working days: one line per proposal out and unanswered (five at most, whatever day its next
 *                     step falls on: a deal never leaves the team's eyes), then who is due today or overdue and who
 *                     is new on the short list (ten lines), then the board's counts.
 *   the evening       who something was done with today and what came back. Nothing moved: no post.
 *
 *   in support        a verified customer asked for help (`rules/support.ts`): "Customer in support", once when the
 *                     request opens (who, what they asked as it was logged, how bad, since when), and once more when
 *                     it has waited on us a working day. Never a signal line, never a done line: support is not sales.
 *
 * A line carries what the rules computed and who the person is (name, company, country), with THE link that opens
 * them on the board. Never a brief, a note or anything a customer wrote.
 *
 * THE WORDING IS THE INSTANCE'S: `config.notify.language` picks one of `NOTIFY_WORDS` (English when it says nothing).
 * What the rules and the catalogue word themselves (a signal's line, a card's reason, a proposal's amount) stays as
 * they wrote it.
 */
import { ANSWERS, BOARD_COLUMNS, boardUrl, isEnd, localDay, personUrl, proposalAmount, signalDef, standingWords } from "@gtmsync/rules";
import type { BoardCard, BoardColumn, Channel, Kind, Outcome, Rulebook, Severity, Standing } from "@gtmsync/rules";
import { CHANNEL_WORDS, COLUMN_WORDS, touchWords } from "../view/words.ts";

/** Everything a post says that is not a rule's or a catalogue's own words, in one language. */
type NotifyWords = {
  /** For the days' names. */
  locale: string;
  /** Between a head and what follows it: ": " in English. */
  colon: string;
  noName: string;
  more: (n: number, url: string) => string;
  coldLead: string;
  seenIn: (source: string) => string;
  meetingHeld: string;
  channel: Record<Channel, string>;
  column: Record<BoardColumn, string>;
  touch: (t: { channel: Channel; outcome: Outcome }) => string;
  days: (n: number) => string;
  morning: { head: (day: string) => string; dueToday: string; overdue: string; fresh: string; proposal: string; silent: string; nextStep: (day: string) => string; noNextStep: string; planned: string; late: string; isNew: string; nothing: string; waiting: string };
  evening: { head: (day: string) => string; worked: string; answered: string; stillDue: string; nowIn: string };
  /** A source gone stale, on the alerts' channel. */
  stale: (source: string, since: string | null) => string;
  support: { head: string; late: string; severity: Record<Severity, string>; decide: string; since: (day: string) => string; waited: (hours: number) => string };
};

const FR_CHANNEL: Record<Channel, string> = { email: "E-mail", linkedin: "LinkedIn", call: "Appel", meeting: "Rendez-vous", whatsapp: "WhatsApp", chat: "Chat", event: "Événement" };
const FR_OUTCOME: Record<Outcome, string> = { sent: "Envoyé, en attente", talked: "Échange", no_answer: "Pas de réponse", replied: "Réponse reçue", booked: "Rendez-vous pris", proposed: "Proposition envoyée", declined: "Refus", accepted: "Accord", skipped: "Écarté", planned: "Prévu", resolved: "Demande résolue", let_be: "Laissé en l’état", decided: "Décision prise" };

export const NOTIFY_WORDS = {
  en: {
    locale: "en-GB",
    colon: ": ",
    noName: "No name",
    more: (n, url) => `and ${n} more: ${url}`,
    coldLead: "cold lead",
    seenIn: (source) => `seen in ${source}`,
    meetingHeld: "Meeting held",
    channel: CHANNEL_WORDS,
    column: Object.fromEntries(BOARD_COLUMNS.map((c) => [c, COLUMN_WORDS[c].title])) as Record<BoardColumn, string>,
    touch: touchWords,
    days: (n) => `${n} ${n === 1 ? "day" : "days"}`,
    morning: { head: (day) => `Pipeline, ${day}`, dueToday: "due today", overdue: "overdue", fresh: "new, no next action", proposal: "Proposal open", silent: "silent", nextStep: (day) => `next step ${day}`, noNextStep: "no next step planned", planned: "planned", late: "late", isNew: "new", nothing: "Nothing planned for today and nobody new", waiting: "Waiting" },
    evening: { head: (day) => `Pipeline, moved today (${day})`, worked: "worked", answered: "answered", stillDue: "still due", nowIn: "now in" },
    stale: (source, since) => `${source} has not been read since ${since ?? "ever"}`,
    support: { head: "Customer in support", late: "Customer in support, still waiting on us", severity: { blocked: "blocked", degraded: "degraded", question: "question" }, decide: "needs your decision", since: (day) => `since ${day}`, waited: (hours) => `waiting ${hours} h` },
  },
  fr: {
    locale: "fr-FR",
    colon: " : ",
    noName: "Sans nom",
    more: (n, url) => `et ${n} de plus : ${url}`,
    coldLead: "lead froid",
    seenIn: (source) => `vu dans ${source}`,
    meetingHeld: "Rendez-vous tenu",
    channel: FR_CHANNEL,
    column: { to_contact: "À contacter", contacted: "Contacté", talking: "En conversation", meeting: "Rendez-vous", trial: "Proposition ou essai", won: "Gagné", lost: "Perdu" },
    touch: ({ channel, outcome }) => (outcome === "sent" || outcome === "talked" || outcome === "no_answer" ? `${FR_CHANNEL[channel]} : ${FR_OUTCOME[outcome].toLowerCase()}` : outcome === "replied" ? `${FR_OUTCOME.replied} (${FR_CHANNEL[channel]})` : FR_OUTCOME[outcome]),
    days: (n) => `${n} ${n === 1 ? "jour" : "jours"}`,
    morning: { head: (day) => `Pipeline, ${day}`, dueToday: "à faire aujourd'hui", overdue: "en retard", fresh: "nouveaux, sans prochaine action", proposal: "Proposition ouverte", silent: "de silence", nextStep: (day) => `prochaine étape ${day}`, noNextStep: "aucune prochaine étape prévue", planned: "prévu", late: "de retard", isNew: "nouveau", nothing: "Rien de prévu aujourd'hui et personne de nouveau", waiting: "En attente" },
    evening: { head: (day) => `Pipeline, ce qui a bougé aujourd'hui (${day})`, worked: "travaillés", answered: "ont répondu", stillDue: "encore à faire", nowIn: "maintenant dans" },
    stale: (source, since) => `${source} n'a pas été lu depuis ${since ?? "toujours"}`,
    support: { head: "Client au support", late: "Client au support, attend toujours notre réponse", severity: { blocked: "bloqué", degraded: "dégradé", question: "question" }, decide: "à décider par vous", since: (day) => `depuis le ${day}`, waited: (hours) => `${hours} h d'attente` },
  },
} as const satisfies Record<string, NotifyWords>;
type NotifyLanguage = keyof typeof NOTIFY_WORDS;
/** The words of an instance: its `notify.language`, English when it names none or one this file does not hold. */
export const notifyWords = (language: string | undefined): { lang: NotifyLanguage; w: NotifyWords } => {
  const lang: NotifyLanguage = language === "fr" ? "fr" : "en";
  return { lang, w: NOTIFY_WORDS[lang] };
};

/** How old an act may be and still be news. */
export const NEWS_MS = 48 * 3_600_000;
/** Lines of a signal or a done post; the rest is a count. */
const MAX_TOLD = 5;
const MAX_LINES = 10;
const MAX_DEALS = 5;
/** A name or a company is typed by the person: kept short, on one line, and unable to form a link or a mention. */
const MAX_WORDS = 60;
const MAX_WHY = 140;

export type Who = { key: string; name: string | null; email: string | null; company?: string | null; country?: string | null };

/** Typed words made harmless for a chat line. */
export function plain(text: string | null | undefined, max: number = MAX_WORDS): string {
  const t = (text ?? "").replace(/[\[\]()<>`*_~|@\\]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** "[Name](link) (Company, FR)": who, with the link that opens them on the board. */
function whoLinked(origin: string, row: Who, noName: string = NOTIFY_WORDS.en.noName): string {
  const name = plain(row.name) || plain(row.email) || noName;
  const where = [plain(row.company), row.country?.toUpperCase()].filter(Boolean).join(", ");
  return `[${name}](${personUrl(origin, row.key)})${where ? ` (${where})` : ""}`;
}

const more = (origin: string, n: number, w: NotifyWords) => (n > 0 ? [w.more(n, boardUrl(origin))] : []);

// ---- a strong signal

export type FreshSignal = Who & { kind: string; source: string; at: Date; cold: boolean };

/** The money rules' own states and our own acts are no hand-raise: the product's billing tells its own. */
const NOT_NEWS: readonly (string | undefined)[] = ["cancel", "cancel_reason", "charge_failed", "trial_started", "reached_out"];

/** Whether a signal of this kind is worth a line: strong, and somebody raising a hand. */
const isNews = (book: Rulebook, kind: string) => signalDef(book, kind).strength === "strong" && !NOT_NEWS.includes(signalDef(book, kind).role);

/** The signals worth a line: news, recent, one per person and kind, the newest first. */
export function signalsToTell(book: Rulebook, fresh: readonly FreshSignal[], now: Date): FreshSignal[] {
  const seen = new Set<string>();
  return [...fresh]
    .filter((s) => isNews(book, s.kind) && now.getTime() - s.at.getTime() <= NEWS_MS)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .filter((s) => !seen.has(`${s.key}\n${s.kind}`) && seen.add(`${s.key}\n${s.kind}`));
}

/** One line: what happened, who, where it was seen, their score when known. */
export function signalLine(book: Rulebook, origin: string, s: FreshSignal, standing: Standing | null, language?: string): string {
  const { lang, w } = notifyWords(language);
  const def = signalDef(book, s.kind);
  return [`🔥 **${def.line ?? def.did}**${w.colon}${whoLinked(origin, s, w.noName)}`, `${s.cold ? `${w.coldLead}, ` : ""}${w.seenIn(s.source)}`, standingWords(standing, lang)].filter(Boolean).join(" · ");
}

export function signalPost(book: Rulebook, origin: string, told: readonly FreshSignal[], standings: ReadonlyMap<string, Standing>, language?: string): string {
  const shown = told.slice(0, MAX_TOLD);
  return [...shown.map((s) => signalLine(book, origin, s, standings.get(s.key) ?? null, language)), ...more(origin, told.length - shown.length, notifyWords(language).w)].join("\n");
}

// ---- a thing done

export type DoneWritten = Who & { channel: Channel; outcome: Outcome; at: Date; /** "CHF 900 for the first month", on a `proposed` line. */ proposal?: string | null; cold: boolean };
type DoneEvent = "replied" | "booked" | "meeting_held" | "proposed" | "declined";

/** What a done line is as news; null when it is none. */
export function doneEvent(d: { channel: Channel; outcome: Outcome }): DoneEvent | null {
  if (d.outcome === "replied" || d.outcome === "booked" || d.outcome === "proposed" || d.outcome === "declined") return d.outcome;
  return d.outcome === "talked" && d.channel === "meeting" ? "meeting_held" : null;
}

/**
 * The day's claims an event takes, all of them: a reply and a booking share the claim of the signal that says the
 * same thing, so a signal and a done line about one event are one post, the first one's.
 */
export const DONE_CLAIMS: Record<DoneEvent, readonly string[]> = {
  replied: ["wrote_to_us", "email_replied", "cold_email_replied"],
  booked: ["call_booked"],
  meeting_held: ["done_meeting_held"],
  proposed: ["done_proposed"],
  declined: ["done_declined"],
};

const HEAD: Record<DoneEvent, string> = { replied: "💬", booked: "📅", meeting_held: "🤝", proposed: "📄", declined: "✖️" };

/** The written lines worth a post: news, recent, one per person and event, the newest first. */
export function doneToTell(written: readonly DoneWritten[], now: Date): DoneWritten[] {
  const seen = new Set<string>();
  return [...written]
    .filter((d) => doneEvent(d) !== null && now.getTime() - d.at.getTime() <= NEWS_MS)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .filter((d) => !seen.has(`${d.key}\n${doneEvent(d)}`) && seen.add(`${d.key}\n${doneEvent(d)}`));
}

/** One line: what happened, who, the proposal's amount, their score when known. */
function doneLine(origin: string, d: DoneWritten, standing: Standing | null, language?: string): string {
  const { lang, w } = notifyWords(language);
  const event = doneEvent(d)!;
  const what = event === "meeting_held" ? w.meetingHeld : w.touch(d);
  return [`${HEAD[event]} **${what}**${w.colon}${whoLinked(origin, d, w.noName)}`, d.proposal ?? null, d.cold ? w.coldLead : null, standingWords(standing, lang)].filter(Boolean).join(" · ");
}

export function donePost(origin: string, told: readonly DoneWritten[], standings: ReadonlyMap<string, Standing>, language?: string): string {
  const shown = told.slice(0, MAX_TOLD);
  return [...shown.map((d) => doneLine(origin, d, standings.get(d.key) ?? null, language)), ...more(origin, told.length - shown.length, notifyWords(language).w)].join("\n");
}

// ---- a customer in support

export type SupportTold = Who & { asked: string; severity: Severity; /** What the request is (`KINDS`), when said. */ kind: Kind | null; /** A case a member decides, with no decision yet. */ decide: boolean; since: Date; /** Working hours waited on us. */ hoursWaiting: number; /** Still waiting on us after a working day: the second and last post. */ late: boolean };

/** One line: who, what they asked (the logged line, made harmless), how bad, since when or how long they wait. */
export function supportLine(origin: string, s: SupportTold, timeZone: string, language?: string): string {
  const { w } = notifyWords(language);
  const since = new Intl.DateTimeFormat(w.locale, { timeZone, day: "numeric", month: "short" }).format(s.since);
  return [`🛟 **${s.late ? w.support.late : w.support.head}**${w.colon}${whoLinked(origin, s, w.noName)}`, plain(s.asked, MAX_WHY), w.support.severity[s.severity], s.kind, s.decide ? w.support.decide : null, s.late ? w.support.waited(s.hoursWaiting) : w.support.since(since)].filter(Boolean).join(" · ");
}

export function supportPost(origin: string, told: readonly SupportTold[], timeZone: string, language?: string): string {
  const shown = told.slice(0, MAX_TOLD);
  return [...shown.map((s) => supportLine(origin, s, timeZone, language)), ...more(origin, told.length - shown.length, notifyWords(language).w)].join("\n");
}

// ---- the two daily posts

/** Whether `now` is this hour of a working day in the team's zone. */
export function isWorkingHour(now: Date, hour: number, timeZone: string): boolean {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", hour: "2-digit", hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
  return Number(parts.hour) % 24 === hour && parts.weekday !== "Sat" && parts.weekday !== "Sun";
}

type Daily = { cards: readonly BoardCard[]; now: Date; timeZone: string; origin: string; language?: string };

type MorningPost = { /** The day and its three counts. */ content: string; deals: string; lines: string; stages: string; /** The people listed or counted as today's work. */ keys: string[] };

export function morningPost({ cards, now, timeZone, origin, language }: Daily): MorningPost {
  const { w } = notifyWords(language);
  const m = w.morning;
  const day = (d: Date) => localDay(d, timeZone);
  const dayWords = (d: Date) => new Intl.DateTimeFormat(w.locale, { timeZone, weekday: "short", day: "numeric", month: "short" }).format(d).replace(",", "");
  const scored = (c: BoardCard) => `• **${Math.round(c.row.score.total)}** ${whoLinked(origin, c.row, w.noName)}`;
  const today = day(now);
  const open = cards.filter((c) => !isEnd(c.column));
  // A planned action due today or before, the longest overdue first, then the best score.
  const due = open.filter((c) => c.row.focus === "planned" && c.next !== null && day(c.next.at) <= today).sort((a, b) => day(a.next!.at) - day(b.next!.at) || b.row.score.total - a.row.score.total);
  // New on the short list and nothing planned yet: the best score first.
  const fresh = open.filter((c) => c.row.focus === "new" && c.next === null).sort((a, b) => b.row.score.total - a.row.score.total);
  const overdue = due.filter((c) => day(c.next!.at) < today).length;
  // Every proposal out and unanswered, the longest silence first, wherever its next step falls.
  const deals = open
    .flatMap((c) => (c.proposal ? [{ c, deal: c.proposal }] : []))
    .sort((a, b) => b.deal.silentDays - a.deal.silentDays)
    .slice(0, MAX_DEALS)
    .map(({ c, deal }) => `• ${m.proposal}${w.colon}${whoLinked(origin, c.row, w.noName)}${w.colon}${proposalAmount(deal)}, ${w.days(deal.silentDays)} ${m.silent}, ${c.next ? m.nextStep(dayWords(c.next.at)) : m.noNextStep}`);
  const late = (at: Date) => {
    const days = today - day(at);
    return days <= 0 ? m.dueToday : `${w.days(days)} ${m.late}`;
  };
  const all = [...due.map((c) => `${scored(c)}${w.colon}${w.channel[c.next!.channel]} ${m.planned}, ${late(c.next!.at)}`), ...fresh.map((c) => `${scored(c)}${w.colon}${m.isNew}, ${plain(c.row.why, MAX_WHY)}`)];
  const shown = all.slice(0, MAX_LINES);
  // The board's counts, one line: the short list's "To contact" apart from who waits behind it.
  const count = Object.fromEntries(BOARD_COLUMNS.map((c) => [c, 0])) as Record<BoardColumn, number>;
  let waiting = 0;
  for (const c of cards) {
    if (c.column === "to_contact" && !c.row.focus) waiting += 1;
    else count[c.column] += 1;
  }
  return {
    content: [`**${m.head(dayWords(now))}**`, `${m.dueToday}${w.colon}${due.length - overdue}`, `${m.overdue}${w.colon}${overdue}`, `${m.fresh}${w.colon}${fresh.length}`].join(" · "),
    deals: deals.join("\n"),
    lines: [...shown, ...(all.length > shown.length ? more(origin, all.length - shown.length, w) : shown.length ? [] : [`${m.nothing}${w.colon}${boardUrl(origin)}`])].join("\n"),
    stages: [...BOARD_COLUMNS.map((c) => `${w.column[c]} ${count[c]}`), `${m.waiting} ${waiting}`].join(" · "),
    keys: [...due, ...fresh].map((c) => c.row.key),
  };
}

/**
 * What moved today: everybody whose newest thing done was written today, an answer first, with what it was; the
 * headline counts them and what is still due. Null when nothing was done: the evening then stays silent.
 */
export function eveningPost({ cards, now, timeZone, origin, language }: Daily): { content: string; lines: string } | null {
  const { w } = notifyWords(language);
  const e = w.evening;
  const day = (d: Date) => localDay(d, timeZone);
  const today = day(now);
  const moved = cards
    .filter((c) => c.last !== null && day(c.last.createdAt ?? c.last.at) === today)
    .sort((a, b) => Number(ANSWERS.has(b.last!.outcome)) - Number(ANSWERS.has(a.last!.outcome)) || b.row.score.total - a.row.score.total);
  if (moved.length === 0) return null;
  const answered = moved.filter((c) => ANSWERS.has(c.last!.outcome)).length;
  const stillDue = cards.filter((c) => !isEnd(c.column) && c.next !== null && day(c.next.at) <= today).length;
  const shown = moved.slice(0, MAX_LINES);
  const dayWords = new Intl.DateTimeFormat(w.locale, { timeZone, weekday: "short", day: "numeric", month: "short" }).format(now).replace(",", "");
  return {
    content: [`**${e.head(dayWords)}**`, `${e.worked}${w.colon}${moved.length}`, `${e.answered}${w.colon}${answered}`, `${e.stillDue}${w.colon}${stillDue}`].join(" · "),
    lines: [...shown.map((c) => `• ${whoLinked(origin, c.row, w.noName)}${w.colon}${w.touch(c.last!)}, ${e.nowIn} ${w.column[c.column]}`), ...more(origin, moved.length - shown.length, w)].join("\n"),
  };
}
