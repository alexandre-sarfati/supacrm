# GTM pipeline research: who to call, who to email, and when (for a 2-founder team at about €100/month)

Scope: web research only, from primary and expert sources. Evidence grades: **strong** = published method + sample, independent or academic, or large multi-company dataset; **medium** = practitioner data or named-company account with a stated method, or an expert consensus; **vendor claim** = from a seller of the tool, no method published, or cherry-picked. Arithmetic on the illustrative inputs below is marked [INFERENCE].

Illustrative inputs used below (a small SaaS with a card trial; round numbers, not any company's): about 25 card trials a month, 25% of finished trials pay, about €100/month, about 25% monthly churn, 2 founders, nobody contacts anyone yet.

---

## 1. Product-qualified leads (PQL) and sales-assist in PLG

**Definitions.**
- OpenView (Kyle Poyar) defines PQLs as "users who signal their buying intent based on product usage rather than just traditional marketing or sales qualification" ([OpenView, 2022](https://openviewpartners.com/blog/your-guide-to-product-qualified-leads-pqls)).
- OpenView also separates activation from PQL. An activation event should be time-sensitive (it happens within a few days, "ideally less than a month"), high-value (tied to retention or conversion) and can depend on persona ([OpenView, Activation vs PQL](https://openviewpartners.com/blog/activation-product-qualified-leads)). Activation means the user got value. A PQL means the user got value *and* is worth a human's time.
- Pocus splits a PQL into three signals: **customer fit, product usage, buying intent** ([Pocus PQL guide part 3](https://www.pocus.com/blog/pql-guide-part-3-advanced-product-qualified-lead-scoring-concepts)). Pocus also advises: "don't start thinking about PQLs until you have a few 'hand raisers' and can find at least 10 other accounts in the data with similar patterns", and "if you're selling to SMBs with one goal to convert free trials … you will likely only need one PQL" (same source).

**Fit and intent are two axes, not one score.**
- Intempt gives a 2×2 (vendor blog, but the logic is sound): high fit + high intent → call today with a named owner; high fit + low intent → nurture; low fit + high intent → self-serve or disqualify fast; low + low → no treatment. "Collapsed into one number they produce the same score and need opposite handling" ([Intempt](https://intempt.com/blog/lead-scoring)).
- Kyle Poyar's minimal fit check: business email? → enrich the domain → seniority → company size → target industry → geography. "This is usually enough to start with" ([Pocus AMA with Kyle Poyar](https://www.pocus.com/blog/product-led-sales-pls-ama-kyle-poyar-openview-pls-benchmarks)).
- He also warns against over-relying on product signals: "We got so obsessed with product signals … that we overcorrected … the truth is … somewhere in the middle." And: "if you only work the PQLs you only work the lower-hanging fruit that may be able to convert on its own" (same source). This is the key risk of a naive PQL. Calling people who would have paid anyway is wasted time. Only *incremental* conversion counts.

**How teams pick the activation event** ([Lenny Rachitsky, How to determine your activation metric](https://www.lennysnewsletter.com/p/how-to-determine-your-activation)):
1. Brainstorm "aha" candidates.
2. Correlate them with retention.
3. Run experiments, because "a good activation metric is causal for your retention, not just correlative."

Examples:
- **Figma**: activation is collaboration in the same file with another user within 24 hours (same source).
- **Slack**: the oft-cited ~2,000 messages per team. It is folklore relayed by secondary sources and should not be treated as a universal benchmark ([gtmunpacked](https://gtmunpacked.com/blog/how-did-slack-grow)).
- One reader with ~300 customers said they "went with the one that 'felt' the best … we know there could be a lot of errors in the numbers." That is an honest admission of the small-n problem (Lenny, same post).

**Company examples.**
- **Calendly** (first-hand, CRO/CMO Jessica Gilmartin). Before the overhaul, sales closed "$3,000 deals that should have been self-serve" while large companies sat on a "$192 annual single-seat plan". Calendly rebuilt routing into three tiers: support-assist (salaried, answers product questions, closes small deals), velocity (Teams plan), and enterprise. It used Clearbit scoring, 6sense intent, Ada chat and Calendly routing, and grew website leads by 50% while spending less ([Growth Unhinged](https://www.growthunhinged.com/p/how-calendly-overhauled-their-product)). Calendly's CEO separately said that relaxing qualification to feed sales made "customer acquisition cost outpace … incremental revenue" and that enterprise "was really cannibalizing the PLG business" ([SaaStr](https://www.saastr.com/from-plg-to-enterprise-to-smb-the-calendly-playbook-insights-from-ceo-tope-awotona)). [evidence: medium]
- **Atrium** (Pete Kazanjy): sends an email and Slack alert on every signup with name, title, company, account size and how far the user got through activation, plus threshold alerts ("hit X threshold of feature breadth") ([Lenny / Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up)).
- **DigitalOcean** had "18 to 20 PQLs". **Cypress** ran 3 ([Pocus](https://www.pocus.com/blog/pql-guide-part-3-advanced-product-qualified-lead-scoring-concepts)).
- **Snyk** routes a lead down the MQL or PQL path based on "the last activity that pushed the lead over the threshold" (same source).
- **Pocus** (now part of Apollo), **Common Room**, **Unify** and **MadKudu** sell this layer. Their customer stories ("Asana 76% of outbound pipeline", "Mural 33% close rate") are vendor claims ([Pocus blog index](https://www.pocus.com/blog/product-led-sales-pls-ama-kyle-poyar-openview-pls-benchmarks)).
- Intempt reports that Koala, Warmly and Common Room were acquired or shut down between July 2025 and July 2026, i.e. signal tooling is becoming a feature. This is a vendor statement and was not checked ([Intempt](https://intempt.com/blog/lead-scoring)).
- I found no primary published conversion numbers for Notion, Loom, Vercel, Clay, Attio, Correlated or Endgame PQL programmes. The popular "PQLs convert 25–39% vs 1–7% for MQLs" circulates on SEO pages ([prospeo](https://prospeo.io/s/product-qualified-leads)) without a primary dataset. **Do not quote it.**

**Conversion benchmarks that do have a method.**
- Kyle Poyar, ChartMogul and ProductLed, January 2026: 200 products, typical ARPA $50–249/month. Median free-to-paid is 8%. **Trials that require a credit card convert at 30%**, more than 5× trials without a card. 14 days is the most common length (62%). 80% of free-trial products add human touchpoints for enterprise users ([Growth Unhinged report](https://www.growthunhinged.com/p/free-to-paid-conversion-report); [part 2](https://www.growthunhinged.com/p/how-to-improve-free-to-paid-conversion)). [evidence: medium. Survey, self-reported, but the cohort matches a small SaaS's price point]
- A 25% card-trial conversion is therefore close to the median for this model, not a weakness on its own [INFERENCE].

**Rules (section 1)**
1. Keep two separate fields per trial, **fit** (who they are) and **intent/usage** (what they did), and route on the 2×2, never on a sum.
2. Pick the activation event from retention data. At a small SaaS's volume, confirm it qualitatively with the first 20 calls rather than with a regression.
3. Define one PQL only (trial → paid). Add a second (churn risk) only after the first has a measured result.
4. Judge any PQL by *incremental* conversion versus untouched look-alikes, not by the conversion rate of the people it flags.

---

## 2. Lead scoring that is not BS

**Why points-based MQL scoring fails.**
- Forrester: "MQLs are a flawed metric: Fewer than 1% of leads make it from the top of the funnel to" closed deals. Forrester recommends opportunity- and buying-group-based waterfalls instead ([Forrester](https://www.forrester.com/blogs/saying-goodbye-to-mqls-6-mql-myths-squashed-to-shift-your-leads-based-culture/)). [evidence: medium. Analyst firm]
- The usual 50/75/100-point thresholds "are conventions passed between articles, not values derived from anyone's data" ([Intempt](https://intempt.com/blog/lead-scoring)).
- An academic review of lead-scoring research notes that "formal validation using statistical me[thods]" is rare in published scoring studies ([PMC review, 2023](http://pmc.ncbi.nlm.nih.gov/articles/PMC9890437)). [evidence: strong]

**Validation is the whole game.**
- **Backtest trap.** Checking that past converters scored higher "cannot fail, because the old score decided who a rep called." The honest check is a **holdback**: route a random slice against the score's recommendation and compare. Intempt suggests 5–10% at normal volumes ([Intempt](https://intempt.com/blog/lead-scoring)). For a team that has never called anyone the trap barely applies yet: history is clean of treatment, which makes it an unusually good moment to backtest fit and usage against "paid / not paid" [INFERENCE].
- MadKudu (vendor) argues that the "typical model performance metrics (f1-score, R^2, AUC…)" are not the relevant yardstick. What matters is business lift in the top segment ([MadKudu](https://www.madkudu.com/blog/lead-scoring-model)).
- The practical metric is **precision at top-k**: of the k trials flagged this week, how many paid? Compare it with the base rate, as **lift** = top-k conversion ÷ overall conversion.

**Sample size: how few conversions can tell you.** [INFERENCE, standard binomial math, Wilson 95% intervals computed for this report]

| Observed | 95% interval for the true conversion rate |
|---|---|
| 6 paid of 25 trials (one month) | 11.5% to 43.4% |
| 18 of 75 (three months) | 15.8% to 34.8% |
| 37 of 150 (six months) | 18.5% to 32.1% |

To detect that calls lift trial conversion from 25% to 40% (80% power, α = 0.05, two-sided), you need about **152 trials per arm**, about a year at 25 trials a month split 50/50. Detecting 25% → 50% needs about 58 per arm (~5 months). (Corrected 2026-12-02: the first draft said 76 and 29, half the right size; sizes for a one-in-four holdout are in `backtest-method.md`.) Only big effects are measurable. Model-based scoring with dozens of positives will overfit. Use **3–5 hand-written rules** and re-check them quarterly.

**Decay, negative signals, disqualifiers.**
- Intent decays and fit rarely does. "The behavioural half has to recompute against live activity while the fit half can sit still" ([Intempt](https://intempt.com/blog/lead-scoring)).
- MadKudu's maturity model runs from hand-picked "lambs", to points ("if it looks like a duck"), to predictive. Predictive comes only after volume ([MadKudu ducks score](https://www.madkudu.com/blog/ducks-score)).
- Common hard disqualifiers: personal email with no company, competitor, student, a test account, a country you do not serve. Pocus/Kyle Poyar's fit checklist implies the same ([Pocus AMA](https://www.pocus.com/blog/product-led-sales-pls-ama-kyle-poyar-openview-pls-benchmarks)).
- Fyxer found that work-email signups had **10× higher LTV** than personal-email signups ([Growth Unhinged](https://www.growthunhinged.com/p/how-to-improve-free-to-paid-conversion)). [evidence: medium]

**Rules (section 2)**
5. Score into **named routes** (call today / email today / automated / ignore), each with an owner and an SLA, not a 0–100 number.
6. Validate with a **random holdout from day one**: e.g. every 4th qualified trial gets no human touch. Report precision@k and lift monthly, with confidence intervals.
7. Use rules, not a model, until there are about 100+ paid conversions in the training window.
8. Decay intent signals (e.g. no event in 5 days = intent zero). Keep fit static. Hard-exclude staff/test accounts and personal-email-only signups from "call" routes.

---

## 3. Speed to lead

**What the studies actually show** (graded summary: [Obsession, 2026](https://useobsession.com/blog/speed-to-lead-statistics))

- **InsideSales.com + James Oldroyd (MIT), 2007.** 6 companies, 15,000+ web leads, 100,000+ call attempts. The odds of *contacting* a lead by phone were 100× higher at 5 minutes than at 30. The odds of *qualifying* it were 21×. "This study did not address close ratios." Each company defined "qualified" its own way ([study PDF copy](https://www.mortech.com/hs-fs/hub/25649/file-13535879-pdf/docs/mit_study.pdf); [InsideSales](https://www.insidesales.com/research/lead-response-management)). [evidence: medium. Vendor-run, but method stated]
- **HBR, "The Short Life of Online Sales Leads", 2011** (Oldroyd, McElheran, Elkington):
  - Audit of 2,241 US companies: 37% replied within an hour, 23% never replied, and the average first reply took 42 hours.
  - Separate analysis of 1.25M leads at 42 companies: firms that tried to reach a lead within an hour were nearly **7×** as likely to qualify it as firms that waited an hour longer, and over 60× as likely as firms that waited 24h+.
  - ([HBR](https://hbr.org/2011/03/the-short-life-of-online-sales-leads)) [evidence: strong for qualification, nothing on revenue]
- **Velocify.**
  - 2016: "called within 1 minute → 391% more likely to convert", from clients' records with no counts published ([PR Newswire](https://prnewswire.com/news-releases/velocify-research-shows-time-of-day-has-minimal-impact-on-sales-effectiveness-consider-quick-and-strategic-follow-up-instead-300275320.html)). [vendor claim]
  - 2012–13, ~3.5M leads: 93% of converted leads were reached by the 6th call attempt, yet half of leads were never called twice ([Velocify Ultimate Contact Strategy PDF](https://www.vendita.io/research/velocify-ultimate-contact-strategy-2013.pdf)). [evidence: medium]
- **Drift, 2017.** Secret-shop of 433 B2B SaaS companies: 7% replied within 5 minutes and 55% had not replied after 5 business days ([Salesloft-hosted](https://www.salesloft.com/resources/blog/lead-response-survey)). [evidence: medium]
- **RevenueHero 2024** (1,000 SaaS companies, 63.5% never replied) and **Clay 2026** (6,346 forms, two thirds never replied, ~7% got a reply from a salesperson) ([RevenueHero](https://www.revenuehero.io/blog/b2b-lead-response-times); [Clay](https://www.clay.com/blog/claygent-experiment-speed-to-lead)). [evidence: medium]
- **No traceable source**: "78% buy from the first responder" and "35–50% of sales go to the first vendor to respond" ([Obsession](https://useobsession.com/blog/speed-to-lead-statistics)). Do not use them.

**Does it hold for self-serve SaaS?** All of these studies measure *inbound hand-raisers* (forms, demo requests) and *phone contact or qualification*. A trial signup is not a demo request. Most self-serve users did not ask to talk.
- What transfers: a person who *asks* for help (chat, "book a call", reply to the welcome email) decays fast.
- What does not transfer: "call every signup in 5 minutes."

Lemkin's practitioner view: "answer all calls and chats immediately … when a prospect does [want the phone], that often means they want to buy" ([SaaStr](https://www.saastr.com/which-is-your-best-hack-to-increase-trial-conversion-in-saas/)). [evidence: medium, anecdote from a large operator]

**Rules (section 3)**
9. Apply the 5-minute rule only to **hand-raisers** (reply, chat, booked call, "contact us", pricing question). Aim for under 1 business hour, and under 5 minutes when a founder is free.
10. For product-signal leads (no hand raised), use a **same-day** SLA. Plan up to 6 attempts across channels before stopping (Velocify's 93%-by-6th-attempt finding).
11. Time your own replies from the *buyer's* clock: run a test signup monthly.

---

## 4. Signal-based selling and routing

**Trigger types worth having** (Kazanjy, Common Room, Unify):
- Product: signup, activation reached, activation stalled, usage threshold crossed.
- Intent: pricing or upgrade page, hand-raise.
- Lifecycle: trial day N, trial ending, failed payment, cancel intent.
- External: job change of a past champion, funding, hiring.

([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up); [Common Room signal examples](https://www.commonroom.io/blog/30-examples-of-buying-signals); [Unify signals docs](https://docs.unifygtm.com/reference/signals/overview))

Common Room's own method for choosing signals: measure each signal's **volume and conversion rate**, then prioritise ([Common Room Signal School part 1](https://www.commonroom.io/blog/select-the-right-buying-signals/)). Single weak signals (one page view) are low-strength. Stacked signals are high ([Common Room](https://www.commonroom.io/blog/30-examples-of-buying-signals)). [vendor claim, but sensible]

**Alert fatigue.** Common Room (selling the fix) describes the failure plainly: a pricing-page alert that "is one of forty pings today, disconnected from the CRM, the owner, and any suggested next step … reps tune out the whole channel." What works per that piece: one place, scored by relative importance, routed with the next action attached ([Common Room, 2026](https://www.commonroom.io/blog/buying-signals-dying-in-slack-channel)). [vendor claim]

Kazanjy's lower-tech version: start with a Slack/email ping on each new signup, then sort programmatically on fit and behaviour "to quickly differentiate between needles and haystack" ([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up)). [evidence: medium]

**Routing practice.**
- Calendly segments by *how people buy*, not company size: a support-assist tier catches the small ones, and disqualified form-fillers go to chat instead of a dead end ([Growth Unhinged](https://www.growthunhinged.com/p/how-calendly-overhauled-their-product)).
- Calendly also learned that pages differ in intent: "Talk to Sales" goes on pricing/enterprise pages and "Get a Demo" on feature pages (same source).

**Rules (section 4)**
12. **Two channels only.** A real-time Slack/Discord alert *only* for hand-raisers and failed payments. Everything else goes to one **daily queue** ranked by route, delivered each morning.
13. **Cap the queue**: at most 5 calls + 10 emails per founder per day. If the queue overflows, the bar is too low. Raise it rather than skim.
14. Every alert carries owner, reason ("why now"), and the suggested action. An alert without a next step is deleted.
15. Assign by rule, not by whoever sees it first, e.g. one founder takes the home market and high-fit, the other the rest. Log every touch on the account.

---

## 5. The account brief

**What practitioners put in it.**
- Clay's own docs say manual research "usually answers the same five to ten questions per account: what the company sells, recent news, hiring, tech stack, leadership changes and a reason to call now" ([Clay agent docs](https://agent-docs.clay.com/faq/ai-agent-account-research-instead-of-manual-rep-research)).
- Kazanjy's Atrium alert contains user name, email, company, title, account size and how far through activation they got ([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up)).
- Combining both gives the brief: **who** (name, role, LinkedIn), **company** (what they sell, size, country), **why now** (the trigger + timestamp), **what they did in the product** (events, last active, where they stalled), **likely pain** (inferred from the use case), **opening line**, **the ask** (one concrete next step), and **disqualifiers seen**.

**AI-generated briefs: pitfalls.**
- Clay: "the failure mode of AI enrichment is not that it gets a fact wrong now and then. It is that an ungrounded prompt" fills gaps. The column must be instructed "to return nothing" when it has no source ([Clay AI enrichment guide](https://www.clay.com/guides/ai-lead-enrichment)).
- Clay's agent guidance: "too little [context] and it fills the gaps with guesses" ([Clay blog](https://www.clay.com/blog/agent-use-cases-gtm)).
- A consultant summary: "a guessed answer in a Claygent column looks exactly like a found one" ([Jay Mount](https://jaymountconsulting.com/blog/claygent-ai-research)). [vendor/consultant, consistent]
- Stale data: a score computed at signup "stops being true almost immediately" ([Intempt](https://intempt.com/blog/lead-scoring)). For a product, first-party product events are the freshest and most reliable section of any brief [INFERENCE].

**Pre-call planning: what to prepare, and how much.**
- Kazanjy, Founding Sales, "Pre-Call Planning" ([Holloway](https://www.holloway.com/g/founding-sales/sections/pre-call-planning)): prepare pain signifiers and the size of the prize, the facts that let you customise the talk, an icebreaker, the known unknowns to ask about, and a stated goal for the conversation. Deep preparation of a cold call is waste; prepare when a real conversation is likely. [T3, practitioner book]
- Replicate Labs, "How to prepare for a sales call in 15 minutes" ([blog](https://replicatelabs.ai/blog/how-to-prepare-for-a-sales-call)): research only what fills a gap, and write word for word the opening, the hardest question and the close; name the likely objection with a one-line reply. [T5, vendor]
- Field (a small SaaS), 2026-12-03: 15 briefs rewritten for the top of the to-do. The twelve-block brief restated the database and left 4 to 6 blocks "not held"; the owner called it "a joke". What changed the message each time was a fact outside the board's columns: what their outreach brought (meetings booked by a customer cancelling for price), a script left calling at the same minute every night, a LinkedIn connect refused because an older account held the profile, a "trial user" who publishes the benchmark that ranks us. No reply measured yet: none was sent. [field, n=15, judged by the writer, not by outcomes]

**Rules (section 5)**
16. A brief is **one screen**. Product facts come first (from your own DB, timestamped), then enrichment, then AI inference. Every inferred line is labelled as inference and has a source link, or it is dropped.
17. Each brief ends with **one opening line that cites something the person actually did** and **one ask** (15-min setup call / reply with X / book).
18. Show data age ("LinkedIn title as of …"). Hide anything older than 90 days.

---

## 6. Call vs email vs LinkedIn, and whether human touch pays at about €100/month

**The economics.**
- Lemkin: at average human-rep economics, inside sales needs about $3k ACV (more realistically ~$5k). But at EchoSign "we dropped the price point for Inside Sales to $99. And it worked," because unworked leads are otherwise wasted and the best reps closed "30+ deals a month" ([SaaStr](https://www.saastr.com/smb-sales-reps-how-low-can-you-and-your-acv-go/)). [evidence: medium]
- Kazanjy's sales-assist test (worked example): a human touch pays if (lift in conversion probability × customer value) beats the labour cost. Target about 4× fully loaded cost in incremental revenue ([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up)).
- **A small SaaS with a card trial** [INFERENCE, on the illustrative inputs]:
  - At €100/month and 25% monthly churn, expected customer lifetime ≈ 1/0.25 = 4 months, so expected revenue per new payer is ≈ €400.
  - A call that lifts one trial's conversion by 10 points is worth ≈ €40 of expected revenue.
  - A 20-minute call plus prep is roughly 30 founder-minutes. That is marginal on conversion alone.
  - It pays clearly if the call also improves retention (halving churn roughly doubles the value of each payer), or if calls are reserved for high-fit trials, or used for learning, as Kazanjy's "founder does the first few dozen" advice intends.
  - Volume is the founders' advantage: 25 trials × 30 min ≈ 12.5 hours a month. Calling *every* trial is feasible today.
- **Slite**: turned self-serve off for a week and required demos for teams of 10+ (46 demos). Activation and conversion were "much higher", with acknowledged selection bias. Average revenue per account rose but revenue was "not significantly bigger enough … the demo approach only starts to be relevant if your ARPA is way higher" ([Slite](https://slite.com/blog/sales-experiment)). [evidence: medium. Honest negative result at low ARPA]
- **Bonjoro** split test (vendor, its own product): personalised video to trials versus automated email only gave +32.7% trial conversion and −37% churn. Demo calls were offered only to MQLs, with a recorded-walkthrough fallback for people who don't want calls ([Bonjoro](https://www.bonjoro.com/blog/post/32.7-increase-in-trial-to-paid-customer-conversion-rate)). [vendor claim]
- Lemkin: "Not everyone wants to get on the phone … when a prospect does, that often means they want to buy" ([SaaStr](https://www.saastr.com/which-is-your-best-hack-to-increase-trial-conversion-in-saas/)).
- Elena Verna: PLG alone suffices for "low complexity, straightforward, end-user=buyer, low AOV products". Sales adds value above ~$10K AOV or for complex or new categories ([Elena Verna](https://www.elenaverna.com/p/why-when-and-how-to-add-sales-to)). [evidence: medium, expert]
- Kazanjy: "founders should be their own first salesperson … users … want to talk to you" ([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up)).

**Channel choice** [INFERENCE from the above; no rigorous channel-comparison study found for <€100 ACV]:
- **Call** hand-raisers and high-fit stalled trials. These are the only segments where any evidence shows calls changing outcomes.
- **Email** (personal, plain text, from a founder) everyone else, with a calendar link and a "reply with your question" fallback.
- **LinkedIn message**: for a LinkedIn-prospecting product, the buyer lives there. Use it as the second touch when email gets no reply.

**Rules (section 6)**
19. For the next 3 months, offer a **15-minute founder setup call to every trial** by email/LinkedIn, and phone only hand-raisers and high-fit stalled trials. Randomly hold out about 1 in 4 qualified trials as a no-touch control.
20. Kill or keep calls on the numbers: keep them if (conversion lift × €400 + churn effect) beats about €50 of founder time per call [INFERENCE threshold]. Re-assess at about 75 trials.
21. Prefer one-to-many where possible: weekly office hours and recorded walkthroughs for low-fit trials (Bonjoro fallback pattern).

---

## 7. Trial-conversion and churn-save plays

- **Trial check-ins**: the evidence is Slite (positive on activation, negative on ROI at low ARPA), Bonjoro (vendor A/B, positive) and Lemkin (anecdote). The direction is consistent; the size is unproven. [evidence: medium/vendor]
- **Failed payments (dunning)**:
  - Churnkey (vendor, 6M failed payments): involuntary churn ≈ 1% monthly versus ≈ 7% voluntary. Insufficient funds = 42.3% of declines. Dunning email/SMS alone recovered 42% on average. Visa allows 15 retries in 30 days ([Churnkey State of Retention 2025](https://churnkey.co/reports/state-of-retention-2025)).
  - Baremetrics' index shows a 29.4% recovery rate across 203,756 failed payments ([Baremetrics](https://baremetrics.com/benchmarks/payment-recovery)).
  - Stripe says Smart Retries plus card updater recover 55% on average (as cited by [Slicker](https://www.slickerhq.com/resources/blog/2025-failed-payment-recovery-benchmarks-saas-median-47-percent)). [vendor claims, large samples]
- **Cancel flows**:
  - Churnkey (3M cancellation sessions): accepted offers split discount 53.9%, pause 19.2%, plan change 6.7%. Top reasons for cancelling are budget (33%) and infrequent usage (30.6%) ([Churnkey](https://churnkey.co/reports/state-of-retention-2025)). [vendor claim]
  - Independent audits put median save rates around 10.8% ([retainup](https://retainup.co/cancel-flow-save-rate-benchmark)) to "15–35%" ([churntide](https://churntide.com/blog/save-rate-benchmarks)). [vendor/consultant]
- **Win-back**: ChartMogul, 3,974 companies, 4.78M returned customers:
  - 45% of win-backs happen within 30 days of churn and 66% within 90. The median return is 38 days.
  - Only 25% come back on a cheaper plan.
  - The median win-back rate is **7% for companies under $500k ARR**.
  - ([ChartMogul Winbacks Report](https://chartmogul.com/reports/saas-winbacks-report/)) [evidence: strong. Large billing dataset]

**Rules (section 7)**
22. Failed payment = **same-day founder email + Stripe Smart Retries**, then a personal LinkedIn/phone nudge on day 3 for any account above median usage.
23. Cancel intent = an in-app choice of pause / downgrade / "15 min with the founder" before cancel. Offer the call only to accounts that used the product (budget/usage reasons dominate; save the call for the fixable ones).
24. Win-back sequence at day 7, 30 and 75 after churn, personal and specific to what they used. Nothing after 90 days except product-launch news.

---

## 8. Stages, metrics and a weekly cadence for 2 people

**Stages** (derived from the sources above; Forrester argues for opportunity/account stages over lead stages ([Forrester](https://www.forrester.com/blogs/3-objections-to-moving-from-mqls-to-opportunities-and-how-to-solve-them/))):

1. **Signup**: account created, fit fields enriched.
2. **Trial started**: card on file.
3. **Activated**: hit the chosen activation event within N days.
4. **Qualified, route assigned**: call / email / auto / disqualified.
5. **Touched**: first human contact logged, with channel and timestamp.
6. **Conversation**: two-way reply or call held.
7. **Paid**.
8. **At risk**: usage drop, failed payment, cancel intent.
9. **Saved / Churned / Won back**.

**Weekly metrics** (Kazanjy: record everything so you "can be honest with yourself" ([Lenny/Kazanjy](https://www.lennysnewsletter.com/p/sales-bottom-up))):
- Trials started.
- Activation rate.
- Share of qualified trials touched within SLA.
- Conversations held.
- Trial→paid for touched versus holdout, with the interval.
- Failed-payment recovery €.
- Cancel-flow saves.
- Win-backs.
- Hours spent.

**Cadence** [INFERENCE]:
- **Daily**: 30-minute queue at 9:00.
- **Weekly**: 30-minute review of the numbers above and five lost trials read in full.
- **Monthly**: re-check the rules (precision@k, lift) and adjust a single threshold at a time.

**Rules (section 8)**
25. One shared log (CRM or a table): each touch = account, owner, channel, time, outcome. If it isn't logged, it didn't happen. That log is the outcome data the score is validated on.

---

## Rules for a small SaaS with a card trial (consolidated, 22 rules)

1. Route every trial on **two separate axes, fit and intent/usage**, into named routes (call today / email today / automated / ignore). Never a single summed score. [evidence: medium]
2. Start with **3–5 hand-written rules**, not a model. With about 6 paid per month, a model cannot be validated: one month's 6/25 has a 95% interval of 11–43%. [evidence: strong (statistics)]
3. **Backtest now on clean history.** When nobody was ever called, past conversion is untreated. Measure precision@top-k and lift of each candidate rule against "paid within 30 days". [evidence: medium]
4. From day one, keep a **random no-touch holdout** (about 1 in 4 qualified trials) and report touched-vs-holdout conversion with intervals. Re-decide at about 75 trials per arm. [evidence: medium]
5. Pick the **activation event from retention correlation**, then confirm it in the first 20 founder calls. [evidence: medium]
6. **Hard-exclude** staff/test accounts, personal-email-only signups, competitors and unserved countries from call routes. [evidence: medium]
7. **Decay intent**: no product event in 5 days resets intent. Fit is static. [evidence: vendor claim]
8. **5-minute rule only for hand-raisers** (reply, chat, booked call, pricing question): target under 1 business hour, ideally minutes. The original studies measured contact/qualification of inbound forms, not trial signups and not revenue. [evidence: strong for contact/qualification; not proven for self-serve revenue]
9. **Product-signal leads get a same-day SLA and up to 6 attempts** across email → LinkedIn → phone before stopping. [evidence: medium]
10. **Real-time alerts only for hand-raisers and failed payments.** Everything else goes into one ranked morning queue. [evidence: vendor claim]
11. **Cap the queue at 5 calls + 10 emails per founder per day.** If it overflows, raise the bar instead of skimming. [evidence: vendor claim]
12. Every alert names an **owner, a why-now, and one next action**, assigned by rule (e.g. by language/fit), not by who saw it first. [evidence: medium]
13. **One-screen brief**: first-party product facts with timestamps first, enrichment second, AI inference last and labelled. Drop any unsourced line. [evidence: vendor claim]
14. Each brief ends with an **opening line citing something they did** and **one ask**. [evidence: medium]
15. **Offer every trial a 15-minute founder setup call** by email/LinkedIn. Phone only hand-raisers and high-fit stalled trials. At about 25 trials/month that is ≈12 hours of founder time. [evidence: medium]
16. **Judge calls on unit economics**: expected value per payer ≈ €400 at the illustrative churn [INFERENCE]. Keep calling only if measured lift (conversion + retention) clears the time cost. Slite found demos did not pay at low ARPA. [evidence: medium]
17. Give call-averse users a **recorded personal walkthrough or weekly office hours** instead. [evidence: vendor claim]
18. **Failed payment**: Stripe retries + same-day founder email, then a personal nudge on day 3 for active accounts. Dunning typically recovers about 30–55% of failed payments. [evidence: vendor claim]
19. **Cancel flow**: pause / downgrade / founder call before cancel. The call goes only to accounts that actually used the product. [evidence: vendor claim]
20. **Win-back within 90 days** (day 7/30/75). 66% of win-backs happen by day 90, most at the same price, and small companies win back about 7%. [evidence: strong]
21. **Log every touch** (account, owner, channel, time, outcome) in one shared table. That log is the outcome data the score is validated on. [evidence: medium]
22. **Weekly 30-minute review**: touched-vs-holdout conversion, SLA hit rate, recoveries, saves, win-backs, hours spent. Change one rule at a time. [evidence: medium]

### Caveats on evidence
- No published, method-backed PQL conversion numbers were found for Notion, Loom, Vercel, Clay, Attio, Correlated or Endgame. The "PQLs convert 25–39%" figure has no traceable primary source.
- The 5-minute and 391% figures come from vendor-run datasets and measure contact or qualification, not paid conversion. The 78% and 35–50% "first responder" figures have no source.
- Retention and dunning benchmarks come mostly from vendors with large datasets (Churnkey, Baremetrics, Stripe). ChartMogul's win-back report is the strongest dataset here.
