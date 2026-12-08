/**
 * WHAT THE PRODUCT'S OWN PAGES SAY, in words and addresses: the board's filters as links, a column's head and its
 * fold, a due day and a last contact said short, the filter of whose cards, the planned answer of a support line.
 * The pages themselves (apps/app/src/app/pipeline, support; their components) draw these over the view models
 * (docs/architecture.md, "The views and the pages"): they compute nothing else. Pure.
 */
import type { BoardQuery, BoardView, OwnerView } from "../view/board.ts";
import type { SupportLineView } from "../view/support.ts";
import { localDay } from "@gtmsync/rules";
import { dayWords } from "../view/words.ts";

/** Only an address a browser may follow from a link: a page never prints a `javascript:` one a source wrote. */
export const safeHref = (href: string) => (/^(https?:|mailto:|tel:|\/)/i.test(href) ? href : "#");

export type PageQuery = BoardQuery & { p: string | null };

/** The board's address with this change: a filter set to null is cleared, everything else is kept. */
export function href(q: PageQuery, patch: Partial<PageQuery> = {}, path = "/pipeline"): string {
  const v = { ...q, ...patch };
  const out = new URLSearchParams();
  if (v.e) out.set("e", v.e);
  if (v.owner) out.set("owner", v.owner);
  if (v.next) out.set("next", v.next);
  if (v.moved) out.set("moved", "1");
  if (v.repair) out.set("repair", "1");
  if (v.risk) out.set("risk", v.risk);
  if (v.q) out.set("q", v.q);
  if (v.p) out.set("p", v.p);
  const text = out.toString();
  return text ? `${path}?${text}` : path;
}

/** People a folded list shows before "use the search box". */
export const REST_LISTED = 20;
/** Timeline lines a panel shows before "Show all". */
export const STORY_VISIBLE = 10;
/** Cards a column always shows: when less is for today, the soonest of what comes later are drawn as cards too. */
const COLUMN_HEAD = 3;

/** A column's cards in two: those drawn whole (for today, then the soonest to make three), and the others, the soonest first, one line each. */
export function headOf<T extends { later: boolean; next: { at: string } | null }>(shown: readonly T[]): [T[], T[]] {
  const today = shown.filter((x) => !x.later);
  const later = shown.filter((x) => x.later).sort((a, b) => (a.next?.at ?? "").localeCompare(b.next?.at ?? ""));
  const fill = Math.max(0, COLUMN_HEAD - today.length);
  return [[...today, ...later.slice(0, fill)], later.slice(fill)];
}

/** The board's people as it draws them, column by column, top to bottom (cards, "Later", the fold, the queue under "To contact"), then won and lost: the panel's previous and next. */
export function boardOrder(board: Pick<BoardView, "columns" | "queue" | "won" | "lost">): string[] {
  const columns = board.columns.flatMap((c) => [...headOf(c.shown).flat(), ...c.rest, ...(c.id === "to_contact" ? board.queue : [])]);
  return [...columns, ...board.won.shown, ...board.won.rest, ...board.lost.shown, ...board.lost.rest].map((x) => x.key);
}

/** A due day as a card says it: "Today", "Tomorrow", "Mon 8", "15 Dec", "Late 2d". */
export function dueWords(due: Date, now: Date, timeZone: string): { text: string; tone: "late" | "today" | "soon" } {
  const days = localDay(due, timeZone) - localDay(now, timeZone);
  if (days < 0) return { text: `Late ${-days}d`, tone: "late" };
  if (days === 0) return { text: "Today", tone: "today" };
  if (days === 1) return { text: "Tomorrow", tone: "soon" };
  return { text: days < 7 ? due.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone }) : dayWords(due, now, timeZone), tone: "soon" };
}

/** How long ago, in a card's footer: "today", "yesterday", "3d ago", then the date. */
export function agoShort(d: Date, now: Date, timeZone: string): string {
  const days = localDay(now, timeZone) - localDay(d, timeZone);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 30 ? `${days}d ago` : dayWords(d, now, timeZone);
}

/** The filter of whose cards: everybody, then the member looking first ("Me"), then the others by first name, in the book's order. */
export function whoseFilter(owners: readonly OwnerView[], me: string | null): { key: string | null; label: string }[] {
  const mine = me ? [...owners].sort((a, b) => Number(b.key === me) - Number(a.key === me)) : owners;
  return [{ key: null, label: "All" }, ...mine.map((o) => ({ key: o.key, label: o.key === me ? "Me" : o.name.split(/\s+/)[0]! }))];
}

/** The planned answer of a support line: a day, not an instant (noon keeps it that day in the team's timezone); its words are not said twice when they are the request's own. */
export function plannedWords(next: NonNullable<SupportLineView["next"]>, asked: string, now: Date, timeZone: string): string {
  const day = dueWords(new Date(`${next.due}T12:00:00Z`), now, timeZone).text.replace(/^(Today|Tomorrow|Late)/, (w) => w.toLowerCase());
  return `Answer planned ${day}${asked.startsWith(next.first.replace(/[.!?]$/, "")) ? "" : `: ${next.first}`}`;
}

/** Who a support request waits on, in words. */
export const waitingWords = (s: { waitingOn: "us" | "them"; waited: string }) => (s.waitingOn === "us" ? `waiting on us ${s.waited}` : "we answered, waiting on them");
