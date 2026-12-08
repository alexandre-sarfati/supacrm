import { daysAgo } from "./intent.ts";
import { nextActionOf } from "./touches.ts";
import type { Focus, Outcome, Priority, Score, Stage, Touch } from "./types.ts";

/**
 * How many NEW people enter the short list a day. Two founders edit 20 to 30 messages a day together (docs/rules.md);
 * follow-ups and open conversations take the rest of the day, so 15 new is what gets a real answer the same day.
 */
export const FOCUS_NEW_PER_DAY = 15;
/**
 * Of those, the places kept for people who never signed up, when any is due: a product signal
 * always outscores a public comment, so without its own block the cold entrance would never be worked.
 */
export const FOCUS_COLD_PER_DAY = 5;
/** An answer keeps a conversation open this long with nothing planned after it. */
const TALKING_DAYS = 30;

/** What they did that is an answer: a conversation, not a silence. */
export const ANSWERS: ReadonlySet<Outcome> = new Set(["talked", "replied", "booked"]);
const sameDay = (a: Date, b: Date): boolean => Math.floor(a.getTime() / 86_400_000) === Math.floor(b.getTime() / 86_400_000);

type Row = { key: string; stage: Stage; priority: Priority; score: Pick<Score, "total"> };

/**
 * THE SHORT LIST: who a founder works now, by person key. Everybody else is waiting, counted and not listed.
 *   planned  a next action is planned for them (whatever the rules say: a founder decided)
 *   talking  they answered in the last 30 days and did not say no since
 *   new      the rules say an action is due (P1 or P2), nothing was done with them today, and they are in the
 *            day's top by score, 5 of the places kept for people who never signed up. The day's 15 places are
 *            used up by the people first worked today, so finishing the list does not refill it until tomorrow.
 * `touchesOf` answers a person's touches, newest first. `closed` (`closedOf`) are on it only with a next action
 * planned: a founder closed them after their last word, so they are neither talking nor new until they write again.
 */
export function focusOf(rows: readonly Row[], touchesOf: (key: string) => readonly Touch[], now: Date, closed: ReadonlySet<string> = new Set()): Map<string, Focus> {
  const out = new Map<string, Focus>();
  const fresh: Row[] = [];
  let workedToday = 0;
  for (const row of rows) {
    const touches = touchesOf(row.key);
    const done = touches.filter((t) => t.outcome !== "planned");
    const touchedToday = touches.some((t) => sameDay(t.createdAt ?? t.at, now) && (t.outcome !== "planned" || t.createdAt !== undefined));
    // First worked today: nothing done before today in the open-conversation window.
    if (touchedToday && !done.some((t) => !sameDay(t.at, now) && daysAgo(t.at, now) <= TALKING_DAYS)) workedToday += 1;
    if (nextActionOf(touches)) {
      out.set(row.key, "planned");
      continue;
    }
    if (closed.has(row.key)) continue;
    const last = done.find((t) => t.outcome !== "skipped" && t.outcome !== "no_answer" && t.outcome !== "sent" && t.outcome !== "proposed");
    if (last && ANSWERS.has(last.outcome) && daysAgo(last.at, now) <= TALKING_DAYS && row.priority !== "parked") {
      out.set(row.key, "talking");
      continue;
    }
    if ((row.priority === "P1" || row.priority === "P2") && !touchedToday) fresh.push(row);
  }
  // Two equal scores at the cut: by key, so the same people hold the places on every read.
  fresh.sort((a, b) => b.score.total - a.score.total || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const places = Math.max(0, FOCUS_NEW_PER_DAY - workedToday);
  const isCold = (row: Row) => row.stage === "cold";
  const cold = fresh.filter(isCold).slice(0, Math.min(FOCUS_COLD_PER_DAY, places));
  // The places cold people do not take go to signups, and the other way round.
  const signups = fresh.filter((row) => !isCold(row)).slice(0, places - cold.length);
  const rest = fresh.filter(isCold).slice(cold.length, cold.length + places - cold.length - signups.length);
  for (const row of [...cold, ...signups, ...rest]) out.set(row.key, "new");
  return out;
}
