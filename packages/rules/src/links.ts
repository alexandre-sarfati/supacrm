import type { Focus } from "./types.ts";

/**
 * WHERE THE TEAM IS SENT: the board's addresses every notification is built from, and the few words a line says about
 * a person's place in the pipeline. `origin` is the instance's own (`config.boardUrl`). Pure.
 */

/** The board's path, with its filters (`e` the entrance, `next`, `owner`, `q`). */
export function boardPath(filter: Record<string, string> = {}): string {
  const query = new URLSearchParams(filter).toString();
  return query ? `/pipeline?${query}` : "/pipeline";
}

/** The path of one person open beside the board. */
export const personPath = (key: string): string => boardPath({ p: key });

export const boardUrl = (origin: string, filter: Record<string, string> = {}): string => `${origin}${boardPath(filter)}`;

/** THE link of a person: the board with their panel open. */
export const personUrl = (origin: string, key: string): string => `${origin}${personPath(key)}`;

/** A person's place in the pipeline as a notification says it: the score, and why they are on the short list (null: not on it). */
export type Standing = { score: number; focus: Focus | null };

const STANDING_WORDS = {
  en: { on: "on the short list", off: "not on the short list" },
  fr: { on: "sur la liste courte", off: "hors liste courte" },
} as const;

/** "score 62 · on the short list"; nothing for somebody the pipeline has not read yet. */
export function standingWords(s: Standing | null, lang: keyof typeof STANDING_WORDS): string | null {
  return s ? `score ${Math.round(s.score)} · ${STANDING_WORDS[lang][s.focus ? "on" : "off"]}` : null;
}
