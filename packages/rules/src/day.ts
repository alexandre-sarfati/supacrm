/**
 * A DAY SAID IN WORDS, read by a fixed rule in the team's time zone: what an assistant passes on when the user says
 * "next Tuesday" and it is not sure of today's date. English only. Null for what the rule does not read (a date
 * written with slashes is two different days on two continents: never guessed). Pure.
 *
 *   2026-12-15                       itself, when the calendar holds it
 *   today, tomorrow, yesterday       and "day after tomorrow", "this afternoon", "end of day"
 *   friday, on friday, by friday     the first one after today ("this friday" said on a Friday is today)
 *   next friday                      the Friday of next week (weeks start on Monday)
 *   in 3 days, in 2 weeks, in a month, in a fortnight, two weeks from now, in 3 working days
 *   next week, next month            seven days on; the same day a month on
 *   end of week, end of next week    the Friday; start of next week: the Monday
 *   end of month, end of next month, end of quarter, end of year; start of next month
 *   15 december, dec 15th, 15 Dec 2027   without a year: the next one to come
 *   the 15th                         the next 15th to come
 *   january, early january, mid january, end of january   its 1st, 15th, last day
 *   A part of the day said after it ("monday morning") is left out: a reminder falls on a day.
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

/** The last day of the month `months` on from a day's own. */
function monthEnd(day: string, months: number) {
  const d = at(day);
  return out(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months + 1, 0)));
}
/** The first day from `day` on that is the weekday asked (0 is Sunday). */
const onOrAfter = (day: string, weekday: number) => plus(day, (weekday - at(day).getUTCDay() + 7) % 7);
/** The Monday of the week after a day's own. */
const nextMonday = (day: string) => plus(day, 7 - ((at(day).getUTCDay() + 6) % 7));
/** `n` working days on: Saturdays and Sundays are not counted. */
function workingDaysOn(day: string, n: number) {
  let d = day;
  for (let left = n; left > 0; ) {
    d = plus(d, 1);
    if (at(d).getUTCDay() % 6 !== 0) left--;
  }
  return d;
}
const count = (word: string) => (/^\d{1,3}$/.test(word) ? Number(word) : word === "couple" ? 2 : COUNTS[word]);

export function dayFromWords(said: string, now: Date, timeZone: string): string | null {
  const today = dayIn(now, timeZone);
  const typed = said.trim().toLowerCase();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typed);
  if (iso) return real(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const s = typed
    .replace(/[.,-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:by|on|before|until) /, "")
    .replace(/^(?:the )?(beginning|start|end) of the /, "$1 of ")
    // A part of the day names no other day.
    .replace(/(?<=\S) (?:morning|afternoon|evening|night|at noon|eod|first thing|end of day)$/, "")
    .replace(/^this coming /, "this ")
    .replace(/\ba couple\b/, "couple");
  if (["today", "tonight", "now", "this", "eod", "end of day", "end of today"].includes(s)) return today;
  if (s === "tomorrow") return plus(today, 1);
  if (s === "yesterday") return plus(today, -1);
  if (s === "day after tomorrow" || s === "the day after tomorrow") return plus(today, 2);
  if (s === "next week" || s === "in a week") return plus(today, 7);
  if (s === "next month") return monthsOn(today, 1);
  if (s === "in a fortnight" || s === "a fortnight from now") return plus(today, 14);
  if (s === "end of week" || s === "end of this week" || s === "eow") return onOrAfter(today, 5);
  if (s === "end of next week") return plus(nextMonday(today), 4);
  if (/^(?:beginning|start) of next week$|^early next week$/.test(s)) return nextMonday(today);
  if (s === "end of month" || s === "end of this month" || s === "eom") return monthEnd(today, 0);
  if (s === "end of next month") return monthEnd(today, 1);
  if (/^(?:beginning|start) of next month$|^early next month$/.test(s)) return `${monthEnd(today, 1).slice(0, 8)}01`;
  if (s === "end of quarter" || s === "end of this quarter" || s === "eoq") return monthEnd(today, 2 - (at(today).getUTCMonth() % 3));
  if (s === "end of year" || s === "end of this year" || s === "eoy") return `${today.slice(0, 4)}-12-31`;
  const span = /^(?:in )?(\d{1,3}|[a-z]+)(?: of)? (working |business )?(day|week|month)s?( from (?:now|today))?$/.exec(s);
  if (span && (s.startsWith("in ") || span[4])) {
    const n = count(span[1]!);
    if (n === undefined) return null;
    if (span[2]) return span[3] === "day" ? workingDaysOn(today, n) : null;
    return span[3] === "month" ? monthsOn(today, n) : plus(today, n * (span[3] === "week" ? 7 : 1));
  }
  const week = /^(?:(this|next) )?([a-z]+)$/.exec(s);
  const weekday = week ? named(WEEKDAYS, week[2]!) : -1;
  if (week && weekday >= 0) {
    // Next week's: from next week's Monday to the weekday (Sunday closes a week).
    if (week[1] === "next") return plus(nextMonday(today), (weekday + 6) % 7);
    const ahead = (weekday - at(today).getUTCDay() + 7) % 7;
    return plus(today, ahead === 0 && week[1] !== "this" ? 7 : ahead);
  }
  const year = Number(today.slice(0, 4));
  /** The first of the days a rule gives, year after year, that is today or later. */
  const toCome = (of: (y: number) => string | null) => [year, year + 1].map(of).find((d) => d !== null && d >= today) ?? null;
  const part = /^(?:(in|early|mid|late|beginning of|start of|end of) )?([a-z]+)(?: (\d{4}))?$/.exec(s);
  const whole = part ? named(MONTHS, part[2]!) : -1;
  if (part && whole >= 0) {
    const of = (y: number) => (part[1] === "end of" || part[1] === "late" ? out(new Date(Date.UTC(y, whole + 1, 0))) : real(y, whole, part[1] === "mid" ? 15 : 1));
    return part[3] ? of(Number(part[3])) : toCome(of);
  }
  const nth = /^(?:the )?(\d{1,2})(?:st|nd|rd|th)$/.exec(s);
  if (nth) {
    // The next month that holds such a day: the 31st said in a month of 30 is the month after's.
    const month = at(today).getUTCMonth();
    return [0, 1, 2].map((m) => real(year + Math.floor((month + m) / 12), (month + m) % 12, Number(nth[1]))).find((d) => d !== null && d >= today) ?? null;
  }
  const date = /^(?:the )?(?:(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]+)|([a-z]+) (\d{1,2})(?:st|nd|rd|th)?)(?: (\d{4}))?$/.exec(s);
  if (date) {
    const month = named(MONTHS, (date[2] ?? date[3])!);
    const d = Number(date[1] ?? date[4]);
    if (month < 0) return null;
    return date[5] ? real(Number(date[5]), month, d) : toCome((y) => real(y, month, d));
  }
  return null;
}
