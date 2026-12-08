import type { Rulebook } from "./rulebook.ts";
import type { Play } from "./types.ts";

/**
 * The types of action every product has: for people with an account, for people who never signed up, and for
 * anybody a proposal was sent to. None is a reminder of a coming charge: the product's own email is the only notice a
 * trial gets. Data only: which play a person gets, and when, is `priority.ts`. A product's rulebook rewords these
 * and adds its own. A founder sends every message himself and logs the outcome under the play's id.
 */
export const CORE_PLAYS: readonly Play[] = [
  { id: "hand_raise", label: "Answer a hand-raise", group: "hand_raise", ask: "Answer what they wrote, then offer 15 minutes this week.", channel: "email", briefDepth: "full", stop: "Once answered. One reminder after 3 days, then stop." },
  { id: "checkout_left", label: "Checkout left", group: "hand_raise", ask: "Ask what stopped them at the payment page; offer to set it up together.", channel: "email", briefDepth: "full", stop: "Two messages without an answer, or the trial starts.", wins: true },
  { id: "setup_rescue", label: "Setup rescue", group: "rescue", ask: "Offer to do the first step with them in 10 minutes; ask where they stopped.", channel: "email", briefDepth: "profile", stop: "First step done, or one message without an answer.", wins: true },
  { id: "trial_welcome", label: "Trial welcome, day 1", group: "money", ask: "Say who you are and ask what they want out of the trial.", channel: "email", briefDepth: "profile", stop: "One message. The mid-point play takes over.", wins: true, keeps: true },
  { id: "trial_midpoint", label: "Trial mid-point, not started", group: "money", ask: "Offer to do the first real use with them. Never name the coming charge or its date.", channel: "email", briefDepth: "full", stop: "First real use, or 5 days before the charge: from then on nobody writes to them until it has passed.", wins: true, keeps: true },
  { id: "card_failed", label: "Card failed", group: "money", ask: "Tell them the charge failed and send the link to update the card.", channel: "email", briefDepth: "profile", stop: "Paid, or 14 days after the failed charge.", wins: true, keeps: true },
  { id: "cancel_save", label: "Cancel scheduled while using", group: "money", ask: "Ask for the real reason; offer the plan or the help that answers it.", channel: "email", briefDepth: "full", stop: "The date access ends, or they say no.", wins: true, keeps: true },
  { id: "silent_payer", label: "Silent payer", group: "money", ask: "Ask what they wanted the product for; offer a 15-minute restart.", channel: "email", briefDepth: "profile", stop: "One message a quarter.", keeps: true },
  { id: "keep_after_support", label: "Churn risk after a support case", group: "money", ask: "Say what went wrong and what was fixed, in their words; say what we still owe and when; ask what would make it right.", channel: "email", briefDepth: "full", stop: "Once they answer, or one message and one call offered without an answer.", keeps: true },
  { id: "win_back", label: "Win-back", group: "rescue", ask: "Say what changed since they left; ask what was missing.", channel: "email", briefDepth: "profile", stop: "One message without an answer.", wins: true },
  { id: "happy_customer", label: "Happy customer", group: "grow", ask: "Ask for one introduction or a review.", channel: "email", briefDepth: "profile", stop: "One ask a quarter.", keeps: true },
  { id: "cold_market_comment", label: "Cold: commented in a market we map", group: "cold", ask: "Pick up their comment and ask how they find clients today.", channel: "linkedin", briefDepth: "profile", stop: "Invitation not accepted in 14 days, or one message without an answer.", wins: true },
  { id: "cold_reply", label: "Cold: answered our outreach", group: "cold", ask: "Answer their reply and propose a call.", channel: "email", briefDepth: "full", stop: "Once answered. One reminder after 3 days, then stop.", wins: true },
  { id: "cold_market_post", label: "Cold: wrote about our subject", group: "cold", ask: "React to their post, then ask how they prospect today.", channel: "linkedin", briefDepth: "profile", stop: "Invitation not accepted in 14 days, or one message without an answer.", wins: true },
  { id: "proposal_follow_up", label: "Proposal sent, waiting for the answer", group: "money", ask: "Ask what is missing to start: a point of the scope, the price, the calendar, or somebody else's yes.", channel: "email", briefDepth: "full", stop: "A written follow-up two working days after the proposal; unanswered, a call by a founder from day 7, with a written fallback; then one last message that closes the loop.", wins: true },
];

export function playById(book: Pick<Rulebook, "plays">, id: string): Play | undefined {
  return book.plays.find((p) => p.id === id);
}
