/**
 * THE LIST OF EVERYONE, CHANGED BY HAND, for the browser whose session this is (the Next page `/people` selects
 * rows; its server action calls `peopleAct`). A member says the same thing about several people at once, and each is
 * written through the one door every write takes (`book/log.ts`), signed by that member (`by: "human"`): a reminder
 * planned, the reminders that stand given to another member, or a dated line of what happened, which is what moves
 * a person on the board (a stage is never stored: it follows from the lines). A person the door refuses is counted
 * and said, the others are written. A read key changes nothing.
 */
import { db } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { nextActionOf } from "@gtmsync/rules";
import { log } from "../book/log.ts";
import type { LogArgs } from "../book/log.ts";
import { loadPeople } from "../book/people.ts";
import { ctxOf } from "./app.ts";
import { touched } from "./redis.ts";
import { sessionOfCookie } from "./session.ts";

/** People one press may change. */
const BULK_MAX = 200;
/** The channels a reminder is planned on (the door's own). */
const REMIND_CHANNELS = ["email", "call", "linkedin", "whatsapp"] as const;
type RemindChannel = (typeof REMIND_CHANNELS)[number];
/** What happened, said by a member for the people selected: the line written, and the stage the board reads from it. */
export const MOVES = {
  contacted: { outcome: "sent", title: "Contacted", says: "You wrote or called" },
  talking: { outcome: "replied", title: "In conversation", says: "They answered" },
  meeting: { outcome: "booked", title: "Meeting", says: "A call is booked" },
  won: { outcome: "accepted", title: "Won", says: "They said yes" },
  lost: { outcome: "declined", title: "Lost", says: "They said no" },
} as const;
export type Move = keyof typeof MOVES;

export type PeopleAction =
  | { do: "remind"; keys: string[]; channel: string; due: string; what: string; owner: string | null }
  | { do: "assign"; keys: string[]; owner: string }
  | { do: "move"; keys: string[]; to: string; channel: string }
  /** One person erased for good, from their panel: the door's own `forget`, the owner's alone. */
  | { do: "forget"; keys: string[] }
  /** One person, or one channel with them, said personal by a member (or taken back): the door's own `personal`. */
  | { do: "personal"; key: string; channel: string; off: boolean }
  /** Two rows with one name, settled by a member: one person (`other` joins `key`), or two for good (`apart`). */
  | { do: "same"; key: string; other: string; apart: boolean };
export type PeopleResult = { ok: true; said: string } | { ok: false; message: string };

const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);

/** One change from the People page, by the member whose session this is. */
export async function peopleAct(cookie: string | null, a: PeopleAction, d: Db = db(), now = new Date()): Promise<PeopleResult> {
  const who = sessionOfCookie(cookie);
  const c = who ? await ctxOf(d, who) : null;
  const me = c?.who.member;
  if (!c || !me) return { ok: false, message: c ? "You\u2019re on a read key. Sign in as yourself to change anything." : "Your session ended. Sign in again." };
  if (a.do === "same") {
    const because = a.apart ? "Two people, said on the board" : "Same person, said on the board";
    const res = (await log(c.store, c.cfg, { person: a.key, merge: { from: a.other, because, ...(a.apart ? { apart: true as const } : {}) }, by: "human" }, me, now)) as { ok?: boolean; message?: string };
    if (res.ok === false) return { ok: false, message: res.message ?? "The book refused it. Reload the page." };
    await touched(c.w.id);
    return { ok: true, said: a.apart ? "Two people: the book will not ask again." : "One person now: the two rows are joined." };
  }
  if (a.do === "personal") {
    const res = (await log(c.store, c.cfg, { person: a.key, personal: { channel: a.channel as "all", ...(a.off ? { off: true as const } : {}) }, by: "human" }, me, now)) as { ok?: boolean; message?: string; linesTakenOut?: number };
    if (res.ok === false) return { ok: false, message: res.message ?? "The book refused it. Reload the page." };
    await touched(c.w.id);
    return { ok: true, said: a.off ? "Business again: read from now on." : `Personal: nothing is read from it again${res.linesTakenOut ? `, ${res.linesTakenOut === 1 ? "1 line" : `${res.linesTakenOut} lines`} left the story` : ""}.` };
  }
  const keys = [...new Set(a.keys.filter((k) => typeof k === "string" && k))];
  if (!keys.length) return { ok: false, message: "Select somebody first." };
  if (keys.length > BULK_MAX) return { ok: false, message: `${BULK_MAX} people at most at once.` };
  if (a.do === "forget") {
    if (keys.length !== 1) return { ok: false, message: "One person at a time." };
    const res = (await log(c.store, c.cfg, { person: keys[0]!, forget: true, by: "human" }, me, now)) as { ok?: boolean; error?: string; stillAt?: { sources: string[] } };
    if (res.ok === false) return { ok: false, message: res.error === "owner_only" ? "Only the workspace\u2019s owner deletes a person." : res.error === "nobody" ? "They are no longer in the book." : "Not deleted. Try again." };
    await touched(c.w.id);
    return { ok: true, said: res.stillAt ? `Deleted. Still in ${res.stillAt.sources.join(", ")}: remove them there too, or they come back.` : "Deleted for good." };
  }
  const owners = c.cfg.owners;
  const ownerName = (key: string) => owners.find((o) => o.key === key)?.name.split(/\s+/)[0] ?? key;
  let args: (key: string) => Promise<LogArgs | null>;
  let done: (count: number) => string;
  let skippedWhy = "";
  if (a.do === "remind") {
    const what = a.what.trim();
    if (!(REMIND_CHANNELS as readonly string[]).includes(a.channel)) return { ok: false, message: "Pick how: email, call, LinkedIn or WhatsApp." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.due) || Number.isNaN(Date.parse(a.due))) return { ok: false, message: "Pick the day it is due." };
    if (!what || what.length > 300) return { ok: false, message: "Say what to do, in one line." };
    if (a.owner && !owners.some((o) => o.key === a.owner)) return { ok: false, message: "That member is not on this team any more. Reload the page." };
    const next = { channel: a.channel as RemindChannel, due: a.due, what, ...(a.owner ? { owner: a.owner } : {}) };
    args = async (person) => ({ person, next, by: "human" });
    done = (count) => `Reminder set for ${people(count)}${a.owner && a.owner !== me ? `, ${ownerName(a.owner)}\u2019s` : ""}.`;
  } else if (a.do === "assign") {
    if (!owners.some((o) => o.key === a.owner)) return { ok: false, message: "That member is not on this team any more. Reload the page." };
    // Whose somebody is, is whose their reminder is: the one that stands is planned again, word for word, as theirs.
    args = async (person) => {
      const stood = nextActionOf((await loadPeople(c.store, now, person)).facts[0]?.touches ?? []);
      if (!stood || !(REMIND_CHANNELS as readonly string[]).includes(stood.channel)) return null;
      return { person, next: { channel: stood.channel as RemindChannel, due: stood.at.toISOString().slice(0, 10), what: stood.note ?? "Follow up", owner: a.owner }, by: "human" };
    };
    done = (count) => `${people(count)} ${count === 1 ? "is" : "are"} now ${ownerName(a.owner)}\u2019s.`;
    skippedWhy = "no reminder to hand over: set one and pick whose it is";
  } else {
    const move = (MOVES as Record<string, (typeof MOVES)[Move]>)[a.to];
    if (!move) return { ok: false, message: "Pick a stage." };
    if (!["email", "call", "linkedin", "whatsapp", "meeting", "chat"].includes(a.channel)) return { ok: false, message: "Pick where it happened." };
    args = async (person) => ({ person, done: { channel: a.channel as "email", outcome: move.outcome }, by: "human" });
    done = (count) => `${people(count)} moved to ${move.title}: one line each, signed by you.`;
  }
  let written = 0;
  let skipped = 0;
  const refused = new Map<string, number>();
  for (const key of keys) {
    const one = await args(key);
    if (!one) { skipped++; continue; }
    let res = (await log(c.store, c.cfg, one, me, now)) as { ok?: boolean; error?: string };
    // A customer's reminder says whether it sells or helps: set from a list, it sells (helping answers a request of theirs).
    if (res.ok === false && res.error === "reason" && one.next) res = (await log(c.store, c.cfg, { ...one, next: { ...one.next, reason: "sales" } }, me, now)) as typeof res;
    if (res.ok === false) refused.set(res.error ?? "refused", (refused.get(res.error ?? "refused") ?? 0) + 1);
    else written++;
  }
  if (written) await touched(c.w.id);
  const WHY: Record<string, string> = { nobody: "no longer in the book", needs_decision: "a case of theirs waits for a member\u2019s decision", money_not_asked: "the line proposes money they did not ask for" };
  const left = [skipped ? `${people(skipped)} left as ${skipped === 1 ? "is" : "they are"} (${skippedWhy})` : "", ...[...refused].map(([why, count]) => `${people(count)} left as ${count === 1 ? "is" : "they are"} (${WHY[why] ?? "refused by the book\u2019s rules"})`)].filter(Boolean).join("; ");
  if (!written) return { ok: false, message: `Nothing changed: ${left}.` };
  return { ok: true, said: `${done(written)}${left ? ` ${left.charAt(0).toUpperCase()}${left.slice(1)}.` : ""}` };
}
