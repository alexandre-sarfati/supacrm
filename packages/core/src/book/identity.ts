/**
 * A NAME AND A COMPANY AS A PERSON WRITES THEM, whatever the source typed: applied once, where a person's facts are
 * read (`loadPeople`), so every view and every answer agree. A record is kept as given; a correction written by hand
 * is taken as written. Nothing is guessed: a rule only takes away what is not the name (a mark, a title after a
 * comma, a tagline) or puts the capitals where a name has them. Pure.
 */

/** Words a name keeps in lower case between its parts ("Hugo de Thiersant"). */
const PARTICLES = new Set(["de", "du", "des", "la", "le", "van", "von", "der", "den", "di", "da", "dos", "el", "al", "bin", "ben", "y", "e"]);
/** A picture or a mark typed in a name: an emoji, a tick, a star. */
const MARK = /[\p{Extended_Pictographic}\p{So}\p{Sk}\u{FE0F}\u{200D}]/u;
const MARKS = new RegExp(MARK.source, "gu");
const capital = (w: string) => w.slice(0, 1).toUpperCase() + w.slice(1).toLowerCase();
/** Each part of a word joined by a hyphen or an apostrophe takes its capital ("jean-pierre", "o'neil"). */
const capitals = (w: string) => w.replace(/[^-'’]+/g, capital);

/**
 * "SILVINA LAYANI" is Silvina Layani, "stephane molinaro" Stephane Molinaro, "David cohen" David Cohen; "Ted Kaouk,
 * PhD", "Jaganath Niku (MBA IT)" and "David Ferrer 🧄" lose what is not their name; "Renzo RIZZELLO ⚡ Automatisation"
 * stops at the mark. An address or nothing but digits and signs names nobody: null. Two capitals stay ("AJ").
 */
export function properName(given: string | null): string | null {
  if (!given || /[^\s@]@[^\s@]+\.\p{L}{2,}/u.test(given)) return null;
  let name = given.replace(/\s*\([^)]*\)?/g, " ").trim();
  // A mark inside the name opens a tagline; one before or after it is only taken away.
  name = name.replace(new RegExp(`^(?:${MARK.source}|\\s)+`, "u"), "");
  const mark = name.search(MARK);
  if (mark > 0) name = name.slice(0, mark);
  name = name.split(/\s[|·•–—]\s/)[0]!.replace(MARKS, "");
  const comma = name.indexOf(",");
  if (comma > 0 && name.slice(0, comma).trim().includes(" ")) name = name.slice(0, comma);
  const words = name.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.some((w) => /\p{L}/u.test(w))) return null;
  const lower = words.every((w) => w === w.toLowerCase());
  const upper = words.every((w) => w === w.toUpperCase());
  return words
    .map((w, i) => {
      if (/\d|_/.test(w)) return w;
      // Capitals as typed: a surname ("DUPONT") or a whole name; three alone may be letters that stand for something ("PhD MBA").
      if (/^\p{Lu}[\p{Lu}'’-]+$/u.test(w)) return w.length >= 4 || (w.length === 3 && upper && words.length > 1) || (w.length === 2 && PARTICLES.has(w.toLowerCase())) ? capitals(w) : w;
      if (w !== w.toLowerCase() || !/^\p{Ll}/u.test(w)) return w;
      // Lower case as typed. A whole name so: every part takes its capital but a particle between two ("hugo de la tour").
      // One part so: the first or the last is a name typed fast ("David cohen"), one between is left as typed.
      const between = i > 0 && i < words.length - 1;
      if (lower) return between && PARTICLES.has(w) ? w : capitals(w);
      return !between && w.length >= 3 ? capitals(w) : w;
    })
    .join(" ");
}

/** What opens a job title, not a company's name. */
const ROLE = /^(managing director|director|founder|co-?founder|owner|ceo|cto|cmo|coo|cfo|head of|vp|vice president|president|partner|consultant|freelance|manager|fondat(eur|rice)|g[ée]rant|directeur|directrice|dirigeant)\b/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/**
 * A company's name, not the line of a profile: "Hoogly | Replacing static surveys…" is Hoogly, "Digital Dodo - GTM
 * Engineering for B2B SaaS" Digital Dodo. An address, or a headline that opens with a job title ("Managing Director |
 * 30 years of R&D"), names no company: null.
 */
export function properCompany(given: string | null): string | null {
  const whole = (given ?? "").replace(MARKS, "").replace(/\s+/g, " ").trim();
  if (!whole || EMAIL.test(whole)) return null;
  const cut = whole.split(/\s[|·•–—]\s/);
  let name = cut[0]!;
  // A plain hyphen is a tagline's only when what follows runs long ("Acme - Lyon" is a name).
  const dash = name.indexOf(" - ");
  if (dash > 0 && name.length - dash > 25) name = name.slice(0, dash);
  name = name.trim();
  if (name !== whole && ROLE.test(name)) return null;
  return name || null;
}
