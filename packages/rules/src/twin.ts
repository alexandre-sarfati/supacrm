/**
 * ONE HUMAN, TWO ROWS: what a name and a company reduce to when two rows are compared. The same full name at the same
 * company is one human (a source that brings them is attached to the row the book holds); the same full name alone is
 * only a question for a person (`maybe_same`, `invariants.ts`). Nothing is guessed from a first name. Pure.
 */
import { emailKindOf } from "./email-kind.ts";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** A full name as compared: no accent, no case, no sign ("Zoé  LE-GALL" is "zoe le gall"). Null for a single word: a first name names nobody. */
export function nameKey(name: string | null | undefined): string | null {
  const parts = plain(name ?? "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
  return parts.length >= 2 && parts.join("").length >= 5 ? parts.join(" ") : null;
}

/** A company's name or its site as compared: "Sales-Ignition", "salesignition.com" and "https://www.salesignition.com/" are one. */
function orgKey(given: string | null | undefined): string | null {
  let s = plain(given ?? "").trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  // A host: its ending says nothing of who they are.
  if (/^[^\s.]+(\.[^\s.]+)+$/.test(s)) s = s.replace(/(\.(com?|org|net|gov|ac))?\.[a-z]{2,}$/, "");
  s = s.replace(/[^\p{L}\p{N}]+/gu, "");
  return s.length >= 2 ? s : null;
}

/** Every way a row names where they work: the company as written, and the host of a company address (never a personal mailbox). */
export function orgKeysOf(o: { company?: string | null; email?: string | null }): string[] {
  const host = o.email && emailKindOf(o.email) === "business" ? o.email.slice(o.email.lastIndexOf("@") + 1) : null;
  return [...new Set([orgKey(o.company), orgKey(host)].filter((k): k is string => k !== null))];
}

/** Two rows name one company: the same word, or one inside the other when both are long enough to mean it ("Komen", "Susan G. Komen"). */
export const sameOrg = (a: readonly string[], b: readonly string[]) => a.some((x) => b.some((y) => x === y || (x.length >= 5 && y.length >= 5 && (x.includes(y) || y.includes(x)))));

type Twin = { name?: string | null; company?: string | null; email?: string | null; linkedin?: string | null };
/** The same full name at the same company, and nothing that says two people (two different profiles). */
export const sameHuman = (a: Twin, b: Twin) => nameKey(a.name) !== null && nameKey(a.name) === nameKey(b.name) && !(a.linkedin && b.linkedin && a.linkedin !== b.linkedin) && sameOrg(orgKeysOf(a), orgKeysOf(b));
