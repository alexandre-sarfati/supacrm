// The ported rule tests run the rules with the example catalogue (instances/example/rulebook.json): their cases are
// real people of that base. The rules themselves name no product; these wrappers only bind the rulebook.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as rules from "../src/index.ts";
import type { Catalogue, PersonFacts, Priority, Score, Touch } from "../src/index.ts";

export * from "../src/index.ts";

export const BOOK = rules.rulebookOf(JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "..", "instances", "example", "rulebook.json"), "utf8")) as Catalogue);
export const PLAYS = BOOK.plays;
export const rank = (facts: PersonFacts, now: Date) => rules.rank(BOOK, facts, now);
export const stageOf = (facts: PersonFacts) => rules.stageOf(BOOK, facts);
export const fitOf = (facts: PersonFacts) => rules.fitOf(BOOK, facts);
export const playById = (id: string) => rules.playById(BOOK, id);
/** The tests' rows carry no stage: somebody keyed `l:` never signed up. */
export const focusOf = (rows: readonly { key: string; priority: Priority; score: Pick<Score, "total"> }[], touchesOf: (key: string) => readonly Touch[], now: Date, closed?: ReadonlySet<string>) =>
  rules.focusOf(rows.map((r) => ({ stage: r.key.startsWith("l:") ? "cold" : "signed_up", ...r })), touchesOf, now, closed);
