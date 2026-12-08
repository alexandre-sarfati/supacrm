/**
 * THE BOARD: what is in the pipe, never everybody. A person is on it when a founder has something
 * going with them: due today (P1 or P2), or an action done, planned or a brief written in the last 30 days. The
 * column is how far the deal went, computed from the touches and the stage, never set by hand (a stage is left on
 * a fact anybody can check, the rule of every expert pipeline); the next action is the planned touch nothing
 * was done after (`nextActionOf`). A column shows its best few (in focus first, then by score) and counts the rest as
 * waiting: two founders work a short list, not a hundred cards. Pure.
 */
import { acceptedProposalOf, openDealOf, openProposalOf, PROPOSAL_OPEN_DAYS } from "./deal.ts";
import type { OpenDeal, SentProposal } from "./deal.ts";
import type { PipelineRow } from "./pipeline.ts";
import { playById } from "./plays.ts";
import type { Rulebook } from "./rulebook.ts";
import { nextActionOf } from "./touches.ts";
import type { Outcome, Touch } from "./types.ts";

export const BOARD_COLUMNS = ["to_contact", "contacted", "talking", "meeting", "trial", "won", "lost"] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

/** The three doors a person comes into the pipe by. */
export const ENTRANCES = ["signup", "customer", "cold"] as const;
export type Entrance = (typeof ENTRANCES)[number];

/** A signup that never paid (a trial too), a customer (paying, a failed card, or gone after paying), or somebody with no account. */
export function entranceOf(row: Pick<PipelineRow, "stage">): Entrance {
  if (row.stage === "cold") return "cold";
  return row.stage === "paying" || row.stage === "card_failed" || row.stage === "churned" ? "customer" : "signup";
}

/** How long a touch or a brief keeps a person on the board, and an end (won, lost) in sight. */
const BOARD_DAYS = 30;

/** `by` is the owner who did it, or whose assistant planned it. */
export type BoardTouch = Pick<Touch, "playId" | "channel" | "outcome" | "note" | "at" | "createdAt"> & { by?: string };

/** What an answer moves the conversation to. A call nobody picked up or a message sent moves nothing back. */
const ANSWERED: Partial<Record<Outcome, BoardColumn>> = { talked: "talking", replied: "talking", booked: "meeting", declined: "lost", accepted: "won" };

/** The calendar day in the team's time zone, as days since the epoch: two instants on the same local day are equal. */
export function localDay(d: Date, timeZone: string): number {
  const [y, m, day] = d.toLocaleDateString("en-CA", { timeZone }).split("-").map(Number);
  return Date.UTC(y!, m! - 1, day) / 86_400_000;
}

/** A next action is overdue from the day after it was due (the team's days). */
export function isOverdue(next: Pick<Touch, "at">, now: Date, timeZone: string): boolean {
  return localDay(next.at, timeZone) < localDay(now, timeZone);
}

/**
 * The column of one person, or null when nothing is going on with them. `touches` are theirs, newest first; a
 * "skipped" or a "let_be" is a founder passing and a "planned" is not done yet: none is a conversation, but a plan puts the
 * person in the pipe. In order:
 *   lost        their newest answer is a no, or we worked to keep them (trial, customer) and they are neither now
 *   won         they pay with no cancel scheduled, after a touch made to get or keep that
 *   trial       a proposal is out (`openProposalOf`: 60 days, no refusal since; their reply or a follow-up moves
 *               nothing back), or they answered us and are in a trial now: trying it with a charge ahead
 *   meeting / talking   their newest answer (a call nobody picked up after a talk stays "talking")
 *   contacted   called or written to, no answer yet
 *   to contact  due today, planned or briefed, nothing done yet
 * A paying row's deadline is its scheduled cancel (`priority.ts`): none means no cancel.
 */
export function columnOf(book: Rulebook, row: Pick<PipelineRow, "stage" | "priority" | "deadline">, touches: readonly BoardTouch[], briefedAt: Date | null, now: Date): BoardColumn | null {
  const since = now.getTime() - BOARD_DAYS * 86_400_000;
  const recent = touches.filter((t) => t.outcome !== "skipped" && t.outcome !== "let_be" && t.outcome !== "planned" && t.at.getTime() >= since);
  const last = recent[0];
  if (openProposalOf(touches, now)) return "trial";
  if (!last) {
    const due = row.priority === "P1" || row.priority === "P2";
    const planned = touches.some((t) => t.outcome === "planned" && t.at.getTime() >= since);
    return due || planned || (briefedAt !== null && briefedAt.getTime() >= since) ? "to_contact" : null;
  }
  const answer = recent.find((t) => ANSWERED[t.outcome]);
  const reached = answer ? ANSWERED[answer.outcome]! : "contacted";
  // Their yes or their no is the end, whichever came last; a word of theirs after a no opens it again, after a yes it stays won.
  if (reached === "lost") return "lost";
  const closed = recent.find((t) => t.outcome === "accepted" || t.outcome === "declined");
  if (closed?.outcome === "accepted") return "won";
  if ((row.stage === "churned" || row.stage === "trial_ended") && playById(book, last.playId)?.keeps === true) return "lost";
  if (row.stage === "paying" && row.deadline === null && playById(book, last.playId)?.wins === true) return "won";
  if (row.stage === "trial" && reached !== "contacted") return "trial";
  return reached;
}

/** How far back "moved this week" looks. */
const MOVED_DAYS = 7;

/** From when the board reads touches and briefs: its 30 days and an open proposal's 60, each as it stood a week ago. */
export const boardSince = (now: Date) => new Date(now.getTime() - (Math.max(BOARD_DAYS, PROPOSAL_OPEN_DAYS) + MOVED_DAYS) * 86_400_000);

/**
 * Moved this week: the column today is not the column of seven days ago, which is the same rule over what had
 * been written by then (a touch's `createdAt`, else its day). Being in "To contact" is never a move: nothing was
 * done, or what was done is older than the board keeps. Only the touches are dated: the stage is today's, so a
 * payment or a departure this week counts when a touch of this week goes with it.
 */
export function movedFrom(book: Rulebook, row: Pick<PipelineRow, "stage" | "priority" | "deadline">, touches: readonly BoardTouch[], now: Date): BoardColumn | null {
  const today = columnOf(book, row, touches, null, now);
  if (!today || today === "to_contact") return null;
  const then = new Date(now.getTime() - MOVED_DAYS * 86_400_000);
  const known = touches.filter((t) => (t.createdAt ?? t.at).getTime() <= then.getTime());
  const before = columnOf(book, row, known, null, then) ?? "to_contact";
  return today === before ? null : before;
}
export const movedThisWeek = (book: Rulebook, row: Pick<PipelineRow, "stage" | "priority" | "deadline">, touches: readonly BoardTouch[], now: Date): boolean => movedFrom(book, row, touches, now) !== null;

export type BoardCard = {
  row: PipelineRow;
  column: BoardColumn;
  entrance: Entrance;
  /** What comes next (`nextActionOf`); null when nothing is planned. */
  next: BoardTouch | null;
  /** The newest thing done. */
  last: BoardTouch | null;
  /** Whose it is: the founder of the next action, else of the last thing done. */
  owner: string | null;
  /** The proposal waiting for its answer, with their days of silence (`openDealOf`): its amount is the card's money. */
  proposal: OpenDeal | null;
  /** In another column than a week ago (`movedThisWeek`). */
  moved: boolean;
  /** The column they were in a week ago, when it is another one (`movedFrom`). */
  movedFrom: BoardColumn | null;
  /** The proposal they said yes to (`acceptedProposalOf`). */
  accepted: SentProposal | null;
};

/** Everybody on the board, one card each, in the pipeline's own order. The screen filters these, then lays them out (`boardOf`). */
export function boardCards(book: Rulebook, rows: readonly PipelineRow[], touches: ReadonlyMap<string, readonly BoardTouch[]>, briefed: ReadonlyMap<string, Date>, now: Date): BoardCard[] {
  return rows.flatMap((row): BoardCard[] => {
    const mine = touches.get(row.key) ?? [];
    const column = columnOf(book, row, mine, briefed.get(row.key) ?? null, now);
    if (!column) return [];
    const next = nextActionOf(mine);
    const last = mine.find((t) => t.outcome !== "skipped" && t.outcome !== "let_be" && t.outcome !== "planned") ?? null;
    const from = movedFrom(book, row, mine, now);
    return [{ row, column, entrance: entranceOf(row), next, last, owner: next?.by ?? last?.by ?? null, proposal: openDealOf(mine, now), moved: from !== null, movedFrom: from, accepted: column === "won" ? acceptedProposalOf(mine) : null }];
  });
}

/** Cards a column shows; the rest is one quiet line under it. The two ends show fewer. */
const COLUMN_SHOWN = 9;
const END_SHOWN = 4;

export const isEnd = (c: BoardColumn) => c === "won" || c === "lost";

export type Board = {
  columns: Record<BoardColumn, { shown: BoardCard[]; rest: BoardCard[]; count: number }>;
  /** Next actions of the people still in play due today, and due before today. */
  dueToday: number;
  overdue: number;
  /** Due and nothing done yet, but not on the short list: out of the "To contact" column, the best score first. */
  queue: BoardCard[];
};

const time = (d: Date | null | undefined, missing: number) => d?.getTime() ?? missing;

/**
 * The board over these cards. An open column: in focus first, then the best score, then the nearest deadline (the
 * pipeline's own order last); an end: the newest first. "To contact" holds the short list only: the others
 * due are the queue.
 */
export function boardOf(cards: readonly BoardCard[], now: Date, timeZone: string): Board {
  const columns = Object.fromEntries(BOARD_COLUMNS.map((c) => [c, { shown: [], rest: [], count: 0 }])) as unknown as Board["columns"];
  const board: Board = { columns, dueToday: 0, overdue: 0, queue: [] };
  const today = localDay(now, timeZone);
  const by = Object.fromEntries(BOARD_COLUMNS.map((c) => [c, [] as BoardCard[]])) as Record<BoardColumn, BoardCard[]>;
  for (const card of cards) {
    if (card.column === "to_contact" && !card.row.inFocus) {
      board.queue.push(card);
      continue;
    }
    by[card.column].push(card);
    if (isEnd(card.column) || !card.next) continue;
    if (localDay(card.next.at, timeZone) === today) board.dueToday += 1;
    if (isOverdue(card.next, now, timeZone)) board.overdue += 1;
  }
  for (const c of BOARD_COLUMNS) {
    const end = isEnd(c);
    const sorted = by[c].sort((a, b) =>
      end
        ? time(b.last?.at, 0) - time(a.last?.at, 0)
        : Number(b.row.inFocus) - Number(a.row.inFocus) ||
          b.row.score.total - a.row.score.total ||
          time(a.row.deadline, Number.MAX_SAFE_INTEGER) - time(b.row.deadline, Number.MAX_SAFE_INTEGER),
    );
    const cut = end ? END_SHOWN : COLUMN_SHOWN;
    columns[c] = { shown: sorted.slice(0, cut), rest: sorted.slice(cut), count: sorted.length };
  }
  board.queue.sort((a, b) => b.row.score.total - a.row.score.total);
  return board;
}
