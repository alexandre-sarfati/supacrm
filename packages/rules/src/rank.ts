import { fitOf } from "./fit.ts";
import { intentOf } from "./intent.ts";
import { priorityOf } from "./priority.ts";
import type { Rulebook } from "./rulebook.ts";
import { stageOf } from "./stage.ts";
import type { PersonFacts, Ranked } from "./types.ts";

/** Everything the rules say about one person at `now`, for the product `book` describes. */
export function rank(book: Rulebook, facts: PersonFacts, now: Date): Ranked {
  const stage = stageOf(book, facts);
  const { fit, why: fitWhy } = fitOf(book, facts);
  const { intent, lead } = intentOf(book, facts, now);
  return { key: facts.key, stage, fit, fitWhy, intent, lead, ...priorityOf(book, facts, { stage, fit, fitWhy, intent, lead }, now) };
}
