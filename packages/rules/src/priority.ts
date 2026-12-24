import { openProposalOf, proposalAmount } from "./deal.ts";
import { emailKindOfFacts } from "./fit.ts";
import { daysAgo, repeatsOf } from "./intent.ts";
import { chargeAmount, paysWords } from "./money.ts";
import { counted, metric, signalDef } from "./rulebook.ts";
import type { Rulebook } from "./rulebook.ts";
import { isHeavy, scoreOf } from "./score.ts";
import type { Fit, Intent, Money, PersonFacts, Priority, Ranked, Signal, Stage, Touch } from "./types.ts";

type Call = Pick<Ranked, "priority" | "playId" | "deadline" | "why">;
type Scored = Call & Pick<Ranked, "score">;
type Read = { stage: Stage; fit: Fit; fitWhy: string[]; intent: Intent; lead: Signal | null };

/**
 * The windows, tuned on a real base of 2,813 people on 3 Dec 2026 so that two founders
 * (20 to 30 edited messages a day together) can clear P1 the same day.
 * The first rule (any hot A or B) gave 139 P1; this one gives 43 P1 and 64 P2
 * (docs/rules.md, "Why these windows"). Change one, re-measure.
 */
const A_STRONG_P1_DAYS = 7;
const B_STRONG_P1_DAYS = 3;
const B_STRONG_P2_DAYS = 7;
const A_WEAK_P2_DAYS = 7;
/** A public post or comment is read once a week: a cold buyer who made one stays workable the whole hot window. */
const A_COLD_WEAK_P2_DAYS = 14;
const A_WARM_P2_DAYS = 14;
/**
 * A coming first charge is not a reason to write to them. In the days before it, nothing is due from a founder: a
 * message then reads as a reminder to cancel, and the product already sends the legal notice (the `trial_ending`
 * email). Whoever forgot the trial is a customer on the day of the charge. [owner, 2026-12-03]
 */
const QUIET_BEFORE_CHARGE_DAYS = 5;
const TRIAL_WELCOME_DAYS = 2;
const CARD_FAILED_DAYS = 14;
const USED_DAYS = 30;
/** A cancel is same-day work in the week it was asked and in the last week of access; between the two it waits its turn by score. */
const CANCEL_P1_DAYS = 7;
/** A touch keeps a person off the founder's list this long, unless something new happens. */
const QUIET_DAYS = 7;
const STOP_AFTER_TOUCHES = 2;
const STOP_WINDOW_DAYS = 30;
const DECLINED_DAYS = 90;
/** A proposal is followed up longer than a message: the proposal, two follow-ups, a call, then the message that closes the loop. */
const PROPOSAL_STOP_AFTER_TOUCHES = 5;
const PROPOSAL_PLAY = "proposal_follow_up";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d: Date): string => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;

const usedLately = (book: Rulebook, f: PersonFacts, now: Date): boolean =>
  metric(f.usage, book.usage.core.recent) > 0 || (f.usage.lastActiveAt !== null && daysAgo(f.usage.lastActiveAt, now) <= USED_DAYS);

/** The coming charge as a founder says it: how much, when, for which plan. With no amount read, the date alone. */
function chargeLine(m: Money, dated = true): string {
  const c = m.nextCharge;
  if (c) return `, charge of ${chargeAmount(c)}${dated ? ` on ${day(c.at)}` : ""}${c.plan ? ` (${c.plan})` : ""}`;
  return dated && m.trialEndsAt && !m.trialCancelling ? `, charge on ${day(m.trialEndsAt)}` : "";
}

/** What they did with the product, the half of a line that says who we are talking to. */
function usageLine(book: Rulebook, f: PersonFacts): string {
  const step = book.usage.lines.find((x) => metric(f.usage, x.metric) > 0);
  return step ? counted(step.line, metric(f.usage, step.metric)) : book.usage.nothing;
}

function playOfSignal(book: Rulebook, s: Signal, f: PersonFacts, stage: Stage, now: Date): string {
  const def = signalDef(book, s.kind);
  // "Answered our outreach" only when there was one: somebody who wrote first is a hand-raise.
  const written = () => f.touches.some((t) => t.outcome === "sent" && t.at < s.at) || f.signals.some((x) => signalDef(book, x.kind).role === "reached_out" && x.at < s.at);
  if (stage === "cold" && (def.play === "cold_reply" || (def.spoke && written()))) return "cold_reply";
  if (def.spoke) return "hand_raise";
  if (def.role === "paywall") return stage === "churned" ? "win_back" : (def.play ?? "hand_raise");
  if (def.play) return def.play;
  if (stage === "trial_ended" || stage === "churned") return "win_back";
  const old = book.oldBase;
  return old && stage === old.stage && f.signedUpAt !== null && daysAgo(f.signedUpAt, now) > old.days ? old.play : "setup_rescue";
}

function signalLine(book: Rulebook, f: PersonFacts, s: Signal, stage: Stage, now: Date): string {
  const def = signalDef(book, s.kind);
  const { count, since } = repeatsOf(book, f, s.kind, now);
  const when = count > 1 && since ? `${count} times since ${day(since)}` : `on ${day(s.at)}`;
  const tail =
    def.role === "purchase"
      ? stage === "churned"
        ? ", not paying now"
        : stage === "trial_ended"
          ? ", trial ended unpaid"
          : ", never paid"
      : def.role === "paywall" && stage === "churned"
        ? ", no longer paying"
        : "";
  return `${def.line ?? def.did} ${when}${tail}${s.detail ? ` (${s.detail})` : ""}`;
}

/** The hand-raise rule: who answers what, how fast. */
function handRaise(book: Rulebook, f: PersonFacts, r: Read, lead: Signal, now: Date): Call {
  const def = signalDef(book, lead.kind);
  const age = daysAgo(lead.at, now);
  const strong = def.strength === "strong";
  const heavy = r.fit === "C" && isHeavy(book, f);
  const fit: Fit = heavy ? "B" : r.fit;
  let priority: Priority = "P3";
  if (def.spoke) priority = "P1";
  else if (fit === "A") priority = strong ? (age <= A_STRONG_P1_DAYS ? "P1" : "P2") : age <= (r.stage === "cold" ? A_COLD_WEAK_P2_DAYS : A_WEAK_P2_DAYS) ? "P2" : "P3";
  else if (fit === "B" && strong) priority = age <= B_STRONG_P1_DAYS ? "P1" : age <= B_STRONG_P2_DAYS ? "P2" : "P3";
  const why = signalLine(book, f, lead, r.stage, now) + (heavy ? `; fit C but ${usageLine(book, f)}` : "");
  return { priority, playId: playOfSignal(book, lead, f, r.stage, now), deadline: null, why };
}

/** An answer keeps a cold conversation open this long (the short list's own window, `focusOf`). */
const ANSWER_OPEN_DAYS = 30;

/**
 * When they wrote and nothing of ours came after it: their last message (a signal in their own words, but a booking;
 * a line saying they replied), when no line after it is an answer. Said of somebody past the windows above, who is not
 * put back on the short list by it.
 */
function unansweredSince(book: Rulebook, f: PersonFacts): Date | null {
  const words = [
    f.signals.find((s) => signalDef(book, s.kind).spoke === true && s.kind !== "call_booked")?.at,
    f.wroteAt,
    f.touches.find((t) => t.outcome === "replied")?.at,
  ].filter((d) => d !== undefined);
  if (!words.length) return null;
  const last = new Date(Math.max(...words.map((d) => d.getTime())));
  const answered = (f.helpedAt && f.helpedAt >= last) || f.touches.some((t) => t.outcome !== "planned" && t.outcome !== "replied" && t.outcome !== "skipped" && t.at >= last) || f.signals.some((s) => signalDef(book, s.kind).role === "reached_out" && s.at >= last);
  return answered ? null : last;
}

/** The first rule that matches decides. Money first, then hand-raises, then states, then the backlog. */
function decide(book: Rulebook, f: PersonFacts, r: Read, now: Date): Call {
  const roleOf = (s: Signal) => signalDef(book, s.kind).role;
  const spoke = (s: Signal) => signalDef(book, s.kind).spoke === true;
  const { money, usage } = f;
  const none = (priority: Priority, why: string): Call => ({ priority, playId: null, deadline: null, why });

  if (emailKindOfFacts(f) === "throwaway") return none("parked", "Throwaway inbox: nobody to write to");

  // A proposal out is the deal: it decides before any state of the product, for a signup as for a cold lead.
  const proposal = openProposalOf(f.touches, now);
  if (proposal) {
    const answered = f.touches.find((t) => (t.outcome === "replied" || t.outcome === "talked") && t.at > proposal.at);
    return {
      priority: "P1",
      playId: PROPOSAL_PLAY,
      deadline: null,
      why: `Proposal${proposal.reference ? ` ${proposal.reference}` : ""} of ${proposalAmount(proposal)} sent on ${day(proposal.at)}, ${answered ? `they answered on ${day(answered.at)}` : "no answer yet"}`,
    };
  }

  if (r.stage === "cold") {
    if (r.lead) return handRaise(book, f, r, r.lead, now);
    // Their own words, past the days of a hand-raise: still owed an answer while nothing was done since.
    const said = f.signals.find((s) => spoke(s) && daysAgo(s.at, now) <= ANSWER_OPEN_DAYS);
    if (said && !f.touches.some((t) => t.outcome !== "planned" && t.at > said.at)) return handRaise(book, f, r, said, now);
    // A conversation a founder opened: nothing is due from the rules, the planned next action carries it. Their answer since ends it.
    const reached = f.signals.find((s) => roleOf(s) === "reached_out");
    if (reached && !f.signals.some((s) => spoke(s) && s.at > reached.at)) {
      const def = signalDef(book, reached.kind);
      return none("P3", `${def.line ?? def.did} (${day(reached.at)}${reached.detail ? `: ${reached.detail}` : ""})`);
    }
    // They answered and did not say no since: an open conversation, never "no signal". Nothing is due from the
    // rules (P3), and the short list keeps it as talking for its 30 days (`focusOf`).
    const heard = f.touches.find((t) => t.outcome !== "planned" && t.outcome !== "skipped" && t.outcome !== "no_answer" && t.outcome !== "sent" && t.outcome !== "proposed");
    if (heard && (heard.outcome === "replied" || heard.outcome === "talked" || heard.outcome === "booked") && daysAgo(heard.at, now) <= ANSWER_OPEN_DAYS) {
      return none("P3", `${heard.outcome === "replied" ? "They answered" : heard.outcome === "talked" ? "Talked" : "A call was booked"} on ${day(heard.at)}`);
    }
    if (said) return none("P3", signalLine(book, f, said, r.stage, now));
    const waiting = unansweredSince(book, f);
    if (waiting) return none("parked", `They wrote on ${day(waiting)}${waiting.getUTCFullYear() === now.getUTCFullYear() ? "" : ` ${waiting.getUTCFullYear()}`}, unanswered`);
    return none("parked", r.fit === "C" ? `Cold, fit C (${r.fitWhy[0]}), no signal` : "Cold, no signal yet");
  }

  // Money deadlines: P1 whatever the fit.
  if (money.cardFailedAt) {
    const fresh = daysAgo(money.cardFailedAt, now) <= CARD_FAILED_DAYS;
    return {
      priority: fresh ? "P1" : "P3",
      playId: fresh ? "card_failed" : "win_back",
      deadline: null,
      why: `Card failed on ${day(money.cardFailedAt)}, still unpaid${money.nextCharge ? `, Stripe tries ${chargeAmount(money.nextCharge)} again on ${day(money.nextCharge.at)}` : ""}; ${usageLine(book, f)}`,
    };
  }
  const leaving = f.paying ? money.cancelAt : f.inTrial && money.trialCancelling ? money.trialEndsAt : null;
  if (leaving) {
    const used = usedLately(book, f, now);
    const asked = money.cancelAskedAt;
    const soon = -daysAgo(leaving, now) <= CANCEL_P1_DAYS || (asked !== null && daysAgo(asked, now) <= CANCEL_P1_DAYS);
    // The stay offer taken and a cancel scheduled are both true of the same person: said together, in their order.
    const stay = money.stayOfferTakenAt;
    const head = stay && (!asked || stay <= asked) ? `Took the stay offer on ${day(stay)}, then scheduled a cancel all the same` : "Cancel scheduled";
    const paid = f.paying ? "" : ", never paid";
    return {
      priority: used ? (soon ? "P1" : "P2") : "P3",
      playId: used ? "cancel_save" : null,
      deadline: leaving,
      why: `${head}${asked ? ` on ${day(asked)}` : ""}, access ends ${day(leaving)}${paid}; ${used ? usageLine(book, f) : "not used for 30 days"}`,
    };
  }

  // A trial or a subscription is the answer to a checkout: only their own words still count as a hand-raise.
  const owned = r.lead ? ["charge_failed", "cancel", "cancel_reason"].includes(roleOf(r.lead) ?? "") : false;
  const lead = r.lead && !owned && (spoke(r.lead) || !(f.inTrial || f.paying)) ? r.lead : null;
  if (lead) return handRaise(book, f, r, lead, now);

  if (f.inTrial) {
    const started = f.signals.find((s) => roleOf(s) === "trial_started")?.at ?? null;
    const ends = chargeLine(money);
    const state = money.freePeriod ? "On a free period, never charged" : "In trial";
    if (money.trialEndsAt && !money.trialCancelling && daysAgo(money.trialEndsAt, now) >= -QUIET_BEFORE_CHARGE_DAYS) {
      const what = `${money.freePeriod ? "Free period" : "Trial"} ends ${day(money.trialEndsAt)}${chargeLine(money, false)}`;
      return none("P3", `${what}: no contact in the ${QUIET_BEFORE_CHARGE_DAYS} days before a first charge, look again after it; ${usageLine(book, f)}`);
    }
    if (started && daysAgo(started, now) <= TRIAL_WELCOME_DAYS) {
      return { priority: "P2", playId: "trial_welcome", deadline: money.trialEndsAt, why: `Started a trial on ${day(started)}${ends}` };
    }
    if (metric(usage, book.usage.core.metric) === 0) {
      return { priority: r.fit === "C" ? "P2" : "P1", playId: "trial_midpoint", deadline: money.trialEndsAt, why: `${state}, ${book.usage.core.noneYet}${ends}` };
    }
    return { priority: "P3", playId: null, deadline: money.trialEndsAt, why: `${state}, ${usageLine(book, f)}${ends}` };
  }

  if (f.paying) {
    if (!usedLately(book, f, now)) {
      const last = usage.lastActiveAt ? `last seen ${day(usage.lastActiveAt)}` : book.usage.neverSeen;
      const paid = paysWords(money);
      const pays = paid ? `Pays ${paid}` : "Paying, amount not read from Stripe";
      return { priority: "P2", playId: "silent_payer", deadline: null, why: `${pays}, ${last}` };
    }
    if (metric(usage, book.usage.core.metric) >= book.usage.core.happyAt) {
      return { priority: "P3", playId: "happy_customer", deadline: null, why: `Paying and using it: ${usageLine(book, f)}` };
    }
    return none("P3", `Paying, ${usageLine(book, f)}`);
  }

  // No hand-raise, no money moving: fit decides whether a founder looks at all.
  if (r.fit === "C" && !isHeavy(book, f)) return none("parked", `Fit C (${r.fitWhy[0]}), no hand-raise`);
  const playId =
    r.stage === "trial_ended" || r.stage === "churned" ? "win_back" : book.oldBase && r.stage === book.oldBase.stage ? book.oldBase.play : "setup_rescue";
  if ((r.fit === "A" || isHeavy(book, f)) && usage.lastActiveAt && daysAgo(usage.lastActiveAt, now) <= A_WARM_P2_DAYS) {
    return { priority: "P2", playId, deadline: null, why: `Fit ${r.fit}, active on ${day(usage.lastActiveAt)}: ${usageLine(book, f)}` };
  }
  return { priority: "P3", playId, deadline: null, why: `No hand-raise in 14 days; ${usageLine(book, f)}` };
}

/** A signal is news after a touch when they spoke, or did something they had not done before it. */
function newsSince(book: Rulebook, f: PersonFacts, touch: Touch): boolean {
  const before = new Set(f.signals.filter((s) => s.at <= touch.at).map((s) => s.kind));
  return f.signals.some((s) => s.at > touch.at && signalDef(book, s.kind).strength !== "never" && (signalDef(book, s.kind).spoke || !before.has(s.kind)));
}

/**
 * No double-writing. A founder who wrote, talked, booked or skipped in the
 * last 7 days has the person off his list until something new happens; two
 * messages in 30 days without an answer end the play; a "no" parks the person.
 */
function afterTouches(book: Rulebook, f: PersonFacts, call: Call, now: Date): Call {
  // A planned action is a to-do, not a contact made: only what was done counts.
  const done = f.touches.filter((t) => t.outcome !== "planned");
  const last = done[0];
  if (!last || (call.priority !== "P1" && call.priority !== "P2") || newsSince(book, f, last)) return call;
  const age = daysAgo(last.at, now);
  if (last.outcome === "declined" && age <= DECLINED_DAYS) {
    return { ...call, priority: "parked", playId: null, why: `Said no on ${day(last.at)}. Before that: ${call.why}` };
  }
  const unanswered = done.filter((t) => daysAgo(t.at, now) <= STOP_WINDOW_DAYS && (t.outcome === "sent" || t.outcome === "no_answer" || t.outcome === "proposed"));
  const stopAfter = call.playId === PROPOSAL_PLAY ? PROPOSAL_STOP_AFTER_TOUCHES : STOP_AFTER_TOUCHES;
  if (unanswered.length >= stopAfter && unanswered.length === done.filter((t) => daysAgo(t.at, now) <= STOP_WINDOW_DAYS).length) {
    return { ...call, priority: "P3", playId: null, why: `Written ${unanswered.length} times since ${day(unanswered[unanswered.length - 1]!.at)}, no answer: stop. ${call.why}` };
  }
  const quiet = last.outcome === "sent" || last.outcome === "talked" || last.outcome === "booked" || last.outcome === "proposed" || last.outcome === "skipped" || last.outcome === "let_be";
  if (quiet && age <= QUIET_DAYS) {
    const did =
      last.outcome === "skipped" ? "Skipped" : last.outcome === "let_be" ? "Left as it is" : last.outcome === "sent" ? `Written (${last.channel})` : last.outcome === "talked" ? "Talked" : last.outcome === "proposed" ? "Proposal sent" : "Call booked";
    return { ...call, priority: "P3", why: `${did} on ${day(last.at)}, nothing new since. ${call.why}` };
  }
  return call;
}

/** The call (is an action due, which play, why) and the score that orders it. */
export function priorityOf(book: Rulebook, f: PersonFacts, read: Read, now: Date): Scored {
  const call = afterTouches(book, f, decide(book, f, read, now), now);
  return { ...call, score: scoreOf(book, f, read, call.deadline, now) };
}
