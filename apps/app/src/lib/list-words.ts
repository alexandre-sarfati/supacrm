import { WRITTEN_WORDS } from "@gtmsync/core/view/lists";
import { personaWords } from "@gtmsync/core/book/persona";
import { count } from "@gtmsync/core/view/words";
import type { Facet, Filter, Sort } from "@gtmsync/core/view/lists";
import type { Fresh, Known } from "@gtmsync/core/view/list-report";
import { FACT, FACT_KEYS, missingWords } from "@gtmsync/core/view/facts";
import type { FactKey } from "@gtmsync/core/view/facts";

/** The words the list pages say for the values a row carries. */
const regions = new Intl.DisplayNames(["en"], { type: "region" });
export const countryWords = (code: string) => (/^[a-z]{2}$/i.test(code) ? (regions.of(code.toUpperCase()) ?? code) : code);

export const FILTER_TITLES: Record<Filter, string> = { ...(Object.fromEntries(FACT_KEYS.map((k) => [k, FACT.get(k)!.label])) as Record<FactKey, string>), persona: "Persona", country: "Country", group: "Group", channel: "Channel", audit: "Second reader", email: "Email", source: "Found from", site_fit: "Fit by their site", site_state: "Website read", written: "Email written", theme: "Theme", fresh: "Words dated", has: "Known", reason: "Set aside because" };
const CHANNEL: Record<string, string> = { email: "Email", linkedin: "LinkedIn only" };
const SITE_FIT: Record<string, string> = { fits: "Fits", wrong: "Does not fit", unclear: "Unclear", "": "Not judged" };
const SITE_STATE: Record<string, string> = { read: "Read", thin: "Says little", no_answer: "No answer", "": "Not read" };

export const EMAIL_CHECK: Record<string, string> = { verified: "Verified", published: "On their website", unsure: "Unsure", none: "No email", "": "Not checked" };
export const AUDIT_WORDS: Record<string, string> = { RIGHT: "Right", MOVE: "Moved", DOUBT: "Doubt", WRONG: "Wrong", "": "Not judged" };
export const FRESH_WORDS: Record<Fresh, string> = { "30": "Last 30 days", "90": "31 to 90 days", year: "3 months to a year", older: "Over a year", none: "No date", silent: "Nothing to quote" };
export const KNOWN_WORDS: Record<Known, string> = { email: "Email", words: "Their own words", dated: "A dated reason to write", sells: "What they sell", site: "Website", size: "Company size" };
export const SORT_WORDS: Record<Sort, string> = { heat: "Heat, then fullest", next: "Best next", rank: "Rank", fit: "Best fit", latest: "Latest words" };
export const GROUP_WORDS: Record<string, string> = { A: "Write to them first", B: "Write to them next", C: "Write to them last" };

const THEMES: Record<string, string> = { referrals: "Clients come by referral", craft: "Does the work personally", anti_hype: "Tired of hype", ai_loud: "Enthusiastic about AI", ai_wary: "Wary of AI", hates_pushy: "Hates pushy selling", likes_outreach: "Believes in outreach", likes_posting: "Believes in posting", proof: "Sells with results", left_corporate: "Left a big company", feast_famine: "Uneven months", no_time: "Short of time", mission: "Driven by a cause", growing: "Growing", pricing: "Talks about price", freedom: "Values freedom" };
export const themeWords = (id: string) => THEMES[id] ?? personaWords(id);

export function facetWords(facet: Facet | FactKey, value: string, names: Record<string, string>): string {
  if (facet === "audit") return AUDIT_WORDS[value] ?? value;
  if (facet === "email") return EMAIL_CHECK[value] ?? value;
  if (facet === "source") return value || "Not said";
  if (facet === "site_fit") return SITE_FIT[value] ?? value;
  if (facet === "site_state") return SITE_STATE[value] ?? value;
  if (facet === "written") return WRITTEN_WORDS[value as keyof typeof WRITTEN_WORDS] ?? value;
  if (!value) return facet === "persona" ? "No persona" : "Not said";
  if (facet === "persona") return names[value] ?? personaWords(value);
  if (facet === "country") return countryWords(value);
  if (facet === "channel") return CHANNEL[value] ?? value;
  return facet === "group" ? `Group ${value}` : value;
}

/** The words of any filter's value, as its chip says it. */
export function filterWords(filter: Filter, value: string, names: Record<string, string>): string {
  if (filter === "reason") return value || "No reason given";
  if (filter === "theme") return themeWords(value);
  if (filter === "fresh") return FRESH_WORDS[value as Fresh];
  if (filter === "has") return KNOWN_WORDS[value as Known];
  return facetWords(filter, value, names);
}

/** The size of somebody's company, in words that cannot be read as a count of contacts. */
export const sizeWords = (size: string | number) => (typeof size !== "number" ? size : size === 1 ? "Works alone" : count(size, "employee", "employees"));

/** A row's value for one of its facts, in words. */
export function factValueWords(key: string, value: string | number, names: Record<string, string>): string {
  if (key === "size") return String(sizeWords(value));
  if (key === "complete") return `${value}%`;
  if (key === "quality") return `${value} of 100`;
  if (key === "fit") return `${value} of 10`;
  const text = String(value);
  if (key === "still_missing") return text.split(",").map((t) => missingWords(t.trim())).join(", ");
  if (key === "themes") return text.split(",").map((t) => themeWords(t.trim())).join(", ");
  if (key === "persona" || key === "country" || key === "channel" || key === "email_check" || key === "audit" || key === "site_fit" || key === "site_state") return facetWords(key === "email_check" ? "email" : key, text, names);
  return text;
}
