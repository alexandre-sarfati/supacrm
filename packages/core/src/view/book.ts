/**
 * THE BOOK AS A PAGE DRAWS IT: everyone, one row each, the newest conversation first. Who they are, the ways you talk
 * (the ring a page draws around them), and the last thing that happened. No score, no due day, no next step: the book
 * remembers, the assistant decides. Pure over the store's reads; a page words the dates in its reader's day.
 */
import { dueOf } from "../book/ask.ts";
import { readBook } from "../book/people.ts";
import type { Book } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { BOARD_COLUMNS, localDay, namedBy } from "@gtmsync/rules";
import type { BoardColumn, Channel, Touch } from "@gtmsync/rules";
import { among, cardsOf, companyOf, nameOf, nextView, ownerKeyOf, ownerView, shownOf } from "./board.ts";
import type { NextView, OwnerView } from "./board.ts";
import { presetOf } from "../connectors/presets.ts";
import { gistOf, isTheirs, lineWords, usOf, vocabularyOf, voiceOf, withoutIds } from "./words.ts";

/** One line as a page says it: who did what, the words, through which tool, and who spoke. */
export function lastOf(t: Touch, id: { name: string | null; email: string | null }, doors: ReadonlyMap<string, { preset: string | null }>, us: string): LastView {
  const theirs = isTheirs(t);
  const first = id.name?.trim().split(/\s+/)[0] || id.email?.split("@")[0] || "They";
  return { at: t.at.toISOString(), words: gistOf(t.note) ?? lineWords(t), ...voiceOf(t, first, theirs ? "them" : "us", us), who: theirs ? first : us, channel: t.channel, tool: toolOf(t, doors), theirs };
}

type People = Book["people"];
/** Everything done with one person, sales and support alike, newest first: a plan is not a thing done. */
export const doneOf = (people: People, f: People["facts"][number]) => [...f.touches, ...(people.support.get(f.key) ?? [])].filter((t) => t.outcome !== "planned").sort((a, b) => b.at.getTime() - a.at.getTime());
/** Role and company, else the email of somebody who has a name. */
export const subOf = (id: { role: string | null; company: string | null; name: string | null; email: string | null }): string | null => [id.role, companyOf(id)].filter(Boolean).join(" · ") || (nameOf(id) !== id.email ? id.email : null) || null;
/** The workspace's doors by name: what `toolOf` reads a line's tool from. */
export const doorsOf = async (store: Store) => new Map((await store.doors()).map((d) => [d.name, d]));

/** The rows a page draws at first, and how many more each "Show more" adds: a page of rows is what its time costs. */
export const BOOK_PAGE = 50;

/**
 * The tool a line came through, when the book knows it: a channel's door (its preset, else its own name), else the
 * source a collected line names in its id (`gmail:<message id>`). Null for a line written by hand.
 */
export function toolOf(t: Pick<Touch, "collected" | "externalId">, doors: ReadonlyMap<string, { preset: string | null }>): string | null {
  if (!t.collected || !t.externalId) return null;
  const at = t.externalId.indexOf(":");
  if (at <= 0) return null;
  const name = t.externalId.slice(0, at);
  const door = doors.get(name);
  return door ? (presetOf(door.preset ?? name)?.slug ?? name) : name;
}

/** The last thing that happened: in words, through what, and whether they spoke (`theirs`) or we did. */
export type LastView = { at: string; words: string; /** Who spoke: their first name, or `usOf` for ours. */ who: string; /** In the page's voice (`voiceOf`): "Maya wrote on WhatsApp". */ act: string; /** What was said, word for word, or the fact the line records. */ quote: string | null; /** Somebody's own words, not a fact. */ quoted: boolean; channel: Channel; tool: string | null; theirs: boolean };
export type BookRow = {
  key: string;
  name: string;
  /** Role and company, else the email. */
  sub: string | null;
  email: string | null;
  company: string | null;
  role: string | null;
  /** Every way you talk, newest first: a tool when the book knows it (`gmail`, `calcom`), else the channel. A page draws a few. */
  ways: string[];
  last: LastView | null;
  /** Lines in their story. */
  lines: number;
  /** Where they are: their column on the board, `support` while a request of theirs is open, null when nothing is going on. */
  column: BookStage | null;
  /** The same in the workspace's words ("In conversation"). */
  stage: string | null;
  /** Their reminder, when one stands; `today`: due this day. */
  next: (NextView & { today: boolean }) | null;
  /** On the to-do: 0 late, 1 today, past the daily cap or later neither (`dueOf`). */
  due: 0 | 1 | null;
  /** Whose they are: the member of the reminder, else of the last thing done. */
  owner: OwnerView | null;
  /** Their photo, when the book keeps one. */
  avatar: string | null;
};
export type BookStage = BoardColumn | "support";
const BOOK_SORTS = ["last", "name", "company", "stage", "due", "owner"] as const;
export type BookSort = (typeof BOOK_SORTS)[number];
/** What the list's address says: the search words, one stage, whose, the reminder's state, one tool, the order, and how many rows are drawn. */
export type BookQuery = { q: string; stage: BookStage | "none" | null; owner: string | null; next: "missing" | "late" | "today" | null; way: string | null; sort: BookSort; /** The order turned round (`dir=`): a name from Z, the oldest conversation first. */ flip: boolean; /** Rows drawn (`shown=`), a multiple of `BOOK_PAGE`. */ shown: number };
export type BookView = {
  at: string;
  timezone: string;
  total: number;
  found: number;
  q: string;
  query: BookQuery;
  /** Each stage somebody is in, in the board's order, counted before the stage filter. */
  stages: { id: BookStage | "none"; title: string; count: number }[];
  /** Whoever owns somebody, in the book's own order. */
  owners: OwnerView[];
  /** Every member of the workspace: whom a reminder may be given to. */
  members: OwnerView[];
  /** What the reminder filters would show. */
  counts: { missing: number; late: number; today: number };
  rows: BookRow[];
};

const STAGES = [...BOARD_COLUMNS, "support", "none"] as const;

/** The filters and the order of an address; anything else in it is dropped. Words alone (the old call) are a search. */
export function bookQuery(asked: URLSearchParams | string): BookQuery {
  const params = typeof asked === "string" ? new URLSearchParams({ q: asked }) : asked;
  const [owner, way] = [params.get("owner") ?? "", params.get("way") ?? ""];
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    stage: among(STAGES, params.get("stage")),
    owner: /^[a-z0-9_-]{1,40}$/.test(owner) ? owner : null,
    next: among(["missing", "late", "today"] as const, params.get("next")),
    way: /^[a-z0-9-]{1,40}$/.test(way) ? way : null,
    sort: among(BOOK_SORTS, params.get("sort")) ?? "last",
    flip: params.get("dir") === "flip",
    shown: shownOf(params, BOOK_PAGE, 100),
  };
}

/** The list's address with this change: a filter set to null is cleared, the rest kept. `p` is the open person; any other change draws the first page again. */
export function bookHref(q: BookQuery, patch: Partial<BookQuery> & { p?: string | null } = {}, path = "/people"): string {
  const v = { ...q, ...(Object.keys(patch).every((k) => k === "p" || k === "shown") ? {} : { shown: BOOK_PAGE }), ...patch };
  const out = new URLSearchParams();
  if (v.q) out.set("q", v.q);
  if (v.stage) out.set("stage", v.stage);
  if (v.owner) out.set("owner", v.owner);
  if (v.next) out.set("next", v.next);
  if (v.way) out.set("way", v.way);
  if (v.sort !== "last") out.set("sort", v.sort);
  if (v.flip) out.set("dir", "flip");
  if (v.shown > BOOK_PAGE) out.set("shown", String(v.shown));
  if (v.p) out.set("p", v.p);
  const text = out.toString();
  return text ? `${path}?${text}` : path;
}

/** What a row holds before it is drawn: its last line is worded only for the rows a page shows. */
type Held = Omit<BookRow, "last"> & { t: number; top: Touch | undefined; id: { name: string | null; email: string | null }; who: { name: string; company: string | null; email: string | null } };

/** Everybody (or the people of `only`) as rows. */
async function heldOf(store: Store, cfg: Config, now: Date, only?: ReadonlySet<string>, read: Promise<Book> = readBook(store, cfg, now)) {
  const [book, doors] = await Promise.all([read, doorsOf(store)]);
  const people = book.people;
  const board = cardsOf(book, now);
  // Where each person is: the board's own rule, read the board's own way (`cardsOf`); a request open is Support.
  const cards = new Map(board.filter((c) => !book.support.has(c.row.key)).map((c) => [c.row.key, c]));
  const words = vocabularyOf(cfg, book.pipeline.rows.some((r) => r.stage !== "cold"));
  const today = localDay(now, cfg.timezone);
  const due = dueOf(book, cfg, now);
  const held = (only ? people.facts.filter((f) => only.has(f.key)) : people.facts).map((f): Held => {
    const id = f.identity;
    const lines = doneOf(people, f);
    const ways = [...new Set(lines.map((t) => toolOf(t, doors) ?? t.channel))];
    if (!ways.length) ways.push(...[id.email && "email", id.linkedinUrl && "linkedin"].filter((w): w is string => Boolean(w)));
    const top = lines[0];
    const card = cards.get(f.key);
    const column: BookStage | null = book.support.has(f.key) ? "support" : (card?.column ?? null);
    const name = nameOf(id);
    return {
      key: f.key,
      name,
      sub: subOf(id),
      email: id.email,
      company: companyOf(id),
      role: id.role,
      ways,
      lines: lines.length,
      column,
      stage: column === "support" ? "Support" : column ? words.columns[column].title : null,
      next: card?.next ? { ...nextView(card.next, now, cfg.timezone), today: localDay(card.next.at, cfg.timezone) === today } : null,
      due: due.get(f.key) ?? null,
      owner: ownerView(cfg.owners, card?.owner ?? top?.by),
      avatar: people.extra.get(f.key)?.avatar ?? null,
      t: top?.at.getTime() ?? 0,
      top,
      id,
      who: { name, company: companyOf(id), email: id.email },
    };
  });
  return { held, words, rowOf: ({ t: _t, top, id, who: _w, ...row }: Held): BookRow => ({ ...row, last: top ? lastOf(top, id, doors, usOf(cfg, store.viewer, top.by)) : null }) };
}

/** The view as a page reads it: no tool's own id in any text. */
export const bookView = async (store: Store, cfg: Config, q: BookQuery | string, now: Date, /** Every row found, not the first `shown`: an export. */ whole = false) => withoutIds(await bookViewOf(store, cfg, typeof q === "string" ? bookQuery(q) : q, now, whole));

/** The rows of these people only, by key: what the pipeline's cards wear (their ways, their last line, their photo), from the book the board was drawn from. */
export async function bookRows(store: Store, cfg: Config, now: Date, keys: ReadonlySet<string>, book: Promise<Book>): Promise<Record<string, BookRow>> {
  const { held, rowOf } = await heldOf(store, cfg, now, keys, book);
  return withoutIds(Object.fromEntries(held.map((h) => [h.key, rowOf(h)])));
}

const BY_TEXT = new Intl.Collator("en", { sensitivity: "base" });

async function bookViewOf(store: Store, cfg: Config, asked: BookQuery, now: Date, whole: boolean): Promise<BookView> {
  const q = { ...asked, owner: ownerKeyOf(cfg.owners, asked.owner) };
  const { held: all, words, rowOf } = await heldOf(store, cfg, now);
  const named = q.q ? namedBy(q.q) : null;
  const nextIs = (r: Held, state: NonNullable<BookQuery["next"]>) => (state === "missing" ? r.column !== null && r.column !== "support" && r.column !== "won" && r.column !== "lost" && !r.next : r.due === (state === "late" ? 0 : 1));
  // Every filter but the stage's: what the stage pills count.
  const base = all.filter((r) => (!named || named(r.who)) && (!q.owner || r.owner?.key === q.owner) && (!q.next || nextIs(r, q.next)) && (!q.way || r.ways.includes(q.way)));
  const found = base.filter((r) => !q.stage || (r.column ?? "none") === q.stage);
  const at = (c: BookStage | null) => (c === null ? STAGES.length : STAGES.indexOf(c));
  const text = (a: string | null | undefined, b: string | null | undefined) => BY_TEXT.compare(a ?? "", b ?? "");
  const order: Record<BookSort, (a: Held, b: Held) => number> = {
    last: (a, b) => b.t - a.t,
    name: (a, b) => text(a.name, b.name),
    company: (a, b) => text(a.company, b.company),
    stage: (a, b) => at(a.column) - at(b.column),
    due: (a, b) => text(a.next?.at, b.next?.at),
    owner: (a, b) => text(a.owner?.name, b.owner?.name),
  };
  // Whoever has no company, reminder or owner comes last, whichever way the order is turned.
  const blank = (r: Held) => Number(q.sort === "due" ? !r.next : q.sort === "company" ? !r.company : q.sort === "owner" ? !r.owner : false);
  const turn = q.flip ? -1 : 1;
  found.sort((a, b) => blank(a) - blank(b) || turn * order[q.sort](a, b) || b.t - a.t || a.name.localeCompare(b.name));
  const owning = new Set(all.map((r) => r.owner?.key));
  return {
    at: now.toISOString(),
    timezone: cfg.timezone,
    total: all.length,
    found: found.length,
    q: q.q,
    query: q,
    stages: STAGES.map((id) => ({ id, title: id === "support" ? "Support" : id === "none" ? "Not on the board" : words.columns[id].title, count: base.filter((r) => (r.column ?? "none") === id).length })).filter((s) => s.count > 0),
    owners: cfg.owners.flatMap((o) => (owning.has(o.key) ? [ownerView(cfg.owners, o.key)!] : [])),
    members: cfg.owners.map((o) => ownerView(cfg.owners, o.key)!),
    counts: { missing: all.filter((r) => nextIs(r, "missing")).length, late: all.filter((r) => nextIs(r, "late")).length, today: all.filter((r) => nextIs(r, "today")).length },
    rows: (whole ? found : found.slice(0, q.shown)).map(rowOf),
  };
}

/** A cell of a CSV: quoted when it must be, and never read as a formula by a spreadsheet. */
export const cell = (v: string | null | undefined) => {
  const s = (v ?? "").replace(/^([=+\-@\t\r])/, "'$1");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** The list as a spreadsheet opens it: one row a person, the columns the page shows. */
export function bookCsv(v: Pick<BookView, "rows">): string {
  const head = ["Name", "Email", "Company", "Role", "Stage", "Reminder due", "Reminder", "Owner", "Last contact", "Last line", "Channels", "Lines"];
  const rows = v.rows.map((r) => [r.name, r.email, r.company, r.role, r.stage, r.next?.at.slice(0, 10), r.next?.note, r.owner?.name, r.last?.at.slice(0, 10), r.last ? (r.last.quoted && r.last.quote ? r.last.quote : r.last.act) : null, r.ways.join(" "), String(r.lines)]);
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
