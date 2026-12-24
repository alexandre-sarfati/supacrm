import { z } from "zod";

/** A name compared as a person reads it: `linkedin_url` is `linkedinUrl`. */
const plain = (s: string) => s.toLowerCase().replace(/[_-]/g, "");

/** True when `a` is `b` but for one letter added, dropped or changed, or two swapped. */
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + (a.length > b.length ? 1 : 0)) === b.slice(i + (b.length > a.length ? 1 : 0));
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/**
 * An object of a tool's arguments: one it does not know is refused by name, with the right one, never dropped in
 * silence (a `notes` for `note` lost what the user said and answered `ok`). `instead`: the words assistants reach for,
 * and the argument each one means.
 */
export function strict<T extends z.core.$ZodLooseShape>(shape: T, instead: Record<string, string> = {}) {
  const names = Object.keys(shape);
  const hint = (key: string) => {
    const meant = Object.hasOwn(instead, key) ? instead[key] : names.find((n) => plain(n) === plain(key) || near(plain(n), plain(key)));
    return meant ? `use \`${meant}\`` : `the arguments here are ${names.map((n) => `\`${n}\``).join(", ")}`;
  };
  return z.strictObject(shape, {
    error: (issue) => (issue.code === "unrecognized_keys" ? `${issue.keys.map((k) => `unknown argument \`${k}\`: ${hint(k)}`).join("; ")}. Nothing was done.` : undefined),
  });
}
