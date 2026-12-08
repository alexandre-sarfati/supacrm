# Cases: a reason is an objection, a request is not closed by an answer

Load before closing anybody (`done` with `declined`, `skipped` or `let_be` and no `next`), before planning anything for a paying customer, before answering a cancel, a remark on price, a refund ask or any request from a customer, and each time a reason for leaving is on the table. `followup.md` says which facts may become words; this file says whether the case is over, and what the next step is when it is not. What this company can truthfully offer, in figures, and who owns what: the instance file, Cases.

Some requests are not answered at all until a person decided: money (refund, credit, free month, compensation, payout, dispute, contested invoice, a price they say we promised), the law and their data, security, harm to their account they put on us, a complaint or the press, a contract, partner terms, an exception to policy, and anything resting on a founder's own word. Those are cases that wait on a decision: `human-decisions.md`. The rest of this file applies once the decision is in the book.

It is a way of reasoning, in the order the questions are asked. The tables are what the corpus showed, not a list to match against: a reason nobody has seen yet is solved by asking the same questions.

## What went wrong, in one paragraph

On 3 Dec 2026 the assistant closed a trial user whose cancel form said "It costs too much for me" with the line "he found it too expensive; nothing owed", and dozens of other people with "nothing is owed to them". The owner's verdict: "You closed him for price instead of evaluating the next step: send an email explaining there is a pay as you go offer starting from <smallest amount> and we can offer <a discount> on the first 3 months. What do you mean by 'too expensive', what can we do to help you decide to keep working with us? You are not classifying the cases correctly. Same for support cases." [owner, 2026-12-03]

The mistake is one confusion: **"do we owe them something?" was asked in place of "did they ever hear what we can do about their reason?"** Nothing owed closes a debt. It does not close a case.

## The idea

A reason for leaving is the most useful sentence a person gives us, and it is a question put to us: "too expensive" asks whether there is a cheaper way, "no time" asks whether it can take less of it, "it did not work" asks whether it works now. Until we answered that question with something real and they heard it, they have not said no to us. They have said no to the one version of us they met.

So a case is closed only when one of three things is true:

1. **They said no after we addressed their actual reason.** We answered the real thing with what we truthfully have, and they declined that. Their words and the day are the proof.
2. **The reason is one we cannot address.** A country we do not sell to. They left the job, or the business stopped. A competitor chosen after a real comparison, and they said so (they named it and what it does that we do not). Abuse or fraud.
3. **They asked not to be contacted.**

**A no with a reason is an objection that gets two answers** (7 Dec 2026: a voice heard « c'est trop cher », said it would pass it on and hung up): first one open question about the reason, then the proof that fits it, then the smaller step the owner allows (an offer he approved, else time with him and no amount). Only a no after both, a no without a reason, or "do not call me" ends the call. A call brief holds one such ladder per objection of the person's card (`call.cjs`).

Every other stated reason is an **objection with a next step**, and no reason at all is a question nobody asked yet. Silence is neither a yes nor a no: after the reason was addressed and the touches ran out, the case is parked as "no answer", which says nothing about them and reopens on any signal.

## A request is what they asked; what we notice is an observation

On the same evening the assistant read in billing that a customer had been charged twice, and in a thread that a founder had once agreed on a second year in place of a refund. The customer had written one thing: "I do want to cancel before there is a renewal." The assistant recorded a billing request "duplicate charge, promise not kept" and planned a mail offering him the money back. The owner's verdict: he asked only to cancel; the rest was our deduction. [owner, 2026-12-03]

Two kinds of fact look alike in the book and are not:

- **A request** is only what the customer asked, in their words, with the message that proves it (the day, the channel, a few of the words). It is the only thing that opens a support case, and the answer covers what was asked and stops there.
- **An observation** is what we notice: an account never used, a note of ours about them, a promise that lives only in an internal line. It never becomes a customer request, never a message, never an offer.

An observation goes to the owner, on one list kept apart from the book (the instance file names it): one line, with the evidence. It stays silent toward the customer unless the owner says otherwise for that person. This is `followup.md` applied to what we read inside: what we know by looking decides what we do inside, and is not said.

Money we might owe is not an observation at all: we do not look for it and do not record it [owner, 2026-12-03]. A double charge, a refund, a credit, a free month, a prorata, a gesture, an amount billing shows: nobody searches billing or history for them, and none goes into the book, a brief, a note or the owner's list. The money paid is ours. Only the customer's own explicit ask opens it, and then it is their request, in their words, with the message that proves it.

Three consequences.

- **Money back, a credit or a gesture is never proposed** unless the customer asked for it or the owner authorised it for that person. The standing answers to a price objection (the instance file, Cases) are the only offers the assistant may write on its own, and only to somebody who named the price or is being won back.
- **A promise counts only when we wrote or said it to the customer.** Quote the day and the channel. "Promised" in an audit, a summary or a note is a lead to that sentence, not the sentence: read it before building on it, and write what it says, no more ("I will try and keep you posted" is not "promised").
- **Before any support line or brief is saved**, one check: which message of theirs asks for this, or which sentence of ours to them promises it? None: it is not a request. If it is about money, drop it; otherwise it is an observation for the owner's list.

## Money claims: theirs to raise, the owner's to decide

"If they don't ask for money or a refund, don't ask either. If they ask, it's not an automatic response: it's a case, and a human decides before any action." [owner, 2026-12-03]

A **money claim** is a person asking us for money or a lower bill as their due: a refund, a credit, a free month, a discount or a gesture asked as compensation, a partner or affiliate payout, a chargeback or a bank dispute, an invoice they contest, a pro-rata, or a price they say we promised. The words are theirs, in a message we can quote.

- **Never raised by us.** No next action, brief, note or list line proposes, announces or investigates money nobody asked for. The book refuses a `next` that proposes money (`money_not_asked`) unless an open money claim of theirs carries a member's decision.
- **When they ask, it is a case, not an answer.** Open a support request with `kind: "money"`, their words in `asked`, `proof` the message (day, channel). It heads the Support tab under "Needs your decision", and every `next` for that person is refused (`needs_decision`) until a member's `decision` is logged: `verdict` approved or declined, `what` exactly (the amount and the day, or the no), `decidedBy` the member, with `by: "human"`.
- **Until then nothing about the money is sent.** A neutral acknowledgement ("We have your message and come back to you on it") only if the owner allows it for that case: never an amount, never a yes or a no of our own.
- **A human already settled it** (a founder answered them on the money, or ordered the answer): log that as the decision, in his words and with its day, rather than open a fresh wait.

Two things that look alike and are not money claims:

- **The standing answer to a price objection** (pay as you go, half price on the first months: the instance file, Cases) is a sales offer to somebody who named the price. It stays allowed.
- **A cancel** is `kind: "cancel"`: the cancel and one confirmation, nothing else (question 2 below). A cancel that also asks "is anything refunded?" carries a money claim too: the cancel is confirmed, the refund question waits on the decision.

The other cases a member decides (legal, security, our fault on their account, a complaint, the press, a contract, partner terms, an exception) follow the same gate under their own `kind`: `human-decisions.md`.

## A paying customer: doing nothing is the default

On 3 Dec 2026 the book held, for a paying customer (on a monthly plan, last message about a month earlier, a question of three months before never answered), the planned next "give the answer promised three months ago, and say first that it is three months late". The owner's verdict: "A paying customer where we did not act: don't remind him that he pays; we prefer to do nothing. There is not automatically an action, especially from past stuff: leave the past more than about two weeks old as it is." [owner, 2026-12-03]

The reasoning, so that a case nobody listed is judged the same way:

- **A quiet payer is a happy-enough payer.** He pays, he uses it or does not, he has not written. Whatever we failed to do in September has not made him leave by December. A message about it is not service: it reopens a fault he has moved past, reminds him of what he pays, and invites him to weigh whether it is worth it. The apology tour costs more than the silence.
- **An action on a paying customer needs a fresh reason from them.** They wrote recently (roughly the last two weeks, newest message FROM THE PERSON, read in WhatsApp or the mail, never the day a request was logged); or something is due now that they are waiting for, on its date (a call they booked). Our own reading of old history (an unanswered question of months ago, a promise found in a thread, a check-in we proposed and never held, a gesture somebody once mentioned) is not a reason: it is the past, left as it is.
- **How the money comes sets the urgency** (owner, same day). When their use IS our revenue (pay as you go, credits, or a monthly plan barely used), helping them use it is what makes them spend: a how-to they asked is worth answering even a few weeks late, because the answer is the sale (a pay-as-you-go customer: his question is kept). When they pay ahead (yearly, or monthly far from any decision) and are quiet, nothing is gained by writing now: let be, and at most one light, useful touch inside the 30 to 45 days before the renewal, only when there is something worth saying to them, never a reminder of the charge (a yearly customer whose next charge is months away: let be). The billing mode and the next charge's day are the first fact of a paying person's reasoning in the brief and in the report; they are never words in the message.
- **What we owe in money is paid when they ask.** An affiliate's payout, a refund, a credit: it is not for us to write and "give" money. No proactive payout message, no planned next for it, no brief that announces it, no line on any list. When they ask for their count or their payment, it is answered and paid then (an affiliate's quarterly count: nothing planned; the quarter ending is not their ask). We do not look for what might be owed and do not record it: only their explicit ask opens it.
- **No "we are late" message, ever, to a quiet payer.** Saying first that we are late is the right opening when they are waiting and talking to us (Support, a promise not kept); to somebody who stopped asking, it is the reminder we do not send.

How it is written: an open request or a next action resting on old history is closed with `done`, outcome `let_be`, no `next`, and a note that says what was left and their last message ("Left as it is: Sales Navigator question of 1 Sep; last message from him 5 Nov, quiet since"). The book shows it as "Left as it is": closed, not resolved, never counted late, never a debt, never a churn-risk card. It is not a judgement and nothing is sent. The day they write again, the request reopens on that message (the book opens a closed request only on a message of theirs written after the close), and the old point may be answered then, inside the answer to what they ask now.

The sweep never creates an action from old history (`sweep.md`): a paying customer gets a `next` only from a message of theirs inside the window, a date they gave, or a renewal window with something useful to bring.

## The questions, in order

### 1. What did they say, in their words, and where?

The cancel form, the thread, the call. A reason ticked in a form is the first word, not the whole reason: in the first instance's billing, more than half of the cancelled subscriptions gave no reason at all, and about a quarter of the threads read whole never said why. [field, one company, billing and threads read 3 Dec 2026] A reason we guessed from their use is a hypothesis for the brief, never the reason on the record.

### 2. Is it help with what they bought, or a decision about buying?

- They ask for help with what they bought (it fails, how do I, connect my account, where is my invoice, I was charged twice, a thing you promised): **support**. They get a complete answer and nothing rides on it (below, Support).
- They ask to buy more, buy less, or leave (a cheaper plan, a pause, a cancel, "is it worth it"): **sales, with a keeping play** (below, The reasons).
- A cancel request gets the cancel and one confirmation, nothing else: done the same day, in writing, with the day access ends. No question, no offer and nothing we noticed rides on it. The reason they gave is weighed afterwards as its own case: when it is an objection we can answer (a price, a setup that never worked), it becomes a separate, later sales message under the reasons below; when they only asked to stop, the confirmation is the end.
- A refund ask is a money claim: a case the owner decides before anything is said about the money (above, Money claims). Only once the decision is in the book may a sales question follow.

### 3. Which reason is it really?

The table below gives, for each family, what it usually hides. Two reasons often arrive together ("too expensive" from somebody who never got a first result); answer the one underneath and name the one they said.

### 4. Did they already hear our answer to that reason?

Addressed means: a founder, or the product on his behalf, answered that very reason with something real, and they read it. An automatic offer that did not answer their reason does not count (half price offered to somebody whose setup never worked). A founder's question left without follow-up does not count. If the answer is "no, never": the case is open.

### 5. What can we truthfully offer?

Only what exists today, read in the instance file, Cases (the ways to pay less, the setup done together, the gesture the owner authorises and for whom). Never a pause, a plan or a feature that the product does not have. When what would answer their reason does not exist, the true answer is that it does not, with the nearest thing that does.

### 6. What is the one next step, when, and whose?

One message, one question, in their language, dated, with an owner, inside the day's capacity (`record.md`). Several people reopened at once are ranked: paid most, left most recently, left for a reason we have since repaired; the old and the small wait their turn.

### 7. When does it finally close?

When one of the three is true, or when it is parked: the reason was addressed, the last touch said it was the last, and nothing came back.

## The reasons

The families below come from the same company's threads and cancel forms, read on 3 Dec 2026.

| They say | It usually means | The one question | What we can truthfully offer | Next step, and when | It closes when |
|---|---|---|---|---|---|
| **Too expensive** | Rarely the price alone: no first result yet to weigh it against; a cost on top they did not expect; a full plan for an occasional need; cash short this month | "What would make it worth it for you?" | The way to pay with no subscription; the founder's discount on the first months; the first result done together | The same working day while access runs; after the end, one win-back mail inside five weeks | Never on price alone. They answered the question and declined both ways to pay less: no. Message and one last touch unanswered: parked |
| **Not using it enough**: no time, unused, a one-off need | The habit never formed, most often because no first result came; sometimes a real seasonal need | "What did you want it to do for you when you signed up?" | Paying only when they use it; a 15-minute restart on one target; more trial days when the product offers them | Before access ends; or on the day they named for coming back | They say the need itself is gone (cannot address); else parked after the stop |
| **Did not get it working**, setup friction, never started | Our onboarding failed them. In the first instance, first payments often followed a live call; trials without one end here | "Which step did you stop on?", or a choice: "by mail, or 15 minutes together?" | The setup done with them; what changed in the setup since they tried | Within two working days of the signal; for somebody long gone, a win-back built on what changed | The setup was done together, or offered twice: parked. A refund asked for a period they could not use is support |
| **Missing feature** | One job they hired us for is not done | "Which one, and what would have been enough?" | The truth: it exists now, it is planned for a named day, or it is not planned; the nearest workaround | An answer within two working days; a planned feature becomes a dated promise | We said "not planned" and it was the need (cannot address); or it shipped, they were told, and said no |
| **Bad timing**, budget cycle, "later" (in the threads under no time and price) | Yes, later; or a polite no. Only a date tells them apart | "When should I come back, and what should be true by then?" | Paying only when they use it, meanwhile; the date kept | The date they give is the next action; the touch on that day opens with their request | The dated return and one touch got no answer: parked. "Later" with no date and no reply: parked after one touch |
| **Went to a competitor**, or built their own | Often our bug or our complexity sent them there | "What does it do for you that we did not?" | Nothing until they answer. If the answer is a thing we have fixed: say so, and the discount to try again | One message; when they named the tool and the reason themselves, read it first | At once only when they compared, said so, and the gap is one we do not sell. Else after their answer |
| **A bug, or a promise we broke** (among the most frequent in the threads) | We are the reason | None first. The admission: what failed, what is fixed and what is not, what we wrote we would do. Then: "Is that enough to try again?" | Proof of the fix; what a founder wrote to them he would give, and nothing beyond it | Within two working days; every written promise gets a day | Never while a written promise is open. Kept, told, and they said no: closed |
| **Billing confusion**, a duplicate or unexpected charge that they raised | We charged something they did not expect, or could not show them what they pay | None: it is support. What was charged, when, why | The invoice; the plan put on the right account; a refund only when they asked for one and the founder granted it | The answer within one working day | They have the answer to what they asked. Then the reason for leaving, if any, is asked |
| **No reason given** (the most common case in the forms) | Nobody asked | "What made you stop?" ("what", not "why": `followup.md`) | Nothing before they answer | One message inside seven days of the cancel; for an old one, a win-back that brings what changed | Two touches unanswered: parked, as "no answer", never as "declined" |
| **Silent after a trial** | No first result inside the trial; or a look with no project behind it | "What were you hoping to see during the trial?" | The first real use done together; the way to go on with no subscription | Inside seven days of the trial's end; never in the quiet before a first charge (`record.md`) | The play's stop: parked |

### Price, specifically

Never closed, and never answered by a discount alone. The message carries three things, short, in their language, with one question mark:

- **(a) the open question**: "what would make it worth it for you?";
- **(b) the way to pay with no subscription**, with its smallest amount;
- **(c) the founder's discount on the first months**, as something he can open for them.

They named the price, so the price is the subject: here, and only here, the two cheaper ways are said beside the question, in a first mail too. Keeping them back until a reply would be answering "too expensive" with "tell me more". [owner, 2026-12-03] The figures, the currency, and who may be offered the discount: the instance file, Cases. Before writing, read what their use brought (`brief.md`): a person leaving for price with meetings booked gets the same three things and a different question underneath, kept in `hypothesis`.

A shape, not a template (the figures are the instance's):

> You told us when you stopped that it cost too much for you. Two things exist for that. Pay as you go: no subscription, you add <smallest amount> when you need it. Or the plan at half price for the first three months, which I can open for you. What would make it worth it for you?

## Support

A support case is judged the same way: not "did we answer?" but "do they have everything they need, and do we still owe something?".

"It becomes churn risk when", below, tags their line on the Support tab while the request is open (any request that waited more than five working days on us, a cancel, a case a member decides, or a debt of ours is tagged too). The customer is a churn-risk card on the sales board only once the request is closed and a signal remains; never both.

| Type | Who owns it | A complete answer contains | Expected delay | It becomes churn risk when | Resolved when |
|---|---|---|---|---|---|
| **Bug, blocking** (they cannot work) | whoever can repair it | what fails, since when, that it is ours; what works meanwhile; the day they hear from us next, kept even with no fix | first answer the same working day, then each day until fixed | more than one working day without word; a second report of the same thing | they confirmed it works |
| **Bug, degraded** | whoever can repair it | the same, and the day the fix is expected | one working day | the expected day passes in silence | they confirmed, or 7 quiet days after we said it was fixed and how to check |
| **How-to** | whoever answers first | the steps, tried on their case, and the result they should see | one working day | the same question comes back; no use after the answer | they confirmed, or 7 quiet days |
| **Account or connection** | whoever can see the account | what we see on our side, the one step that is theirs, done together if they wish | the same working day: it blocks | two failed attempts; a charge taken while they cannot connect | they connected and one real action went through |
| **Billing, refund, duplicate charge** (they raised it) | whoever holds billing; the owner decides any money | each charge they ask about, with its day and amount, read in billing; the invoice. A refund, a credit or any money they ask for: `kind: "money"`, nothing said about it until the owner's decision is in the book, then that decision, how much, by when | answer in one working day, a granted refund issued within two | any refund ask (`signal: refund_asked`); a second message about the same charge | they have the answer, and a granted refund shows in billing |
| **Cancel request** | whoever holds billing; whoever received it confirms | the cancel, and one confirmation in writing: no renewal, the last charge, the day access ends. Nothing else: no question, no offer, nothing we noticed | the same working day | a later charge | confirmed in writing and no later charge |
| **Feature request** | whoever decides the product | exists, planned for a named day, or not planned; the nearest thing today | two working days | it is why they would leave (then also an objection, above) | they have the answer; a "planned" stays open as a promise until it ships and they are told |
| **A promise we made and did not keep** (one we wrote or said to them: quote the day and the channel) | the founder who made it | that we are late, said first; the new day, or the thing itself | the day it is found, while they are talking to us | always: the corpus's churned threads are where these sit (most had one) | the thing promised exists and they were told. Never by time passing. A paying customer quiet for about two weeks or more: left as it is (`let_be`, above), reopened by their next message |
| **Partner or affiliate payout** | whoever holds billing; the owner decides | when they ask: a money case (`kind: "money"`, or `partner` for the terms themselves); once decided, the count, the amount, the day it is paid | the day they ask; paid as decided | they asked and we did not answer | paid, and they confirmed. Never a message of ours first: no payout is announced or planned (above) |

Three rules sit over the table.

- **Resolved is their word, or seven quiet days after a complete answer.** An answer that lacks one of the things in its row is not complete, and the seven days do not start.
- **A refund they asked for, or a promise we wrote to them, is not closed by silence or by time while they are talking to us.** It closes when it is paid or kept, or when the founder decides not to and says so to the person. Until then it has a dated next action whose line names the thing, with its proof: the day, the channel, a few of the words. Two limits: money is paid when they ask, never announced by us; and a paying customer quiet for about two weeks or more is left as it is (`let_be`), the old point answered only when they write again (above, A paying customer). What nobody asked and nobody wrote is not owed: it is an observation (above, A request is what they asked). [field: broken promises and threads with something still open, read on 3 Dec 2026]
- **A support answer carries no pitch** (`followup.md`, question 4). When the request is closed and the person may leave, the keeping play starts from the support story: what went wrong, what was fixed, what they still wait for from what they asked, then what would make it right (`act.md`).

The book files a request under Support only for a verified customer (`record.md`); for anybody else the same reasoning applies and the line stays on the sales side. The type is said in the first words of `asked` ("Billing, duplicate charge: ..."), the real day in `since`, and `kind` says what it is: `cancel` for a cancel, `money` for a money claim (above), `billing` for an invoice or a charge they ask about without asking for money back.

## How it is written in the book

- **Open, with a next step**: one `log` with `next` (and the brief). Nothing else. A cancel in the past stays in the story as what it was: a `replied` line with their words.
- **Closed, a no**: `done`, outcome `declined`, no `next`. The note starts with which of the three it is and the proof: "Closed: said no on 7 Aug to half price for six months." "Closed: country we do not sell to (Kenya)." "Closed: asked not to be contacted, 2 Dec."
- **Parked, no answer**: the same outcome, and the note starts "Parked: no answer", with what was addressed and when. It is not a no.
- **Left as it is**: `done`, outcome `let_be`, no `next`, for a paying customer whose request or next action rests on old history (above, A paying customer). The note says what was left and the day of their last message. Not a no, not resolved; their next message reopens it.
- **Never**: "nothing owed", "no next action", "too expensive", "not interested" as the reason of a close. `skipped` is for somebody the founder will not pursue because of who they are (not a buyer), with that reason; it is never the answer to a reason they gave, nor the way to leave a paying customer alone (that is `let_be`).
- A line that closed somebody who never said no is taken out (`correct` with `remove`), because it never happened.

## The test before closing

1. Which of the three is it, in their words, on which day?
2. Did they ever hear what we can do about their reason?
3. If they wrote tomorrow, would anything they asked for, or that we wrote to them we would do, be missing?

One "no" or "not sure" and the case is open: write the next step. Except for a paying customer quiet for about two weeks with nothing due now: there question 3 is asked the day they write, and until then it is left as it is.
