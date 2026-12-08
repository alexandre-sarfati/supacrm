# Backtesting a pre-qualification rule on a small sample

Method layer. Written 2026-12-02 after one run on a small SaaS with a card trial. Statistics are standard (T1); the traps are the ones that bit that run (T4, field).

## Steps (required unless marked)

1. **Cohort.** Sign-ups in a window whose outcome is settled: payment checked at least 21 days after sign-up (a 14-day trial plus the first charge plus retries). Exclude team, test, throwaway and staff-domain accounts with the product's own functions, not a hand list.
2. **Outcome.** Paid = a real charge succeeded (Stripe invoice paid, amount > 0), not "subscription created" (a trial creates one at €0).
3. **Features at a cut-off.** Compute every feature as it stood at sign-up + W (24 h, 72 h, 7 d). Anything recorded after W is invisible. This is the leakage clip.
   - Trap: a feature that only exists for payers (an API key exists only on paying or trial workspaces) predicts perfectly and is an effect, not a cause. Drop it or say so.
   - Trap: the per-person event log may start later than the billing data. Split the analysis into "whole era, table features only" and "event era, all features", and say which window each number comes from.
4. **One feature at a time first.** For each: rate with vs without, a ratio, and a 90% or 95% interval (Wilson for a rate, Katz log for a ratio). With fewer than about 5 payers on one side, report the counts and no ratio.
5. **Rules, not a model.** Combine 2 to 4 features that each held alone into an AND/OR rule a person can say in one sentence. With under about 100 payers a fitted model overfits and cannot be checked.
6. **Score the rule three ways.**
   - Precision: share of flagged who paid, with its interval.
   - Recall: share of payers flagged.
   - Volume: flagged per week. A founder can call 3 to 5 a week on top of everything; a rule that flags 25 a week is a list nobody works.
   - Top-k per week (optional): the k best-ranked each sign-up week, payers among them, ties split evenly. The ceiling is payers per week ÷ k; say it.
7. **Compare to what exists** (the current score, the current call list) on the same cohort and cut-offs. A list that holds everyone has recall 100% and tells nothing.
8. **Stability.** Split the window in two halves and report the rule on each. Say plainly that it is in-sample and re-check on the next 8 weeks.
9. **Write what cannot be measured** (fields empty for almost everyone, signals that only started recently, the effect of a call nobody made).

## Sizing the holdout

Two-sided test of two proportions, 80% power, α 0.05, base rate 25% (normal approximation; recomputed 2026-12-02, the earlier 29 and 76 were half the right size):

| Lift to detect | Equal arms, per arm | One in four held out: held / worked |
|---|---|---|
| 25% → 50% | about 58 | about 39 / 117 (156 episodes) |
| 25% → 40% | about 152 | about 104 / 312 (416 episodes) |

At 3.5 fit trials a week with one in four left alone, the 25% → 50% test takes about 45 weeks. Say this before starting: only a large effect will show, and the saves (cancel, declined card) are visible sooner because their base rate is near zero.

## Intervals worth remembering (Wilson 95%)

6 of 25 → 11% to 43%. 18 of 75 → 16% to 35%. 37 of 150 → 19% to 32%. A month of trials says almost nothing about a rate.
