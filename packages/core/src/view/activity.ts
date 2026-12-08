/**
 * EVERYTHING THAT LANDED, newest first: one line per thing done with anybody (a message, a call, a form filled), with
 * who it is about and the tool it came through. The board says where people are; this page says what happened.
 * Pure over the store's reads; a page words the dates in its reader's day.
 */
import { loadPeople } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { namedBy } from "@gtmsync/rules";
import { nameOf, ownerView } from "./board.ts";
import type { OwnerView } from "./board.ts";
import { lastOf } from "./book.ts";
import type { LastView } from "./book.ts";
import { saidByThem, withoutIds } from "./words.ts";

/** The lines a page draws before "narrow it down". */
export const ACTIVITY_SHOWN = 300;

/** What the page's address says: one tool or channel (`way`), only what they said (`theirs`), the search words. */
export type ActivityQuery = { way: string | null; theirs: boolean; q: string };
export type ActivityLine = LastView & { /** Their own answer: what "They said" keeps. */ said: boolean; key: string; name: string; sub: string | null; /** Their photo, when the book keeps one. */ avatar: string | null; /** The person's ways, newest first: their ring. */ ways: string[]; owner: OwnerView | null };
export type ActivityView = {
  at: string;
  timezone: string;
  /** Every line the book holds, before any filter. */
  total: number;
  /** Lines they wrote or said, before any filter. */
  theirs: number;
  found: number;
  q: ActivityQuery;
  /** Each tool or channel lines came through, the busiest first. */
  ways: { way: string; count: number }[];
  lines: ActivityLine[];
};

export function activityQuery(params: URLSearchParams): ActivityQuery {
  const way = params.get("way") ?? "";
  return { way: /^[a-z0-9-]{1,40}$/.test(way) ? way : null, theirs: params.get("theirs") === "1", q: (params.get("q") ?? "").trim().slice(0, 100) };
}

/** The view as a page reads it: no tool's own id in any text. */
export const activityView = async (...asked: Parameters<typeof activityViewOf>) => withoutIds(await activityViewOf(...asked));
async function activityViewOf(store: Store, cfg: Config, q: ActivityQuery, now: Date): Promise<ActivityView> {
  const people = await loadPeople(store, now);
  const doors = new Map((await store.doors()).map((d) => [d.name, d]));
  const named = q.q ? namedBy(q.q) : null;
  const all: (ActivityLine & { t: number; way: string; hit: boolean })[] = [];
  for (const f of people.facts) {
    const id = f.identity;
    const lines = [...f.touches, ...(people.support.get(f.key) ?? [])].filter((t) => t.outcome !== "planned").sort((a, b) => b.at.getTime() - a.at.getTime());
    if (!lines.length) continue;
    const said = lines.map((t) => lastOf(t, id, doors));
    const ways = [...new Set(said.map((l) => l.tool ?? l.channel))];
    const who = { key: f.key, name: nameOf(id), sub: [id.role, id.company].filter(Boolean).join(" · ") || (id.name ? id.email : null) || null, avatar: people.extra.get(f.key)?.avatar ?? null, ways };
    const hit = !named || named({ name: who.name, company: id.company, email: id.email });
    lines.forEach((t, i) => all.push({ ...said[i]!, said: saidByThem(t), ...who, owner: ownerView(cfg.owners, t.by), t: t.at.getTime(), way: ways.length ? (said[i]!.tool ?? said[i]!.channel) : "chat", hit }));
  }
  const count = new Map<string, number>();
  for (const l of all) count.set(l.way, (count.get(l.way) ?? 0) + 1);
  const found = all.filter((l) => l.hit && (!q.way || l.way === q.way) && (!q.theirs || l.said)).sort((a, b) => b.t - a.t || a.name.localeCompare(b.name));
  return {
    at: now.toISOString(),
    timezone: cfg.timezone,
    total: all.length,
    theirs: all.filter((l) => l.said).length,
    found: found.length,
    q,
    ways: [...count].map(([way, c]) => ({ way, count: c })).sort((a, b) => b.count - a.count || a.way.localeCompare(b.way)),
    lines: found.slice(0, ACTIVITY_SHOWN).map(({ t: _t, way: _w, hit: _h, ...line }) => line),
  };
}
