/**
 * THE REPORT OF A LIST (`?view=report`): who is on it by persona and country, its groups, its emails, how fresh their
 * words are, what the second reader said, where they were found, and what they care about. Every figure is a count of
 * rows; the page turns most into a filter of the same list.
 */
import type { ListProfile } from "@gtmsync/db";
import { dayIn } from "@gtmsync/rules";

/** How old their words are: up to 30 days, 90, a year, older, words with no date, or no words to quote. */
export const FRESH = ["30", "90", "year", "older", "none", "silent"] as const;
export type Fresh = (typeof FRESH)[number];
const AGES = { "30": 30, "90": 90, year: 365 };

/** The dates of one age: from `from`, before `until`. */
export function freshRange(fresh: Fresh, now: Date, timezone: string): { from: string | null; until: string | null; undated: boolean; silent: boolean } {
  const ago = (days: number) => dayIn(new Date(now.getTime() - days * 86_400_000), timezone);
  const dated = { undated: false, silent: false };
  if (fresh === "none" || fresh === "silent") return { from: null, until: null, undated: fresh === "none", silent: fresh === "silent" };
  if (fresh === "older") return { from: null, until: ago(AGES.year), ...dated };
  return { from: ago(AGES[fresh]), until: fresh === "30" ? null : ago(AGES[fresh === "90" ? "30" : "90"]), ...dated };
}

type Count = { value: string; n: number };
export type ListReport = {
  /** Who the persona, group, email, words and theme blocks count: the people ready, else everybody. */
  show: "ready" | "all";
  people: number;
  /** Persona by country, the biggest countries; `rest` counts the people of the others. Null: nothing to cross. */
  matrix: { countries: string[]; rows: { persona: string; cells: number[]; rest: number; total: number }[] } | null;
  groups: { value: string; n: number; verified: number; words: number }[];
  email: Count[];
  fresh: Count[];
  /** How many of them each fact is known of; empty when nothing but what every row has could be said. */
  known: Count[];
  /** Over everybody the second reader judged. */
  audit: Count[];
  /** Over everybody read: `kept` were not set aside; of those, `email` have an address and `right` the second reader confirmed. */
  sources: { value: string; read: number; kept: number; email: number; right: number }[];
  /** How many by `quality`, in fifths ("0" is under 20, "4" is 80 and over). */
  quality: Count[];
  /** What is most often `missing`. */
  missing: Count[];
  /** Why people were set aside, over everybody read. */
  reasons: Count[];
  themes: { persona: string; people: number; top: Count[] }[];
};

export const themesOf = (text: string | null) => new Set((text ?? "").split(",").map((t) => t.trim()).filter(Boolean));
const COUNTRIES = 6;
const SOURCES = 10;
const THEMES = 6;
const MISSING = 6;
const REASONS = 10;
const AUDITS = ["RIGHT", "MOVE", "DOUBT", "WRONG"];
const EMAILS = ["verified", "published", "unsure", "none", ""];
/** The facts the report measures, and where a profile says whether one is known. */
export const KNOWN = ["email", "words", "dated", "sells", "site", "size"] as const;
export type Known = (typeof KNOWN)[number];
const KNOWS: Record<Known, keyof ListProfile> = { email: "hasEmail", words: "words", dated: "dated", sells: "sells", site: "site", size: "size" };
/** The biggest counts first; ties by name. */
export const most = (by: Map<string, number>): Count[] => [...by].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n || a.value.localeCompare(b.value));
const add = (by: Map<string, number>, key: string, n: number) => by.set(key, (by.get(key) ?? 0) + n);
const inOrder = (by: Map<string, number>, order: readonly string[]): Count[] => order.flatMap((value) => (by.has(value) ? [{ value, n: by.get(value)! }] : []));

export function listReport(rows: ListProfile[], show: "ready" | "all", now: Date, timezone: string): ListReport {
  const ranges = FRESH.map((value) => ({ value, ...freshRange(value, now, timezone) }));
  const age = (day: string | null, words: boolean) => (!words ? "silent" : day === null ? "none" : ranges.find((r) => !r.undated && !r.silent && (r.from === null || day >= r.from) && (r.until === null || day < r.until))!.value);
  let people = 0;
  const countries = new Map<string, number>();
  const personas = new Map<string, Map<string, number>>();
  const groups = new Map<string, { n: number; verified: number; words: number }>();
  const email = new Map<string, number>();
  const fresh = new Map<string, number>();
  const known = new Map<string, number>(KNOWN.map((k) => [k, 0]));
  const audit = new Map<string, number>();
  const sources = new Map<string, { read: number; kept: number; email: number; right: number }>();
  const quality = new Map<string, number>();
  const missing = new Map<string, number>();
  const reasons = new Map<string, number>();
  const themes = new Map<string, { people: number; top: Map<string, number> }>();
  for (const r of rows) {
    if (r.audit) add(audit, r.audit, r.n);
    if (r.source) {
      const s = sources.get(r.source) ?? sources.set(r.source, { read: 0, kept: 0, email: 0, right: 0 }).get(r.source)!;
      s.read += r.n;
      if (r.state !== "skipped") {
        s.kept += r.n;
        if (r.hasEmail) s.email += r.n;
        if (r.audit === "RIGHT") s.right += r.n;
      }
    }
    if (r.state === "skipped") add(reasons, r.aside ?? "", r.n);
    if (show === "ready" && r.state !== "ready") continue;
    people += r.n;
    add(email, r.email ?? "", r.n);
    add(fresh, age(r.day, r.words), r.n);
    for (const k of KNOWN) if (r[KNOWS[k]]) add(known, k, r.n);
    if (r.quality !== null) add(quality, String(r.quality), r.n);
    for (const fact of themesOf(r.missing)) add(missing, fact, r.n);
    if (r.group) {
      const g = groups.get(r.group) ?? groups.set(r.group, { n: 0, verified: 0, words: 0 }).get(r.group)!;
      g.n += r.n;
      if (r.email === "verified") g.verified += r.n;
      if (r.words) g.words += r.n;
    }
    if (!r.persona) continue;
    add(countries, r.country ?? "", r.n);
    add(personas.get(r.persona) ?? personas.set(r.persona, new Map()).get(r.persona)!, r.country ?? "", r.n);
    const own = themesOf(r.themes);
    if (!own.size) continue;
    const t = themes.get(r.persona) ?? themes.set(r.persona, { people: 0, top: new Map() }).get(r.persona)!;
    t.people += r.n;
    for (const theme of own) add(t.top, theme, r.n);
  }
  const wide = most(countries).sort((a, b) => Number(a.value === "") - Number(b.value === "")).slice(0, COUNTRIES).map((c) => c.value);
  const lines = [...personas].map(([persona, by]) => {
    const total = [...by.values()].reduce((a, b) => a + b, 0);
    const cells = wide.map((c) => by.get(c) ?? 0);
    return { persona, cells, rest: total - cells.reduce((a, b) => a + b, 0), total };
  }).sort((a, b) => b.total - a.total || a.persona.localeCompare(b.persona));
  return {
    show,
    people,
    matrix: lines.length && wide.some((c) => c !== "") ? { countries: wide, rows: lines } : null,
    groups: [...groups].map(([value, g]) => ({ value, ...g })).sort((a, b) => a.value.localeCompare(b.value)),
    // A block that only says "not known" for everybody says nothing.
    email: email.size === 1 && email.has("") ? [] : inOrder(email, EMAILS),
    fresh: fresh.size === 1 && (fresh.has("none") || fresh.has("silent")) ? [] : inOrder(fresh, FRESH),
    known: [...known.values()].some((v) => v > 0) ? inOrder(known, KNOWN) : [],
    audit: inOrder(audit, AUDITS),
    sources: [...sources].map(([value, s]) => ({ value, ...s })).sort((a, b) => b.read - a.read || a.value.localeCompare(b.value)).slice(0, SOURCES),
    quality: inOrder(quality, ["4", "3", "2", "1", "0"]),
    missing: most(missing).slice(0, MISSING),
    reasons: most(reasons).slice(0, REASONS),
    themes: lines.flatMap((l) => {
      const t = themes.get(l.persona);
      return t ? [{ persona: l.persona, people: t.people, top: most(t.top).slice(0, THEMES) }] : [];
    }),
  };
}
