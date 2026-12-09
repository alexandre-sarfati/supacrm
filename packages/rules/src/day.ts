/**
 * A DAY SAID IN WORDS, read by a fixed rule in the team's time zone: what an assistant passes on when the user says
 * "next Tuesday" and it is not sure of today's date. English only. Null for what the rule does not read (a date
 * written with slashes is two different days on two continents: never guessed). Pure.
 *
 *   2026-12-15                       itself, when the calendar holds it
 *   today, tomorrow, yesterday       and "day after tomorrow"
 *   friday, on friday, this friday   the first one after today ("this friday" said on a Friday is today)
 *   next friday                      the Friday of next week (weeks start on Monday)
 *   in 3 days, in 2 weeks, in a month
 *   next week, next month            seven days on; the same day a month on
 *   15 december, dec 15th, 15 Dec 2027   without a year: the next one to come
 */
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"] as const;
const COUNTS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const DAY_MS = 86_400_000;

/** The calendar day of a moment in a time zone, `YYYY-MM-DD`. */
export const dayIn = (now: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const out = (d: Date) => d.toISOString().slice(0, 10);
const plus = (day: string, days: number) => out(new Date(at(day).getTime() + days * DAY_MS));
/** The same day `months` on, the month's last day when it has no such day (31 January, a month on: 28 February). */
function monthsOn(day: string, months: number) {
  const d = at(day);
  const want = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(want, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return out(d);
}
const SHORT: Record<string, string> = { tues: "tuesday", weds: "wednesday", thur: "thursday", thurs: "thursday", sept: "september" };
/** Where a name stands in its list, said whole or by its first three letters. */
const named = (list: readonly string[], word: string) => list.findIndex((n) => n === (SHORT[word] ?? word) || (word.length === 3 && n.startsWith(word)));
/** A calendar day that exists, as `YYYY-MM-DD`, else null. */
const real = (y: number, m: number, d: number) => {
  const made = new Date(Date.UTC(y, m, d));
  return made.getUTCFullYear() === y && made.getUTCMonth() === m && made.getUTCDate() === d ? out(made) : null;
};

/** The weekday of a calendar day, in English. */
export const weekdayOf = (day: string) => WEEKDAYS[at(day).getUTCDay()]!.replace(/^./, (c) => c.toUpperCase());
/** Whole days from one calendar day to another: negative when `day` is before `from`. */
export const daysBetween = (from: string, day: string) => Math.round((at(day).getTime() - at(from).getTime()) / DAY_MS);

export function dayFromWords(said: string, now: Date, timeZone: string): string | null {
  const today = dayIn(now, timeZone);
  const s = said.trim().toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return real(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  if (s === "today" || s === "tonight" || s === "now") return today;
  if (s === "tomorrow") return plus(today, 1);
  if (s === "yesterday") return plus(today, -1);
  if (s === "day after tomorrow" || s === "the day after tomorrow") return plus(today, 2);
  if (s === "next week" || s === "in a week") return plus(today, 7);
  if (s === "next month") return monthsOn(today, 1);
  const span = /^in (\d{1,3}|[a-z]+) (day|week|month)s?$/.exec(s);
  if (span) {
    const n = /^\d/.test(span[1]!) ? Number(span[1]) : COUNTS[span[1]!];
    if (n === undefined) return null;
    return span[2] === "month" ? monthsOn(today, n) : plus(today, n * (span[2] === "week" ? 7 : 1));
  }
  const week = /^(?:(on|this|next) )?([a-z]+)$/.exec(s);
  const weekday = week ? named(WEEKDAYS, week[2]!) : -1;
  if (week && weekday >= 0) {
    const now0 = at(today).getUTCDay();
    // Next week's: from this week's Monday, seven days on, then to the weekday (Sunday closes a week).
    if (week[1] === "next") return plus(today, 7 - ((now0 + 6) % 7) + ((weekday + 6) % 7));
    const ahead = (weekday - now0 + 7) % 7;
    return plus(today, ahead === 0 && week[1] !== "this" ? 7 : ahead);
  }
  const date = /^(?:on )?(?:the )?(?:(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]+)|([a-z]+) (\d{1,2})(?:st|nd|rd|th)?)(?: (\d{4}))?$/.exec(s);
  if (date) {
    const month = named(MONTHS, (date[2] ?? date[3])!);
    const d = Number(date[1] ?? date[4]);
    if (month < 0) return null;
    if (date[5]) return real(Number(date[5]), month, d);
    const year = Number(today.slice(0, 4));
    const first = real(year, month, d);
    return first && first >= today ? first : real(year + 1, month, d);
  }
  return null;
}
