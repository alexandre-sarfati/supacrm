# How each play is run

Load to know how a play is run. Which person gets which play, and when, is decided by the book's rules: one person's
answer carries it under `play` (`id`, `label`, `ask`, `channel`, `stop`, `briefDepth`), and that answer wins over this
file. The id is what a thing done is logged under. A founder sends every message himself. The numbers measured on one
company, and the changes it proposes to these plays: the instance file, Playbook numbers. Why a play is shaped this
way: `references/expert-evidence.md`.

Rules for every play:

- The first line names something the person told us, published or asked for. What we only know by looking inside their account chooses the play, the question and the help, and is not said (`followup.md`). Never a compliment, never who we are first.
- One ask. Under 80 words for a first message.
- A follow-up brings one of five things: an answer, a smaller step, something useful, a change on our side, or the end (`followup.md`, What a touch must bring). Never "did you see my message", never "any thoughts".
- A trial message never names the coming charge or its date (`record.md`, The next action).
- An offer or a price only if it is in the person's `offers` with `stillOpen: yes`, or is one of the instance's standing answers to a reason they gave (the instance file, Cases): the public way to pay with no subscription, and the discount the owner authorises a founder to open by hand.
- A reason given on leaving is an objection, not a stop: which question, which offer and when the case closes are in `cases.md`. Stop means stop only then: log the outcome as `cases.md` says, plan nothing.
- How many unanswered messages end a play is a number in `rules.json` (`stop`), nowhere else; what else ends it is the person's `play.stop`. A silence closes nobody without the owner (`rules.json`, R12).
- Success is counted on what the person did (replied, connected, paid, stayed), never on what we sent.

---

## 1. Answer a hand-raise

Ids: `hand_raise`, `cold_reply`.

| | |
|---|---|
| Trigger | They wrote or spoke to us: a reply to our email, an "interested" mark, a booked call, the talk-to-us form, a message to a founder |
| Who | Everybody, any fit: P1. Cold or signed up |
| Channel | The channel they used, same thread. Email by default |
| First line | Answers their sentence, in their words, before anything else. Then the one thing they asked for |
| Ask | 15 minutes this week, two slots given |
| Clock | Same working day; within the hour when a founder is free |
| Stop | Once answered. One reminder after 3 days, then stop. |
| Success | A call held, or a written answer to our question. Measured: share touched within 24 hours; calls held of hand-raises |

## 2. Stopped at the door

Id: `checkout_left` (and the paywall plays a catalogue adds).

| | |
|---|---|
| Trigger | A checkout opened and not finished, or a paywall met, in the last 14 days; not in a trial, not a customer |
| Who | Fit A: P1 for 7 days. Fit B: P1 for 3 days. |
| Channel | Email |
| First line | Names the plan they chose, or says as a notice that an action of theirs was refused on our side, without its hour or its count |
| Ask | What stopped you; or: do it together in 10 minutes |
| Success | Trial started or checkout completed within 7 days of the touch |

## 3. Setup rescue

Id: `setup_rescue`.

| | |
|---|---|
| Trigger | Signed up, fit A or active lately, the first setup step not done or failed; not in a trial |
| Who | P2 or P3 |
| Channel | Email |
| First line | Offers the help the step they left on calls for, as something we do for anybody; an error they met is a notice, said as ours |
| Ask | Do it together in 10 minutes; or: which screen did you stop on |
| Success | The step done within 7 days |

## 4. Trial, the first 72 hours

Ids: `trial_welcome`, `trial_midpoint`.

| | |
|---|---|
| Trigger | `trial_welcome`: trial started 2 days ago or less. `trial_midpoint`: in a trial, nothing sent, first charge more than 5 days away. |
| Who | Welcome P2. Mid-point P1 (fit C: P2). |
| Channel | Email |
| First line | Welcome: who writes, and one question about what they want out of the trial. Mid-point: their business as their site tells it, the one step we can do with them, one question about who buys from them |
| Ask | Welcome: reply with the target. Mid-point: do the first real use together, or the setup step together |
| Never | The charge, its date, its amount. A pitch: a question that invites a reply converts, a company-started push does not (Yan Li 2022, theirs) |
| Stop | Welcome: one message. Mid-point: first real use, or the quiet before the charge |
| Success | Setup done by day 7; first real use; paid at the end of the trial, against the held-out group |

## 5. Card failed

Id: `card_failed`.

| | |
|---|---|
| Trigger | A charge failed in the last 14 days |
| Who | P1. |
| Channel | Email; a call when a number is known and the person used the product |
| First line | Says the charge of that day did not go through, with the amount, and that access is kept until a named day |
| Ask | The link to update the card. If they say the amount is the problem: the smaller offer open for them, nothing invented |
| Stop | Paid, or 14 days after the failed charge (then `win_back`) |
| Success | An invoice paid within 21 days of the failure |

## 6. Cancel scheduled while using

Id: `cancel_save`.

| | |
|---|---|
| Trigger | A cancel is scheduled and they used the product in the last 30 days. P1 when asked in the last 7 days or access ends within 7 days; else P2 |
| Who | Customers and trials. |
| Channel | Email; a call for a heavy user (the usage ladder's top steps) |
| First line | The reason they gave, in their word, and the day access ends; then one open question on what the product was worth to them. What their use brought decides whether to write and which question, and stays in the brief |
| Ask | By the reason they gave (`cases.md`, The reasons). Too expensive: "what would make it worth it for you?", with the way to pay with no subscription and the founder's discount. Not used: a 15-minute restart on one target. Missing feature or no results: which one, and what would have been enough. No reason: what made them stop, one question |
| Stop | The date access ends, or they say no |
| Success | An invoice paid after the day the access was to end. Where the product makes its own stay offer, this message is the save, not that offer |

## 7. First month, and silent payers

Id: `silent_payer`.

| | |
|---|---|
| Trigger | Paying, not seen for 30 days. |
| Who | P2. |
| Channel | Email |
| First line | Says the month has started and what we will do so it pays back; one question about their buyers. What was set up and what has not happened since stay in the brief |
| Ask | What did you want the product for; 15 minutes to get the first real use out |
| Stop | One message a month in the first two months, then one a quarter |
| Success | Real use within 14 days; a second invoice paid |

## 8. Win-back

Id: `win_back` (and the old-base plays a catalogue adds).

| | |
|---|---|
| Trigger | Paid once and left, or a trial that ended, or a failed card older than 14 days |
| Who | P3 today. |
| Channel | Email |
| First line | The reason they gave on leaving, in their word; then the one thing that changed since that answers it |
| Ask | What was missing; or: is prospecting still your problem |
| Success | A new subscription within 60 days |

## 9. Cold: somebody in a market we map

Ids: `cold_market_post`, `cold_market_comment`.

| | |
|---|---|
| Trigger | A public post about our subject, or a comment in a market we map, by somebody who passes all five checks of `cold.md` |
| Who | P2 for 14 days (read once a week); the day's places kept for cold: `cold.md` |
| Channel | LinkedIn: a comment or reaction first, then an invitation, then one message |
| First line | Picks up their sentence from the post or comment and adds one fact or one question to it. No product in the first message |
| Ask | How do you find clients today |
| Success | An answer to the question; a call booked. Counted per persona card of the instance file |

## 10. Proposal sent, and the happy customer

Ids: `proposal_follow_up`, `happy_customer`.

| | |
|---|---|
| Trigger | `proposal_follow_up`: a proposal sent in the last 60 days, no refusal since: P1, the hottest thing in the pipe. `happy_customer`: paying and a heavy user: P3 |
| Channel | Email, same thread; after one unanswered follow-up, a call by a founder with a written fallback (`followup.md`, When a person needs a human voice) |
| First line | Proposal: names the proposal by its reference and the point they raised last. Happy customer: names their number |
| Ask | Proposal: what is missing to start, a point of the scope, the price, the calendar, or somebody else's yes. Happy customer: one introduction, or a review |
| Cadence | Proposal: the days are the rulebook's alone, read in the person's answer (`play.stop`, play `proposal_follow_up`); never from this file. Happy customer: one ask a quarter |
| Stop | Proposal: the closing message, or a no. Happy customer: one ask a quarter |
| Success | Proposal: a yes or a no with its reason, in under 21 days; silence is the failure. Happy customer: an introduction made |

---

## What a play is judged on, each Friday

By play: people due, touched, answered, the play's own success line against the held-out group, and drafts sent as is
against edited or refused. A play with 10 touches and no success in a month is rewritten or dropped; a play under half
"sent as is" gets its brief prompt reviewed first.
