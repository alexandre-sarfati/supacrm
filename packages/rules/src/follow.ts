/**
 * A FOLLOWED MEMBER'S SIDE. A member the team only follows (`config.follow`) works outside the book: nothing is
 * prepared, asked or drafted for him, and his people never sit on anybody's to-do. Pure.
 */
import type { Touch } from "./types.ts";

/** Whose a person is: the owner of their next action, else of the last line about them. */
export const sideOf = (next: Pick<Touch, "by"> | null, last: Pick<Touch, "by"> | undefined): string | null => (next ?? last)?.by ?? null;
