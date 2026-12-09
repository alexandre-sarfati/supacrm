import { MOVES } from "@gtmsync/core/http/people";

/** The stages a member moves somebody to (the book's own `MOVES`), as the client's forms list them. */
export type MoveChoice = { id: string; title: string; says: string };
export const MOVE_CHOICES: MoveChoice[] = Object.entries(MOVES).map(([id, m]) => ({ id, title: m.title, says: m.says }));

/** The stage after a column: what a move from there most often says happened. */
const AFTER: Record<string, string> = { to_contact: "contacted", contacted: "talking", talking: "meeting", meeting: "won", trial: "won" };
export const nextMove = (column: string | null | undefined): string | undefined => (column ? AFTER[column] : undefined);
