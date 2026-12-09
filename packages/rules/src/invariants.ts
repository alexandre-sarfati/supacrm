/**
 * WHAT MUST ALWAYS HOLD IN THE PIPELINE, AND WHO BREAKS IT NOW. Computed, read-only, from the same data as the
 * to-do (the ranked rows, every touch, who has a brief): the board shows the count, the ask tool lists the items, the
 * health route counts them. Nothing here repairs anything: the assistant does, through the log tool.
 *   no_brief           on the short list (`focusOf`) with no brief
 *   no_next_action     on the short list with no dated next action
 *   deal_no_next_step  a proposal out and unanswered (`openDealOf`) with no next step
 *   overdue            a next action more than two days past its due day (the team's days)
 *   not_an_owner      a next action signed by somebody who is no owner of the book
 * And what no human should have to notice about support (`support.ts`; given `support`, else not judged):
 *   misfiled           a verified customer whose next action is filed under sales and reads as an answer owed
 *   inbound_unanswered a verified customer wrote more than a working day ago: no request opened, nothing answered
 *   request_no_owner   an open request whose newest line is signed by nobody who owns the book
 *   both_lanes         a verified customer with an open request AND a sales next action standing (must be 0)
 *   debt_unsettled     a request resolved while a refund or a promise of ours was owed, not said settled
 * Pure.
 */
import { localDay } from "./board.ts";
import { openDealOf, proposalAmount } from "./deal.ts";
import { focusOf } from "./focus.ts";
import { unsettledDebtOf, workingHours, WORKING_DAY_HOURS } from "./support.ts";
import type { SupportRequest } from "./support.ts";
import { sideOf } from "./follow.ts";
import { nameKey } from "./twin.ts";
import { closedOf, nextActionOf } from "./touches.ts";
import type { Priority, Score, Stage, Touch } from "./types.ts";

const INVARIANTS = ["no_brief", "no_next_action", "deal_no_next_step", "overdue", "not_an_owner", "misfiled", "inbound_unanswered", "request_no_owner", "both_lanes", "debt_unsettled", "maybe_same"] as const;
export type Invariant = (typeof INVARIANTS)[number];

export const INVARIANT_WORDS: Record<Invariant, string> = {
  no_brief: "On the short list with no brief",
  no_next_action: "On the short list with no reminder",
  deal_no_next_step: "Proposal open with no next step",
  overdue: "Reminder more than 2 days late",
  not_an_owner: "Reminder signed by nobody we know",
  misfiled: "Customer's answer owed, filed under sales",
  inbound_unanswered: "Customer wrote over a working day ago, no request, no answer",
  request_no_owner: "Support request with no owner",
  both_lanes: "In support and in sales at once",
  debt_unsettled: "Request closed with a refund or promise not settled",
  maybe_same: "Two rows with one name",
};

/** What is broken in a workspace with no ranking of its own (no short list, no brief): what needs a hand whatever the trade. The ask tool and the board both read it. */
export const PLAIN_BROKEN: ReadonlySet<Invariant> = new Set(["overdue", "deal_no_next_step", "request_no_owner", "debt_unsettled", "maybe_same"]);

/**
 * A next line that reads as an answer, a fix, a new booking or money back OWED to them, not as a sale. Words, on
 * purpose: it only names who to look at, the assistant decides (`reason`), and a line about price, a plan or an
 * offer is a sale whatever its verb.
 */
const OWED = /\b(answer|reply to|respond to|get back to|fix(ed|es)?|repair|bug|rebook|book (it |the call |a call )?again|reschedule|refund|reimburse|money back|charged twice|duplicate charge|invoice|apologi[sz]e|as promised|we promised|promised (for|on|him|her|them)|we owe|owed|payout|reconnect|(works?|working) (now|again|today))\b/i;
const SELLS = /\b(costs? too much|too expensive|price|pricing|quote|proposal|offer|upgrade|discount|half price|pay as you go|renew|plan fits|win.?back)\b/i;
// "If no answer, then stop" is a follow-up's stop, not an answer owed.
const readsAsOwed = (line: string | null) => line !== null && OWED.test(line.replace(/\b(if )?no (answer|reply)\b/gi, "")) && !SELLS.test(line);

/** A next action is broken once this many days past its due day. */
const OVERDUE_DAYS = 2;

/** `other`: the second row an item is about (`maybe_same`: the row that would become `key`). */
export type Broken = { invariant: Invariant; key: string; who: string; detail: string; other?: string };

type Row = { key: string; stage: Stage; priority: Priority; score: Pick<Score, "total">; name: string | null; company: string | null; email: string | null };

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Every broken item, in the pipeline's own order, a person's items together. `touchesOf` answers a person's touches,
 * newest first; `owners` holds every owner key of the book (empty: nobody could be read, the signer
 * is then not judged). Somebody closed after their last word (`closedOf`) is owed nothing: no brief, no next action,
 * no answer, no debt, until they write again.
 */
export function brokenInvariants(o: {
  rows: readonly Row[];
  touchesOf: (key: string) => readonly Touch[];
  briefed: ReadonlySet<string>;
  owners: ReadonlySet<string>;
  /** A person's support side: whether they are a verified customer, their open request, every support line. Left out: the support invariants are not judged. */
  support?: (key: string) => { verified: boolean; open: SupportRequest | null; lines: readonly Touch[] } | undefined;
  /** The members the team only follows: their people are owed no brief and no plan of ours, and a follow line is never late. */
  follow?: ReadonlySet<string>;
  /** The rows a person said are somebody else than this one, whatever their name: never asked again. */
  apart?: (key: string) => readonly string[];
  now: Date;
  timeZone: string;
}): Broken[] {
  const whoOf = (r: Row) => [r.name, r.company].filter(Boolean).join(", ") || r.email || "unknown";
  // One full name on two rows, at least one of them somebody we talk with: one human or two is a person's call.
  // Asked on the row that holds more lines (the one that would stay), about each other row once.
  const named = new Map<string, Row[]>();
  for (const r of o.rows) {
    const k = nameKey(r.name);
    if (k) named.get(k)?.push(r) ?? named.set(k, [r]);
  }
  const twins = new Map<string, Row[]>();
  for (const group of named.values()) {
    if (group.length < 2) continue;
    const byLines = [...group].sort((a, b) => o.touchesOf(b.key).length - o.touchesOf(a.key).length);
    for (const [i, a] of byLines.entries())
      for (const b of byLines.slice(i + 1)) {
        if (!o.touchesOf(a.key).length || o.apart?.(a.key).includes(b.key) || o.apart?.(b.key).includes(a.key)) continue;
        twins.get(a.key)?.push(b) ?? twins.set(a.key, [b]);
      }
  }
  const closed = new Set(o.rows.filter((r) => closedOf([...o.touchesOf(r.key), ...(o.support?.(r.key)?.lines ?? [])])).map((r) => r.key));
  const focus = focusOf(o.rows, o.touchesOf, o.now, closed);
  const today = localDay(o.now, o.timeZone);
  return o.rows.flatMap((r) => {
    const touches = o.touchesOf(r.key);
    const next = nextActionOf(touches);
    const ours = !o.follow?.has(sideOf(next, touches.find((t) => t.outcome !== "planned")) ?? "");
    const deal = openDealOf(touches, o.now);
    const late = next ? today - localDay(next.at, o.timeZone) : 0;
    const s = o.support?.(r.key);
    const open = s?.open ?? null;
    // What they said last, when nothing of ours came after it: a request we closed (resolved, or left as it is) came after.
    const last = [...touches, ...(s?.lines ?? [])].filter((t) => t.outcome !== "planned").sort((a, b) => b.at.getTime() - a.at.getTime())[0];
    const unheard = s?.verified && !open && last?.outcome === "replied" ? workingHours(last.at, o.now) : 0;
    // A debt carried again by the open request is being settled there; one left as it is is the owner's, never a message.
    const debt = s && !open?.owed && !closed.has(r.key) ? unsettledDebtOf(s.lines) : null;
    const found: Array<[Invariant, string] | false> = [
      ours && focus.has(r.key) && !o.briefed.has(r.key) && ["no_brief", "write the brief before the first contact"],
      // In support, the next action is the answer planned on their request; none is owed while we wait on them. Somebody
      // not proven a customer keeps their next action in sales: it is the answer.
      ours && focus.has(r.key) && !(open ? open.next || open.waitingOn === "them" || (!s?.verified && next) : next) && ["no_next_action", open ? "plan the answer to their request, with its day" : "plan the next action with its day"],
      ours && deal !== null && !next && ["deal_no_next_step", `${proposalAmount(deal)} sent on ${day(deal.at)}, ${deal.silentDays} ${deal.silentDays === 1 ? "day" : "days"} silent`],
      ours && next !== null && late > OVERDUE_DAYS && ["overdue", `${next.channel} due on ${day(next.at)}, ${late} days late`],
      next !== null && o.owners.size > 0 && !o.owners.has(next.by) && ["not_an_owner", `${next.channel} due on ${day(next.at)}, signed by ${next.by}`],
      s?.verified === true && next !== null && !open && readsAsOwed(next.note) && ["misfiled", `their next action reads as an answer owed: plan it again with reason support, or word it as the sale it is ("${(next.note ?? "").slice(0, 80)}")`],
      unheard > WORKING_DAY_HOURS && ["inbound_unanswered", `they wrote on ${day(last!.at)} (${last!.channel}): open the request with support, or answer and log it`],
      open !== null && o.owners.size > 0 && !o.owners.has(open.by) && ["request_no_owner", `the request of ${day(open.since)} is signed by ${open.by}: plan its answer with an owner`],
      s?.verified === true && open !== null && next !== null && ["both_lanes", `a sales action (${next.channel} due on ${day(next.at)}) stands beside their open request: plan it again with reason support, or drop it`],
      debt !== null && ["debt_unsettled", `the request of ${day(debt.since)} was resolved on ${day(debt.closedAt)} with a refund or a promise owed: pay or keep it, log the request again with owed, then resolved with settled`],
    ];
    // Who, in the words we hold: name and company, else the email address.
    const who = whoOf(r);
    const same = (twins.get(r.key) ?? []).map((b): Broken => ({ invariant: "maybe_same", key: r.key, who, other: b.key, detail: `the same name as ${[whoOf(b), b.email].filter((x, i, all) => x && all.indexOf(x) === i).join(", ")} (${b.key}): one human, merge them (\`merge\` with \`from\`); two people, say so once (\`merge\` with \`apart: true\`)` }));
    return [...found.flatMap((f): Broken[] => (f ? [{ invariant: f[0], key: r.key, who, detail: f[1] }] : [])), ...same];
  });
}
