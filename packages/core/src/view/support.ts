/**
 * THE SUPPORT TAB AS A PAGE DRAWS IT (docs/architecture.md, "Support is not sales"): everybody with an open request, who
 * are on no column of the board however long they have waited. On top the cases a member decides and nobody has
 * (`decide`: "Needs your decision"), then verified customers (`list`), then the requests of people one proof short
 * (`unverified`). In each: who waits on us first, the longest wait on top.
 */
import { readBook } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { needsDecision, nextActionOf, supportLane } from "@gtmsync/rules";
import type { Channel, Kind, Severity, SupportCase, Verdict } from "@gtmsync/rules";
import { nameOf, ownerView } from "./board.ts";
import type { OwnerView } from "./board.ts";
import { CHANNEL_WORDS, firstSentence, reasonWords, waitedWords, withoutChannel, withoutIds } from "./words.ts";

/**
 * One person in support. `hoursWaiting` are working hours waited on us (0 when we answered and wait on them),
 * `waited` the same in words ("26 working days", hours under two days); `churnRisk` the reasons under the tag
 * "Churn risk" (waited more than five working days on us, a cancel, a case a member decides, a debt of ours), null when none;
 * `missing` the proofs that lack, empty for a verified customer; `next` is the answer we planned (`due` a day,
 * YYYY-MM-DD; `what` the whole line, `first` its first sentence, what a list shows). `kind` is what the request is
 * (`KINDS`), `decide` true while it is a case a member decides with no decision, `decision` the member's once logged.
 */
export type SupportLineView = { key: string; name: string; company: string | null; asked: string; channel: Channel; channelWords: string; severity: Severity; kind: Kind | null; decide: boolean; decision: { verdict: Verdict; what: string; by: OwnerView | null; at: string } | null; since: string; waitingOn: "us" | "them"; hoursWaiting: number; waited: string; late: boolean; churnRisk: string[] | null; missing: string[]; owner: OwnerView | null; next: { due: string; what: string; first: string } | null };
export type SupportView = { at: string; timezone: string; /** The book holds nobody yet: a first run, not a quiet day. */ nobody: boolean; waitingOnUs: number; waitingOnThem: number; decide: SupportLineView[]; list: SupportLineView[]; unverified: SupportLineView[] };

/** The view as a page reads it: no tool's own id in any text. */
export const supportView = async (...asked: Parameters<typeof supportViewOf>) => withoutIds(await supportViewOf(...asked));
async function supportViewOf(store: Store, cfg: Config, now: Date): Promise<SupportView> {
  const book = await readBook(store, cfg, now);
  const rows = new Map(book.pipeline.rows.map((r) => [r.key, r]));
  const sales = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  const line = ({ key, request: r, hoursWaiting, late, churnRisk, proof }: SupportCase): SupportLineView => {
    // The answer planned; for somebody not verified, whose next action stays a sales line, that one.
    const stood = proof.verified ? null : nextActionOf(sales.get(key) ?? []);
    const plan = r.next ?? (stood ? { due: stood.at, what: stood.note ?? "" } : null);
    return {
      key,
      name: nameOf(rows.get(key) ?? { name: null, email: null }),
      company: rows.get(key)?.company ?? null,
      asked: withoutChannel(r.asked, r.channel),
      channel: r.channel,
      channelWords: CHANNEL_WORDS[r.channel] ?? r.channel,
      severity: r.severity,
      kind: r.kind,
      decide: needsDecision(r),
      decision: r.decision && { verdict: r.decision.verdict, what: r.decision.what, by: ownerView(cfg.owners, r.decision.by), at: r.decision.at.toISOString() },
      since: r.since.toISOString(),
      waitingOn: r.waitingOn,
      hoursWaiting,
      waited: waitedWords(hoursWaiting),
      late,
      churnRisk: churnRisk && [reasonWords(churnRisk, now, cfg.timezone)],
      missing: proof.missing,
      owner: ownerView(cfg.owners, r.by),
      next: plan ? { due: plan.due.toISOString().slice(0, 10), what: withoutChannel(plan.what, r.channel), first: firstSentence(withoutChannel(plan.what, r.channel)) } : null,
    };
  };
  const all = supportLane(book.support.values());
  const decide = all.filter((c) => needsDecision(c.request)).map(line);
  const list = all.filter((c) => c.proof.verified && !needsDecision(c.request)).map(line);
  const waitingOnUs = list.filter((s) => s.waitingOn === "us").length;
  return { at: now.toISOString(), timezone: cfg.timezone, nobody: book.people.facts.length === 0, waitingOnUs, waitingOnThem: list.length - waitingOnUs, decide, list, unverified: all.filter((c) => !c.proof.verified && !needsDecision(c.request)).map(line) };
}
