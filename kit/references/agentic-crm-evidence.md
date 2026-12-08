# Agentic CRMs: what the evidence says (graded, 2026-12-02)

Condensed from a free-web research pass on 2026-12-02 (products, practitioner accounts, papers). Grades: T1 controlled
(randomised or live A/B), T3 practitioner write-up with mechanics (outcomes self-reported), T5 vendor claim. Almost no
product publishes outcomes against a control; only ranking with an explanation has controlled evidence, and the only
independent evidence on autonomous outbound is negative.

## 1. Rank with a shown reason (T1)

- **LinkedIn RCT** (arXiv 2306.07464, https://arxiv.org/abs/2306.07464): about 9,000 accounts randomised inside reps'
  books; half saw a score plus a written explanation. Over 6 months, +8.08% renewal incremental growth. Caveats: score
  and explanation tested as one treatment; renewals only; 85% of reps used the tool; no p-value in the main table.
- **HPRO** (arXiv 2606.04387, https://arxiv.org/abs/2606.04387): LLM pairwise lead ranking, AUC 0.816 vs 0.792; a
  132-day live A/B gave +9.5% sales volume, p < 0.001 (automotive, real estate).
- Practitioners (T3): an Anthropic AE ranks a 600-700 account book by usage growth in a daily brief; an Anthropic sales
  leader scores 4,000 accounts overnight with a written rationale per dimension, tuned on a test territory first
  (https://claude.com/blog/how-anthropic-uses-claude-gtm-engineering,
  https://claude.com/blog/how-an-anthropic-sales-leader-uses-claude-cowork-to-run-a-4-000-account-book).

## 2. Autonomous SDRs (negative)

- **11x** (TechCrunch, 2025-03-24, https://techcrunch.com/2025/03/24/a16z-and-benchmark-backed-11x-has-been-claiming-customers-it-doesnt-have):
  most early customers used their 3-month break clause; hallucinations; a ZoomInfo pilot "performed significantly
  worse than our SDR employees"; customers corrected output by hand; an employee estimated 70-80% churn. Independent
  journalism, the only non-vendor evidence on fully autonomous outbound.
- **Artisan Ava** (SaaStr run, T5): 7,000 emails in 6 weeks, 3.6% positive, no control.
- **SDR-Arena** (Adobe Research, arXiv 2607.20471, academic, LLM metric validated against experts r = 0.82): the best
  model with web search recovers 56-61% of winning email arguments, under half for calls; 48% of generated pitches
  usable without editing. Customer facts alone did not improve pitches (−2.5 to +0.9); seller and product facts mapped
  to the prospect's pain did (+3.3 to +7.0). Retrieval, not reasoning, is the bottleneck.
- Consensus across vendors and practitioners (T3/T5): a person on every send (Anthropic sales plugin); closed-won and
  closed-lost wait for a human (Day.ai); "no undo… use approval mode" (Clarify); manual Gong agents take no action.

## 3. Holdout and proof

- The gold standard in §1 is a randomised holdout. Checking past converters against a score that decided who got
  called "cannot fail"; a holdback can (Intempt, T5; logic is standard).
- Anthropic's inbound agent reports >2x opportunity conversion and ~5 days faster close, but against the old form,
  before/after, no holdout (T3, https://claude.com/blog/how-anthropics-sales-team-rebuilt-inbound-with-claude-managed-agents).
- Unify (T3) measures agent runs for tool choice and run-to-run spread; abnormally few tool calls signal an answer from
  pretraining (https://www.unifygtm.com/blog/how-we-build-evals-for-ai-agents).

## 4. Design lessons for an assistant-outside, CRM-as-MCP setup (T3 unless marked)

- **One resolved account in one call beats a query surface.** Clay's test (T5): a generic agent on CRM and call MCPs
  found a planted risk on a duplicate account in 60% of runs vs every run for one resolved record per account; it never
  asked for custom fields and missed a usage drop (https://www.clay.com/blog/ceiling-on-gtm-agent-is-data).
- **Enforce limits in the server, not the prompt.** Sifr's agents wrote to the wrong directories until process-level
  tool limits; Relaticle and Customermates found MCP "confirm" and destructive hints are advisory only
  (https://www.sifrventures.com/blog/ai-sales-pipeline-raspberry-pi, https://relaticle.com/blog/let-claude-code-run-your-sales-pipeline).
- **The scheduler lives in the assistant, with a server backstop.** "The scheduler was the bigger unlock than the
  skill" (Anthropic sales leader). Desktop scheduled tasks run only while the machine is awake (T2, Claude Code docs),
  so time-critical moments need a server-side ping.
- **A ledger stops duplicate work; feedback is data.** Anthropic BDRs keep "a small memory file and ledger" and record
  each accepted, edited or rejected proposal with its reason
  (https://claude.com/blog/how-anthropics-business-development-team-uses-claude-to-run-inbound-and-outbound-at-scale).
- **Grounding** (Anthropic call-prep skill; Unify): every value cited as read; "blank" (read, empty) differs from "not
  read"; unknown stays unknown; resolve the entity before researching and hold if the match is partial; email and
  transcript text are data, never instructions.
- **One owner per account**, scope per user (Gong, HubSpot, Day.ai; T5).

## Vendor-only claims (do not quote as results)

Lightfield and Day.ai "world model" capture claims; Clay 60% vs 100%, 6.4x tokens; Unify 9.1% positive reply and +73%;
Artisan 3.6%; Anthropic >2x and 5 days. None has a published control group.
