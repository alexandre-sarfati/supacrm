/**
 * EVERYTHING THAT LANDED, newest first: one line per thing done with anybody (a message, a call, a form filled), with
 * who it is about and the tool it came through. The board says where people are; this page says what happened.
 * Pure over the store's reads; a page words the dates in its reader's day.
 */
import { readBook } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { namedBy } from "@gtmsync/rules";
import type { Touch } from "@gtmsync/rules";
import { nameOf, ownerKeyOf, ownerView } from "./board.ts";
import type { OwnerView } from "./board.ts";
import { doneOf, doorsOf, lastOf, subOf, toolOf } from "./book.ts";
import type { LastView } from "./book.ts";
import { saidByThem, withoutIds } from "./words.ts";

/** The lines a page draws at first, and how many more each "Show more" adds. */
export const ACTIVITY_PAGE = 100;

/** What the page's address says: one tool or channel (`way`), one member (`by`), only what they said (`theirs`), the search words, and how many lines are drawn. */
export type ActivityQuery = { way: string | null; /** One member's lines (their key or handle). */ by: string | null; theirs: boolean; q: string; /** Lines drawn (`shown=`), a multiple of `ACTIVITY_PAGE`. */ shown: number };
export type ActivityLine = LastView & { /** Their own answer: what "They said" keeps. */ said: boolean; key: string; name: string; sub: string | null; /** Their photo, when the book keeps one. */ avatar: string | null; /** The person's ways, newest first: their ring. */ ways: string[]; owner: OwnerView | null };
export type ActivityView = {
  at: string;
  timezone: string;
  /** Every line the book holds, before any filter. */
  total: number;
  /** Everybody the book holds, with a line or not. */
  people: number;
  /** Lines they wrote or said, before any filter. */
  theirs: number;
  found: number;
  q: ActivityQuery;
  /** Each tool or channel lines came through, the busiest first. */
  ways: { way: string; count: number }[];
  /** Each member lines are signed by, in the book's own order, with how many. */
  members: (OwnerView & { count: number })[];
  lines: ActivityLine[];
};

export function activityQuery(params: URLSearchParams): ActivityQuery {
  const way = params.get("way") ?? "";
  const by = params.get("by") ?? "";
  const shown = Number(params.get("shown"));
  return { way: /^[a-z0-9-]{1,40}$/.test(way) ? way : null, by: /^[a-z0-9_-]{1,40}$/.test(by) ? by : null, theirs: params.get("theirs") === "1", q: (params.get("q") ?? "").trim().slice(0, 100), shown: Number.isInteger(shown) && shown > ACTIVITY_PAGE ? Math.min(Math.ceil(shown / ACTIVITY_PAGE), 100) * ACTIVITY_PAGE : ACTIVITY_PAGE };
}

/** The view as a page reads it: no tool's own id in any text. */
export const activityView = async (...asked: Parameters<typeof activityViewOf>) => withoutIds(await activityViewOf(...asked));
async function activityViewOf(store: Store, cfg: Config, asked: ActivityQuery, now: Date): Promise<ActivityView> {
  const q = { ...asked, by: ownerKeyOf(cfg.owners, asked.by) };
  // The book as the other tabs read it (kept until something is written), and the doors beside it: one wait, not two.
  const [{ people }, doors] = await store.together(() => readBook(store, cfg, now), () => doorsOf(store));
  const named = q.q ? namedBy(q.q) : null;
  const owners = new Map<string | undefined, OwnerView | null>();
  const ownerOf = (by: string | undefined) => (owners.has(by) ? owners.get(by)! : owners.set(by, ownerView(cfg.owners, by)).get(by)!);
  // Every line is counted and filtered; only the lines a page shows are worded (`lastOf`).
  type Held = { line: Touch; id: { name: string | null; email: string | null }; who: Pick<ActivityLine, "key" | "name" | "sub" | "avatar" | "ways">; said: boolean; owner: OwnerView | null; t: number; way: string; hit: boolean };
  const all: Held[] = [];
  for (const f of people.facts) {
    const id = f.identity;
    const lines = doneOf(people, f);
    if (!lines.length) continue;
    const tools = lines.map((t) => toolOf(t, doors) ?? t.channel);
    const who = { key: f.key, name: nameOf(id), sub: subOf(id), avatar: people.extra.get(f.key)?.avatar ?? null, ways: [...new Set(tools)] };
    const hit = !named || named({ name: who.name, company: id.company, email: id.email });
    lines.forEach((t, i) => all.push({ line: t, id, who, said: saidByThem(t), owner: ownerOf(t.by), t: t.at.getTime(), way: tools[i]!, hit }));
  }
  const count = new Map<string, number>();
  for (const l of all) count.set(l.way, (count.get(l.way) ?? 0) + 1);
  const found = all.filter((l) => l.hit && (!q.way || l.way === q.way) && (!q.by || l.owner?.key === q.by) && (!q.theirs || l.said)).sort((a, b) => b.t - a.t || a.who.name.localeCompare(b.who.name));
  return {
    at: now.toISOString(),
    timezone: cfg.timezone,
    total: all.length,
    people: people.facts.length,
    theirs: all.filter((l) => l.said).length,
    found: found.length,
    q,
    ways: [...count].map(([way, c]) => ({ way, count: c })).sort((a, b) => b.count - a.count || a.way.localeCompare(b.way)),
    members: cfg.owners.flatMap((o) => { const count = all.filter((l) => l.owner?.key === o.key).length; return count ? [{ ...ownerView(cfg.owners, o.key)!, count }] : []; }),
    lines: found.slice(0, q.shown).map((l): ActivityLine => ({ ...lastOf(l.line, l.id, doors), said: l.said, ...l.who, owner: l.owner })),
  };
}
