import { focusOf } from "./focus.ts";
import { rank } from "./rank.ts";
import { hasSalesPlay } from "./support.ts";
import type { ChurnRisk } from "./support.ts";
import type { Rulebook } from "./rulebook.ts";
import type { Charge, Focus, PersonFacts, Ranked } from "./types.ts";

/** One person as every screen and every answer reads them: what the rules say, and who they are. */
export type PipelineRow = Ranked & {
  name: string | null;
  email: string | null;
  company: string | null;
  role: string | null;
  persona: string | null;
  language: string | null;
  country: string | null;
  linkedinUrl: string | null;
  mrrEur: number;
  /** The coming charge: how much, when, for which plan. Null when none is coming or its amount is not known. */
  charge: Charge | null;
  lastTouchAt: Date | null;
  hasBrief: boolean;
  /** On the short list a founder works now (`focusOf`): everybody else is waiting, counted and not listed. */
  inFocus: boolean;
  /** Why they are on it; null when waiting. */
  focus: Focus | null;
  /** A customer who may leave after a support case (`support.ts`): the reasons, on the card as "Churn risk". Null for everybody else. */
  churnRisk: string[] | null;
};

export type Pipeline = { at: Date; rows: PipelineRow[] };

/**
 * The rules over the people. Pure. The short list first, then everybody else; inside each, the highest score first.
 * `apart` are the people with a support request open: ranked like anybody, never on the short list. `closed`
 * (`closedOf`) are on it only with a next action planned (`focusOf`).
 */
export function pipelineOf(book: Rulebook, people: readonly PersonFacts[], briefed: ReadonlySet<string>, now: Date, apart: ReadonlySet<string> = new Set(), churn: ReadonlyMap<string, ChurnRisk> = new Map(), closed: ReadonlySet<string> = new Set()): Pipeline {
  const touchesOf = new Map(people.map((p) => [p.key, p.touches]));
  // A churn risk is ranked like anybody (same score), is due (P2 at least), and gets the keeping play unless the rules
  // already gave a rescue or a money play.
  const ranked = (p: PersonFacts): Ranked => {
    const r = rank(book, p, now);
    const risk = churn.get(p.key);
    if (!risk) return r;
    return { ...r, playId: hasSalesPlay(book, r.playId) ? r.playId : risk.playId, priority: r.priority === "P1" ? "P1" : "P2", why: `Churn risk: ${risk.reasons.join("; ")}${hasSalesPlay(book, r.playId) ? `. ${r.why}` : ""}` };
  };
  const rows = people.map(
    (p): PipelineRow => ({
      ...ranked(p),
      churnRisk: churn.get(p.key)?.reasons ?? null,
      name: p.identity.name,
      email: p.identity.email,
      company: p.identity.company,
      role: p.identity.role,
      persona: p.identity.persona,
      language: p.identity.language,
      country: p.identity.country,
      linkedinUrl: p.identity.linkedinUrl,
      mrrEur: p.money.mrrEur,
      charge: p.money.nextCharge,
      // The last thing done: a planned action is not a touch yet.
      lastTouchAt: p.touches.find((t) => t.outcome !== "planned")?.at ?? null,
      hasBrief: briefed.has(p.key),
      inFocus: false,
      focus: null,
    }),
  );
  const focus = focusOf(rows.filter((r) => !apart.has(r.key)), (key) => touchesOf.get(key) ?? [], now, closed);
  for (const row of rows) {
    row.focus = focus.get(row.key) ?? null;
    row.inFocus = row.focus !== null;
  }
  const time = (d: Date | null, missing: number) => d?.getTime() ?? missing;
  rows.sort(
    (a, b) =>
      Number(b.inFocus) - Number(a.inFocus) ||
      b.score.total - a.score.total ||
      time(a.deadline, Infinity) - time(b.deadline, Infinity) ||
      time(b.lead?.at ?? null, 0) - time(a.lead?.at ?? null, 0) ||
      // Two people equal on all four: by key, so every read gives one order. The board, the queue and the short list sort
      // these rows with stable sorts and no rule of their own for a tie, so this is their tie-break too.
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
  return { at: now, rows };
}
