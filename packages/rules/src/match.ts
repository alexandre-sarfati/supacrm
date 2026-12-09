/**
 * THE ONE NAME MATCHER of the pipeline: the words somebody says, each found in a person's name, company or email
 * address. The two tools' lookup by name (`core/book/ask.ts`, `log.ts`) and the pipeline's search box (`/pipeline?q=`)
 * all use it. Accents, case and the punctuation around a word never count, and a letter typed without its key reads
 * alike (`Mueller` for `Müller`, `Soren` for `Søren`). Pure.
 */
type Named = { name: string | null; company: string | null; email: string | null };

/** Letters that do not decompose into a base letter and a mark. */
const PLAIN: Record<string, string> = { ß: "ss", ø: "o", æ: "ae", œ: "oe", ł: "l", đ: "d" };
/** How an umlaut is typed on a keyboard without one. */
const TYPED: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue" };
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[ßøæœłđ]/g, (c) => PLAIN[c]!);
const typed = (s: string) => fold(s.toLowerCase().normalize("NFC").replace(/[äöü]/g, (c) => TYPED[c]!));
/** Both spellings of a text: accents dropped, and umlauts as typed. */
const spellings = (s: string) => {
  const [a, b] = [fold(s), typed(s)];
  return a === b ? [a] : [a, b];
};
/** The words of a saying: split on spaces and commas, the punctuation around each and a possessive ending dropped. */
const wordsOf = (said: string) =>
  said
    .split(/[\s,;]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").replace(/['’]s$/i, ""))
    .filter(Boolean);
/** Words that link a name to a company or dress it, in a sentence said aloud: they name nobody. */
const LINKING = new Set(["from", "at", "of", "the", "with", "in", "and", "mr", "mrs", "ms", "dr", "chez", "everyone", "everybody", "anyone", "anybody", "all", "people", "contacts", "who", "works", "working"]);
const heldOf = (p: Named) => spellings([p.name, p.company, p.email].filter(Boolean).join(" ")).join(" ");
const test = (words: string[]) => {
  const each = words.map(spellings);
  return (p: Named) => {
    const held = heldOf(p);
    return each.every((w) => w.some((s) => held.includes(s)));
  };
};

/** The test for one saying: true for a person every word of it is found in. Nothing said matches nobody. */
export function namedBy(said: string): (person: Named) => boolean {
  const words = wordsOf(said);
  return words.length === 0 ? () => false : test(words);
}

/**
 * Everybody a saying names. Every word counts first; when that names nobody, the saying is read again without its
 * linking words ("Jane from Acme" is Jane, Acme).
 */
export function named<T extends Named>(said: string, people: readonly T[]): T[] {
  const words = wordsOf(said);
  if (words.length === 0) return [];
  const all = people.filter(test(words));
  const bare = words.filter((w) => !LINKING.has(w.toLowerCase()));
  return all.length || bare.length === 0 || bare.length === words.length ? all : people.filter(test(bare));
}

/** Letters apart (insert, delete, replace), counted up to `max`: more reads `max + 1`. */
function apart(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  return row[b.length]!;
}

/**
 * WHO A SAYING THAT NAMES NOBODY MAY HAVE MEANT: the people most of its words are found in or nearly spelled in (a
 * letter off in a word of three or more, two in a word of seven or more), the most words first, `max` at most. Only
 * ever a list to choose from: a near spelling never stands for a person.
 */
export function closestTo<T extends Named>(said: string, people: readonly T[], max = 5): T[] {
  const words = wordsOf(said).map((w) => fold(w)).filter((w) => !LINKING.has(w));
  if (words.length === 0) return [];
  const off = (w: string) => (w.length >= 7 ? 2 : w.length >= 3 ? 1 : 0);
  const scored = people.map((p) => {
    const held = heldOf(p);
    const tokens = held.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    return { p, n: words.filter((w) => tokens.some((t) => (w.length >= 3 ? t.includes(w) : t.startsWith(w)) || apart(w, t, off(w)) <= off(w))).length };
  });
  const best = Math.max(0, ...scored.map((s) => s.n));
  return best === 0 ? [] : scored.filter((s) => s.n === best).slice(0, max).map((s) => s.p);
}
