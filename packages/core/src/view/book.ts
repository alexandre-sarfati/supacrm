/**
 * THE BOOK AS A PAGE DRAWS IT: everyone, one row each, the newest conversation first. Who they are, the ways you talk
 * (the ring a page draws around them), and the last thing that happened. No score, no due day, no next step: the book
 * remembers, the assistant decides. Pure over the store's reads; a page words the dates in its reader's day.
 */
import { loadPeople } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { namedBy } from "@gtmsync/rules";
import type { Channel, Touch } from "@gtmsync/rules";
import { nameOf, ownerView } from "./board.ts";
import type { OwnerView } from "./board.ts";
import { presetOf } from "../connectors/presets.ts";
import { gistOf, isTheirs, lineWords, voiceOf, withoutIds } from "./words.ts";

/** One line as a page says it: who did what, the words, through which tool, and who spoke. */
export function lastOf(t: Touch, id: { name: string | null; email: string | null }, doors: ReadonlyMap<string, { preset: string | null }>): LastView {
  const theirs = isTheirs(t);
  return { at: t.at.toISOString(), words: gistOf(t.note) ?? lineWords(t), ...voiceOf(t, id.name?.trim().split(/\s+/)[0] || id.email?.split("@")[0] || "They", theirs ? "them" : "us"), channel: t.channel, tool: toolOf(t, doors), theirs };
}

/** The rows a page draws before "search to find the rest". */
export const BOOK_SHOWN = 200;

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
export type LastView = { at: string; words: string; /** In the page's voice (`voiceOf`): "Maya wrote on WhatsApp". */ act: string; /** What was said, word for word, or the fact the line records. */ quote: string | null; /** Somebody's own words, not a fact. */ quoted: boolean; channel: Channel; tool: string | null; theirs: boolean };
export type BookRow = {
  key: string;
  name: string;
  /** Role and company, else the email. */
  sub: string | null;
  /** Every way you talk, newest first: a tool when the book knows it (`gmail`, `calcom`), else the channel. A page draws a few. */
  ways: string[];
  last: LastView | null;
  /** Lines in their story. */
  lines: number;
  owner: OwnerView | null;
  /** Their photo, when the book keeps one. */
  avatar: string | null;
};
export type BookView = { at: string; timezone: string; total: number; found: number; q: string; rows: BookRow[] };

/** The view as a page reads it: no tool's own id in any text. */
export const bookView = async (...asked: Parameters<typeof bookViewOf>) => withoutIds(await bookViewOf(...asked));
async function bookViewOf(store: Store, cfg: Config, q: string, now: Date): Promise<BookView> {
  const people = await loadPeople(store, now);
  const doors = new Map((await store.doors()).map((d) => [d.name, d]));
  const all = people.facts.map((f): BookRow & { t: number; who: { name: string; company: string | null; email: string | null } } => {
    const id = f.identity;
    const lines = [...f.touches, ...(people.support.get(f.key) ?? [])].filter((t) => t.outcome !== "planned").sort((a, b) => b.at.getTime() - a.at.getTime());
    const ways = [...new Set(lines.map((t) => toolOf(t, doors) ?? t.channel))];
    if (!ways.length) ways.push(...[id.email && "email", id.linkedinUrl && "linkedin"].filter((w): w is string => Boolean(w)));
    const top = lines[0];
    const owner = top ? ownerView(cfg.owners, top.by) : null;
    return {
      key: f.key,
      name: nameOf(id),
      sub: [id.role, id.company].filter(Boolean).join(" · ") || (id.name ? id.email : null) || null,
      ways,
      last: top ? lastOf(top, id, doors) : null,
      lines: lines.length,
      owner,
      avatar: people.extra.get(f.key)?.avatar ?? null,
      t: top?.at.getTime() ?? 0,
      who: { name: nameOf(id), company: id.company, email: id.email },
    };
  });
  const named = q.trim() ? namedBy(q) : null;
  const found = named ? all.filter((r) => named(r.who)) : all;
  found.sort((a, b) => b.t - a.t || a.name.localeCompare(b.name));
  return { at: now.toISOString(), timezone: cfg.timezone, total: all.length, found: found.length, q: q.trim(), rows: found.slice(0, BOOK_SHOWN).map(({ t: _t, who: _w, ...row }) => row) };
}
