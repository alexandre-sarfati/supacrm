import { emailKindOf } from "./email-kind.ts";
import type { Rulebook } from "./rulebook.ts";
import type { EmailKind, Fit, PersonFacts } from "./types.ts";

/** What a label run writes when the profile was read and matches no card. Null means not read. */
const NO_PERSONA = "none";

export function emailKindOfFacts(facts: PersonFacts): EmailKind | null {
  const { emailKind, email } = facts.identity;
  return emailKind ?? (email ? emailKindOf(email) : null);
}

/**
 * Who they are, from what we hold at minute one (country, kind of email, the product's own flags) and the persona
 * label once a profile was read. Which countries and flags count is the rulebook's. C beats A: a company address
 * from a country where nobody buys is still that. Tiers order the work; a handful of conversions trains nothing.
 */
export function fitOf(book: Rulebook, facts: PersonFacts): { fit: Fit; why: string[] } {
  const { country, persona } = facts.identity;
  const kind = emailKindOfFacts(facts);
  const c = country?.toLowerCase() ?? null;
  const { fit } = book;

  const against: string[] = [];
  if (kind === "throwaway") against.push("throwaway inbox");
  if (c && fit.low.countries.includes(c)) against.push(`country ${c.toUpperCase()}${fit.low.why ? ` (${fit.low.why})` : ""}`);
  for (const [flag, why] of Object.entries(fit.against)) if (facts.flags.includes(flag)) against.push(why);
  if (persona === NO_PERSONA) against.push("profile read: no buyer persona");
  if (against.length) return { fit: "C", why: against };

  const pro: string[] = [];
  if (persona) pro.push(`persona ${persona}`);
  if (c && fit.home.countries.includes(c)) pro.push(`${fit.home.label} (${c.toUpperCase()})`);
  if (kind === "business" && c && (fit.home.countries.includes(c) || fit.business.countries.includes(c))) pro.push(`company email in ${c.toUpperCase()}`);
  if (pro.length) return { fit: "A", why: pro };

  const why: string[] = [];
  if (!c) why.push("country unknown");
  else why.push(`country ${c.toUpperCase()}`);
  why.push(kind === "business" ? "company email" : kind === "personal" ? "personal mailbox" : "no email");
  if (!persona) why.push("profile not read");
  return { fit: "B", why };
}
