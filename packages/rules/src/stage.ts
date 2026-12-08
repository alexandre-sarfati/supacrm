import { metric } from "./rulebook.ts";
import type { Rulebook } from "./rulebook.ts";
import type { PersonFacts, Stage } from "./types.ts";

/** Where a person is: the furthest stage reached, money states first, then the product's own activation steps. */
export function stageOf(book: Rulebook, facts: PersonFacts): Stage {
  if (!facts.accountId) return "cold";
  if (facts.money.cardFailedAt) return "card_failed";
  if (facts.paying) return "paying";
  if (facts.inTrial) return "trial";
  if (facts.everPaid) return "churned";
  if (facts.everTrial) return "trial_ended";
  return book.usage.stages.find((s) => metric(facts.usage, s.metric) > 0)?.stage ?? "signed_up";
}
