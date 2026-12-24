/**
 * TODAY, what the `/today` page draws: who needs you now and why, by fixed rules over what was said (no model). In
 * order: they wrote last (your move), they answered and you answered back but nothing came since (quiet), a reminder
 * due or late, a proposal with no word. One person is in one group, the first that holds.
 */
import { linkedinSlug } from "@gtmsync/db";
import type { ListRowRow, Store } from "@gtmsync/db";
import { ANSWERS, localDay, nextActionOf, openDealOf, proposalAmount } from "@gtmsync/rules";
import type { PersonFacts, Touch } from "@gtmsync/rules";
import { dayList, dueOf } from "../book/ask.ts";
import { readBook, whollyPersonal } from "../book/people.ts";
import type { Config, Owner } from "../config.ts";
import { companyOf, nameOf, ownerKeyOf, ownerView } from "./board.ts";
import type { OwnerView } from "./board.ts";
import { listsHref, listsQuery } from "./lists.ts";
import type { ListData, ListsQuery } from "./lists.ts";
import { CHANNEL_WORDS, cleanMail, dayWords, inGroup, isNotice, isRefusal, saidIn, withoutChannel, withoutIds, usOf } from "./words.ts";

/** What we did; their side is \`ANSWERS\`. */
const OURS: ReadonlySet<Touch["outcome"]> = new Set(["sent", "proposed", "no_answer"]);
/** Either of these after their last word ends the turn: nothing is owed them. */
const ENDS: ReadonlySet<Touch["outcome"]> = new Set(["declined", "let_be", "skipped", "accepted", "resolved"]);

/** A reply older than this is no longer today's work. */
const MOVE_DAYS = 30;
const QUIET_DAYS = 45;
/** Our answer is given this long before their silence counts. */
const QUIET_AFTER_DAYS = 2;
const STUCK_AFTER_DAYS = 7;
/** An unconnected trial written to this recently is left to answer. */
const TRIAL_WAIT_DAYS = 4;
const DAY = 86_400_000;
/** Rows of one group sent to the page: a long book would otherwise draw thousands nobody reads. */
const TODAY_MAX = 50;

const BOOKING = /\b(cal\.com|calendly\.com|tidycal\.com|zcal\.co|savvycal\.com|meetings\.hubspot\.com|calendar\.app\.google)\//i;
/** A download of a program in a reply is what a phishing message looks like; it is set aside, never a reply to answer. */
const PROGRAM = /https?:\/\/\S+\.(?:exe|msi|scr|apk|dmg|bat)\b/i;

/** `by` is the channel's own code, for writing a line back; `channel` its name. */
/** `quoted`: the words are what was written; else a note about a call or a meeting, never put in somebody's mouth. */
export type Said = { /** Whose line. */ owner?: string; words: string; at: string; channel: string; by: Touch["channel"]; quoted: boolean };
export type Turn =
  | { kind: "move"; their: Said; waitedDays: number }
  | { kind: "quiet"; their: Said; ours: Said; silentDays: number; bookingLink: boolean }
  | { kind: "spam"; their: Said }
  | { kind: "no"; their: Said; waitedDays: number };

/**
 * The newest draft a list holds for them; none once a line of yours is dated after what it was written for: the answer's
 * day, else when the draft was given (`draft_at`), else (an older row) the last word either way.
 */
export function draftOf(rows: readonly { data: string; last_at: string | null }[], touches: readonly { outcome: string; at: Date }[]): string | null {
  for (const row of rows) {
    const d = JSON.parse(row.data) as { draft?: unknown; answer_day?: unknown; draft_at?: unknown };
    if (typeof d.draft !== "string" || !d.draft) continue;
    let since = Date.parse(String(d.draft_at || d.answer_day || ""));
    if (Number.isNaN(since)) {
      const words = [Date.parse(row.last_at ?? ""), ...touches.filter((t) => ANSWERS.has(t.outcome as Touch["outcome"])).map((t) => t.at.getTime())].filter((x) => !Number.isNaN(x));
      since = words.length ? Math.max(...words) : NaN;
    }
    // A day alone is read as its first instant, so a line of yours that same day counts as the answer, sent.
    // With no date to compare, any line of yours may be it.
    if (!touches.some((t) => (t.outcome === "sent" || t.outcome === "proposed") && (Number.isNaN(since) || t.at.getTime() > since))) return d.draft;
  }
  return null;
}

/** What a list says must be settled before their reply goes (`data.hold`), on any of their rows; null when nothing is. */
export function holdOf(rows: readonly { data: string }[]): string | null {
  for (const row of rows) {
    const { hold } = JSON.parse(row.data) as { hold?: unknown };
    if (typeof hold === "string" && hold.trim()) return hold.trim();
  }
  return null;
}

const said = (t: Touch): Said => ({ words: t.note ? saidIn(withoutChannel(t.note, t.channel)) : "", at: t.at.toISOString(), channel: CHANNEL_WORDS[t.channel] ?? t.channel, by: t.channel, owner: t.by, quoted: t.outcome === "replied" || t.outcome === "sent" });

/** Whose turn it is with somebody, from their lines in any order; null when neither of you owes the other a word. */
export function turnOf(touches: readonly Touch[], now: Date, /** A customer who pays is not chased when they go quiet. */ paying = false): Turn | null {
  let theirs: Touch | null = null;
  let ours: Touch | null = null;
  let ended = 0;
  for (const t of touches) {
    // An `event` line is something their account did, not words waiting for an answer; so is a calendar's notice. A
    // group's line was not said to us alone: it owes nothing of its own.
    if (t.outcome === "planned" || t.channel === "event" || isNotice(t) || (ANSWERS.has(t.outcome) && inGroup(t))) continue;
    if (ANSWERS.has(t.outcome) && (!theirs || t.at > theirs.at)) theirs = t;
    else if (OURS.has(t.outcome) && (!ours || t.at > ours.at)) ours = t;
    if (ENDS.has(t.outcome)) ended = Math.max(ended, t.at.getTime());
  }
  // A call talked or a meeting booked is not a message waiting for an answer.
  if (!theirs || theirs.outcome !== "replied" || ended >= theirs.at.getTime()) return null;
  const their = said(theirs);
  if (PROGRAM.test(theirs.note ?? "")) return { kind: "spam", their };
  const age = (at: Date) => Math.floor((now.getTime() - at.getTime()) / DAY);
  // A plain no is closed, never answered; once we wrote after it, never chased.
  if (isRefusal(theirs.note ?? "")) return (!ours || theirs.at > ours.at) && age(theirs.at) <= MOVE_DAYS ? { kind: "no", their, waitedDays: age(theirs.at) } : null;
  if (!ours || theirs.at > ours.at) return age(theirs.at) <= MOVE_DAYS ? { kind: "move", their, waitedDays: age(theirs.at) } : null;
  const silent = age(ours.at);
  if (paying || silent < QUIET_AFTER_DAYS || age(theirs.at) > QUIET_DAYS) return null;
  return { kind: "quiet", their, ours: said(ours), silentDays: silent, bookingLink: BOOKING.test(ours.note ?? "") };
}

/**
 * Put off by a member: the reminder that stands is for a later day and was planned after the last word either way. A
 * new word of theirs brings them back.
 */
export function putOff(touches: readonly Touch[], now: Date, timeZone: string): boolean {
  const next = nextActionOf(touches);
  if (!next || localDay(next.at, timeZone) <= localDay(now, timeZone)) return false;
  const planned = (next.createdAt ?? next.at).getTime();
  return touches.every((t) => t.outcome === "planned" || !(ANSWERS.has(t.outcome) || OURS.has(t.outcome)) || t.at.getTime() <= planned);
}

/** The product's count that says the trial is wired to what it sells (`usage.metrics`); 0 is said, absent is not known. */
const CONNECTED = "linkedinConnected";

/**
 * Past trials, by whether they connected: how many paid, out of how many. Said beside the trial group as what was seen,
 * never as a cause; null until both sides have enough people for a share to mean something.
 */
function pastTrials(facts: readonly PersonFacts[]): string | null {
  const sides = [{ paid: 0, all: 0 }, { paid: 0, all: 0 }];
  for (const f of facts) {
    const connected = f.usage.metrics[CONNECTED];
    if (!f.everTrial || f.inTrial || connected === undefined) continue;
    const side = sides[connected > 0 ? 0 : 1]!;
    side.all++;
    if (f.everPaid) side.paid++;
  }
  const [yes, no] = sides as [(typeof sides)[number], (typeof sides)[number]];
  return yes.all >= 10 && no.all >= 10 ? `Past trials that paid: ${yes.paid} of ${yes.all} that connected, ${no.paid} of ${no.all} that did not.` : null;
}

/** In a trial with nothing connected, not put off, and nothing of ours sent in the last days. */
export function unwiredTrial(f: Pick<PersonFacts, "inTrial" | "usage" | "touches">, now: Date, timeZone: string): boolean {
  return f.inTrial && f.usage.metrics[CONNECTED] === 0 && !putOff(f.touches, now, timeZone) && !f.touches.some((t) => OURS.has(t.outcome) && now.getTime() - t.at.getTime() < TRIAL_WAIT_DAYS * DAY);
}

/** An open proposal with no word long enough to ask, unless put off. */
export function silentProposal(touches: Touch[], now: Date, timeZone: string) {
  const deal = openDealOf(touches, now);
  return deal && deal.silentDays >= STUCK_AFTER_DAYS && !putOff(touches, now, timeZone) && !touches.some((t) => OURS.has(t.outcome) && now.getTime() - t.at.getTime() < STUCK_AFTER_DAYS * DAY) ? deal : null;
}

export const TRIAL_STEP = "Help them connect LinkedIn";
export const PROPOSAL_STEP = "Ask about the proposal";

const days = (d: number) => (d === 0 ? "today" : d === 1 ? "1 day" : `${d} days`);

/** What to do about a turn and why, in words: the step, and the fact it rests on. */
export function stepOf(t: Turn): { step: string; why: string } {
  if (t.kind === "spam") return { step: "Set aside, do not open", why: "Their message is a link to a program to download" };
  if (t.kind === "no") return { step: "Close it", why: "They said no: nothing to answer" };
  if (t.kind === "move") return { step: "Answer them", why: t.waitedDays === 0 ? "They wrote today and nothing was sent after" : `They wrote ${days(t.waitedDays)} ago and nothing was sent after` };
  return t.bookingLink
    ? { step: "Offer two times in words", why: `A booking link went out ${days(t.silentDays)} ago; nothing came back` }
    : { step: "Send one short follow-up", why: `No answer to the last message for ${days(t.silentDays)}` };
}

export type TodayItem = {
  key: string;
  name: string;
  sub: string | null;
  avatar: string | null;
  owner: OwnerView | null;
  step: string;
  /** What the row's own lines and their days do not say already; null when they say it all. */
  why: string | null;
  their: Said | null;
  /** Our last word, and who wrote it (`usOf`). */
  ours: (Said & { who: string }) | null;
  /** The open proposal's amount, when one is out. */
  amount: string | null;
  /** A list holds a reply ready to send by hand, and nothing holds it back. */
  draft: boolean;
  /** What must be settled before it goes. */
  hold: string | null;
  /** Where the row opens when the book has nobody under `key` yet: their row of the list. */
  href: string | null;
};
export type TodayView = {
  at: string;
  timezone: string;
  groups: { id: "ready" | "move" | "quiet" | "trial" | "due" | "stuck" | "no" | "spam"; title: string; note: string | null; /** The first `TODAY_MAX` of them; `count` is all of them. */ count: number; /** Shown with no row: its note says something on its own. */ said: boolean; items: TodayItem[]; /** Where the whole of the group is read, when it is not the People tab. */ more: { href: string; label: string }[] }[];
  /** More than one owner: the rows say whose they are. */
  team: boolean;
  /** Nobody in the book at all: the page shows the first run. */
  nobody: boolean;
};

const GROUPS = [
  { id: "ready", title: "Replies ready to send", note: null },
  { id: "move", title: "Waiting for your answer", note: null },
  { id: "quiet", title: "They answered, then went quiet", note: null },
  { id: "trial", title: "Trial, LinkedIn not connected", note: null },
  { id: "due", title: "Other reminders due", note: null },
  { id: "stuck", title: "Proposals with no word", note: null },
  { id: "no", title: "They said no", note: null },
  { id: "spam", title: "Set aside", note: "Not counted above." },
] as const;

/** How many ready replies the top of the page shows. */
const READY_SHOWN = 15;
/** Where a list row stands once nothing is to be sent from it: run out, set aside, opted out, or they refused. */
const GONE: ReadonlySet<string> = new Set(["finished", "skipped", "unsubscribed", "no"]);

/** Among those who wait for an answer: the reply written first, then the one on hold, then the rest. */
const replyOrder = (x: TodayItem): number => (x.draft ? 0 : x.hold ? 1 : 2);

/** A list's own order as one string: its group, then the rank in it. */
const listOrder = (r: ListRowRow, d: ListData): string => `${r.list} ${d.group ?? "~"} ${String(d.rank ?? "").padStart(9, d.rank === undefined ? "~" : "0")}`;

export async function todayView(store: Store, cfg: Config, asked: { owner: string | null }, now: Date): Promise<TodayView> {
  const book = await readBook(store, cfg, now);
  const owner = ownerKeyOf(cfg.owners, asked.owner);
  const rows = new Map(book.pipeline.rows.map((r) => [r.key, r]));
  const due = dueOf(book, cfg, now);
  const replies = await store.replyRows();
  // Whose they are: who planned the next action, else who did the last thing.
  const ownerOf = (f: PersonFacts, planned: string | null): Owner | null => {
    const key = planned ?? f.touches.find((t) => t.outcome !== "planned" && cfg.owners.some((o) => o.key === t.by))?.by;
    return cfg.owners.find((o) => o.key === key) ?? null;
  };

  const rowsOf = (f: PersonFacts) => {
    const email = f.identity.email?.trim().toLowerCase();
    const linkedin = linkedinSlug(f.identity.linkedinUrl);
    return replies.filter((r) => r.person === f.key || (email && r.email === email) || (linkedin && r.linkedin === linkedin));
  };

  // A reply written for somebody a list says waits for us, at any age; a list's own order (group, then rank), held last.
  const waiting = new Map<string, { f: PersonFacts | null; row: ListRowRow; data: ListData; hold: string | null }>();
  const facts = new Map(book.people.facts.map((f) => [f.key, f]));
  const reachedBy = new Map<string, PersonFacts>();
  for (const f of book.people.facts) for (const r of rowsOf(f)) reachedBy.set(`${r.list} ${r.id}`, f);
  for (const r of replies) {
    const data = JSON.parse(r.data) as ListData;
    if (!data.draft || data.owes !== "us" || GONE.has(r.state)) continue;
    const f = (r.person ? facts.get(r.person) : undefined) ?? reachedBy.get(`${r.list} ${r.id}`) ?? null;
    let theirs: ListRowRow[] = [r];
    if (f) {
      theirs = rowsOf(f);
      const since = Date.parse(String(data.answer_day ?? ""));
      // Gone out since, let be since, put off, or not sales at all.
      if (!rows.has(f.key) || book.support.has(f.key) || whollyPersonal(book.people.extra.get(f.key)?.personal) || putOff(f.touches, now, cfg.timezone) || draftOf(theirs, f.touches) === null || f.touches.some((t) => ENDS.has(t.outcome) && t.at.getTime() > since)) continue;
    }
    if (owner && (!f || ownerOf(f, null)?.key !== owner)) continue;
    const key = f?.key ?? `${r.list} ${r.id}`;
    const at = waiting.get(key);
    if (!at || listOrder(r, data) < listOrder(at.row, at.data)) waiting.set(key, { f, row: r, data, hold: holdOf(theirs) });
  }
  const ready = [...waiting].sort(([, a], [, b]) => Number(Boolean(a.hold)) - Number(Boolean(b.hold)) || listOrder(a.row, a.data).localeCompare(listOrder(b.row, b.data)));
  // Cut to the cap in that order, but never a held one of group A: it waits for a word from the owner.
  const kept = ([, x]: (typeof ready)[number]) => Boolean(x.hold) && x.data.group === "A";
  let room = READY_SHOWN - ready.filter(kept).length;
  const listed = ready.filter((entry) => kept(entry) || room-- > 0);
  const inReady = new Set(listed.map(([key]) => key));
  const names = ready.length ? new Map((await store.lists()).map((l) => [l.id, l.name])) : new Map<string, string>();
  const toList = (patch: Partial<ListsQuery>) => listsHref(listsQuery(new URLSearchParams()), patch);

  const items: Record<TodayView["groups"][number]["id"], (TodayItem & { rank: number })[]> = { ready: listed.map(([key, { f, row, data, hold }], rank) => {
    const who = f && ownerOf(f, null);
    const person = f && rows.get(f.key)!;
    const words = data.answer ? cleanMail(String(data.answer)) : "";
    const by = data.channel === "linkedin" ? "linkedin" : "email";
    return {
      key,
      name: person ? nameOf(person) : (row.name ?? row.email ?? row.id),
      sub: (person ? companyOf(person) || person.role || person.email : row.company || row.role) || null,
      avatar: (f && book.people.extra.get(f.key)?.avatar) ?? null,
      owner: cfg.owners.length > 1 ? ownerView(cfg.owners, who?.key ?? null) : null,
      step: hold ? "Settle the hold first" : "Send the reply",
      why: null,
      their: words ? { words, at: String(data.answer_day ?? row.last_at), channel: CHANNEL_WORDS[by], by, quoted: true } : null,
      ours: null,
      amount: null,
      draft: !hold,
      hold,
      href: f ? null : toList({ list: row.list, row: row.id }),
      rank,
    };
  }), move: [], quiet: [], trial: [], due: [], stuck: [], no: [], spam: [] };
  const named = (x: Said | null) => x && { ...x, who: usOf(cfg, store.viewer, x.owner) };
  for (const f of book.people.facts) {
    const row = rows.get(f.key);
    // Support is not sales, and a person said personal is not work.
    if (!row || inReady.has(f.key) || book.support.has(f.key) || whollyPersonal(book.people.extra.get(f.key)?.personal)) continue;
    const turn = turnOf(f.touches, now, f.paying);
    if (turn && turn.kind !== "spam" && putOff(f.touches, now, cfg.timezone)) continue;
    const late = due.get(f.key);
    const planned = late === undefined ? null : nextActionOf(f.touches);
    const deal = openDealOf(f.touches, now);
    const kind = turn?.kind ?? (unwiredTrial(f, now, cfg.timezone) ? "trial" : planned ? "due" : silentProposal(f.touches, now, cfg.timezone) ? "stuck" : null);
    if (!kind) continue;
    const who = ownerOf(f, planned?.by ?? null);
    if (owner && who?.key !== owner) continue;
    const last = (theirs: boolean) => {
      const t = f.touches.find((x) => x.outcome !== "planned" && (theirs ? ANSWERS : OURS).has(x.outcome));
      return t ? said(t) : null;
    };
    const text =
      turn ? { step: stepOf(turn).step, why: turn.kind === "spam" ? stepOf(turn).why : turn.kind === "quiet" && turn.bookingLink ? "The booking link got no answer" : null }
      : kind === "trial" ? { step: TRIAL_STEP, why: f.money.trialEndsAt ? `Trial ends ${dayWords(f.money.trialEndsAt, now, cfg.timezone)}` : null }
      : kind === "due" ? { step: planned?.note ? withoutChannel(planned.note, planned.channel) : "Do what you planned", why: late === 0 ? "Late" : "Due today" }
      : { step: PROPOSAL_STEP, why: null };
    const theirs = rowsOf(f);
    const hold = holdOf(theirs);
    items[kind].push({
      key: f.key,
      name: nameOf(row),
      sub: companyOf(row) || row.role || row.email || null,
      avatar: book.people.extra.get(f.key)?.avatar ?? null,
      owner: cfg.owners.length > 1 ? ownerView(cfg.owners, who?.key ?? null) : null,
      ...text,
      their: turn ? turn.their : last(true),
      ours: named(turn?.kind === "quiet" ? turn.ours : turn ? null : last(false)),
      amount: deal ? proposalAmount(deal) : null,
      draft: !hold && draftOf(theirs, f.touches) !== null,
      hold,
      href: null,
      // Lowest first: the freshest reply and the freshest silence are the easiest to win back.
      rank: turn?.kind === "move" || turn?.kind === "no" ? turn.waitedDays : turn?.kind === "quiet" ? turn.silentDays : kind === "due" ? late! : kind === "trial" ? (f.money.trialEndsAt?.getTime() ?? Infinity) : deal ? -deal.silentDays : 0,
    });
  }
  // Due by their day, and past what an owner's daily cap holds: said, not listed.
  const today = localDay(now, cfg.timezone);
  const past = dayList(book, cfg, now, cfg.actor).people.filter((p) => p.next && p.group === 3 && localDay(p.next.at, cfg.timezone) <= today && (!owner || p.next.by === owner)).length;
  const notes: Partial<Record<TodayView["groups"][number]["id"], string | null>> = { trial: pastTrials(book.people.facts), due: past ? `${past} more due, past the daily cap.` : null };
  return withoutIds({
    at: now.toISOString(),
    timezone: cfg.timezone,
    team: cfg.owners.length > 1,
    nobody: book.people.facts.length === 0,
    groups: GROUPS.map((g) => ({ ...g, note: [g.note, notes[g.id]].filter(Boolean).join(" ") || null, said: Boolean(g.id === "due" && notes.due), count: g.id === "ready" ? ready.length : items[g.id].length, items: items[g.id].sort((a, b) => (g.id === "move" ? replyOrder(a) - replyOrder(b) : 0) || a.rank - b.rank || a.name.localeCompare(b.name)).slice(0, g.id === "ready" ? items.ready.length : TODAY_MAX).map(({ rank: _rank, ...x }) => x), more: g.id === "ready" ? [...new Set(ready.map(([, x]) => x.row.list))].map((list) => ({ href: toList({ list, show: "waiting" }), label: `All waiting on ${names.get(list) ?? list}` })) : [] })),
  });
}
