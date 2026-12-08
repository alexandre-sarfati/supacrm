# The follow-up: what we know, what we say

Load before writing any message to somebody we already hold facts about: a signup, a customer, a missed meeting, a silent proposal, a cancel, a second or third touch. `brief.md` says how to find the facts and where they go in the brief. This file says which of them may become words, and what a touch must bring. `playbook.md` and `act.md` follow it. "Show Me You Know Me" (in the first instance's private notes) is a method for strangers, built on public facts; it never covered what we hold about our own customers. Evidence: the first instance's private notes, cited as F1 to F7.

It is a way of reasoning, in the order the questions are asked. No list of forbidden words: a case nobody has seen yet is solved by asking the same questions.

## How it is written: the founder's voice, and no pitch

The questions below decide what may be said. How it is said is the founder's own way of writing, never the assistant's. [owner, 2026-12-03, on a planned message: "what is this shitty way of writing... use my voice"]

- **Load the founder's voice file before the first word** (its path: the instance file, Offers and rules, Voice). Read its samples of messages he really sent on this channel, and write one he could have typed: his greeting, his words, his length, his punctuation. No voice file: say so to the founder and ask for five messages he sent; do not write in a house style meanwhile.
- **`register` first.** Run `node kit/fresh.cjs <person>` before writing to them: it reads what they sent since the last read and gives, per account, the last message (when, and whose word); a dry run: `--dry`. Then `ask` with the person gives `register` (the brief's: language, tu or vous, greeting, how they write, how the founder last wrote to them, each with its channel and day, counted from the raw messages when the brief was written) and `channels` (each place the team talks to them and the day it was last read). No summary of what was said is stored: the brief's `open` holds what is still unanswered, each with its message. The message uses that language, that address and that greeting. `register` starting `none`, or the channel you write on reading `not read`: read the channels and write the brief first (`brief.md`, rung 1); no message is written before. The voice file's default (who gets "tu") applies only where `register` says `unknown: never talked`. [owner, 2026-12-04]
- **No pitch.** No sentence describes the product, a feature or a reassurance about it, unless the person asked what it does; then it comes from the product's live home page read that day (the instance file names it), never from memory, a brief or this kit. Somebody who uses the product is never told what it does.
- **One ask**, in his words. A closing that offers a menu ("early morning or end of day?", "by mail or on a call?") is written only when he would say it that way; the default is the plain question.
- **Never quote their words back to them** ("you told me «...»"). What they said decides the message; the message picks the thread up as he would.
- **As short as his samples.** A WhatsApp or a LinkedIn message is one or two lines. Shorter than the samples is fine; longer and tidier is the tell.
- The brief's `opener` and `message` follow the same rules: they are what he would send, not a summary of the brief.

## What went wrong, in one paragraph

On 3 Dec 2026 the assistant wrote to a customer who had missed a booked call: "32 people answered your LinkedIn messages, among them <two named people>. When one of them says yes, what do you send today?" Every fact was true and tagged. The owner's verdict: intrusive, not possible for us or for any CRM we build. Twenty mails had gone out that day on the same pattern: the person's searches said back to them, the companies in their list, the hour their script calls us, counts read in their account. The research file had said "show me you know me", the brief asked for "one thing they did, with its number or date", and the assistant turned what it held about a person into the text sent to that person. [owner 2026-12-03]

The mistake is one confusion: **a fact that helps us decide is not a fact to say.** The facts were right for choosing whom to write, when, about what. They were wrong as sentences.

## The idea

People accept that a supplier knows things. They do not accept being shown it. The research on personalised messages finds the same line in every setting tested: the reaction turns when the reader notices that information moved in a way they did not expect, either collected without their seeing it, or carried from the place they gave it to a place they did not (F1). A product holds a customer's searches so the product can search. The founder reading them out in an email is a second use the customer never pictured.

So a follow-up is specific about **their business** (what they sell, to whom, what they told us, what they asked) and about **what we bring**; it is quiet about **their behaviour inside our product**. A message can be precise without watching anybody.

## The questions, in order

### 1. Where does each fact come from, as the reader would see it?

Sort every fact you hold before writing a word.

| Origin | What it is | The reader's answer to "how does he know?" |
|---|---|---|
| **Told** | they wrote it to a founder, said it on a call, answered a question we asked them (a cancel reason, a form), booked, asked, complained | "I told him" |
| **Public** | their site, their price page, a post or a comment with an opinion in it, a press line, a case study naming them | "it is on my site" |
| **Account state** | what their own settings and invoices show and what any supplier holds: the plan, a charge that happened, the day access ends, a booking, a cancel, a request of theirs fulfilled | "he is my supplier" |
| **Observed** | what we know only by looking inside: searches, the content of a list, who they kept, counts of what they sent and got back, the step where they stopped, a script's hour, how many times something failed, a page opened, a link pressed | "he went through my account" |
| **Other people's** | the names, companies and replies of the people in their lists and conversations | "he read my contacts" |

The first three can be said. The fourth decides and stays silent, with two exceptions: a notice (question 4), and our own output admitted as our fault at the grain of a kind (question 3, fourth way). Both are allowed in a mail, in the first seconds of a call, and in a later touch whatever an earlier one said. The fifth is never ours to say (question 5).

A fact typed into the product for the product (the customer they described to the agent, a list's name) is observed, not told: it was addressed to a tool. A reason picked in our cancel form, an answer to our signup form, the name on the profile they connected (use the first name) are told: they answered us.

### 2. What is this fact for?

An observed fact has five honest uses, none of which is a sentence:

- **whom** to write to (the one who used it and stopped, not the one who never came);
- **when** (the week it matters, before the day it stops mattering);
- **which angle** (the replies pile up: talk about what happens after a reply, not about finding people);
- **which question** (question 3);
- **which help** to have ready (the list rebuilt, the step done together, the key switched off).

Write the use next to the fact before drafting: "32 replied, 1 followed up: angle = what happens after a reply; question = what he wanted to hand over; help = handle the replies". If a fact has no use on that list, it is decoration and leaves the brief too.

### 3. What is the question the hidden fact suggests, asked without the fact?

Four ways. The first that fits is used; two together are better than one.

- **Find the public twin.** Most observed facts have a twin the person published. Their list is aimed at agency marketing heads while they look up beauty brands by hand: their public profile says "brand platforms for luxury and beauty brands". Speak from the profile: "when a job starts, who calls you: the brand's founder, its marketing head, or an agency?" Same question, and the answer to "how does he know?" is "he read my profile". Their price page, their customers page, their own post do this work for almost every account.
- **Ask about their world, open.** The fact tells you where to point; the question does not carry it. Not "you kept 25 people and sent nothing" but "who buys from you most of the time?". Not "3 meetings were booked" but "the firms outreach brings you, which of your tiers are they on?".
- **Offer the help the fact calls for,** as something we do for anybody: "the step that takes longest is the first ten invitations; we can send them together in ten minutes".
- **Speak about our output, as our doubt or our fault, at the grain of a kind.** What the product returned to them is our work, and its quality is ours to answer for. Tie it to their public twin and it becomes the most specific sentence available: "your product is for tax lawyers, and our search gave you partners of law firms of every speciality: sorting that by hand, nobody has the time", or "the first list we built for you is aimed at very large tech companies, and I doubt a studio like yours is hired there: one line was not enough for our search to know that". The hidden finding is said as an admission, the kind of people is named, no person and no company is. Without the kind ("I doubt the list was right") the sentence is empty and reads as a retention line.

Three guards keep this honest.

- **Ask only what you do not know.** We know they sent nothing; we do not know why, or what they wanted. "Did you get a chance to try it?" from somebody who can see they did not is a small lie of posture. The question is about the reason, the goal or the next step, never about a count we hold.
- **Give before the question, and make the question cost one line.** "What do you sell, and who buys it?" with nothing before it hands the reader homework: we removed our facts and asked them to supply theirs. The message first brings something (an admission, a reading of their public page, a step done for them), then asks one thing a busy person answers in a few words.
- **Never feign ignorance, never deny.** Not showing a fact is not hiding it. If they ask "did you look at my account?", the answer is yes, and why. No sentence may say or imply we know less than we do ("I was wondering whether...").

The owner's writing rule says the same from the other side: never state what the reader has not done. "Nothing has been sent", "you never connected LinkedIn", "you paid and never ran it" are observed facts and reproaches at once.

### 4. When is an account fact welcome?

When saying it is a service, not a proof. Four cases:

- **A receipt.** They did something toward us on purpose and the mail confirms it: booked, paid, cancelled, asked for deletion. Say it whole and exact (the day, the amount read in Stripe, what happens next).
- **An answer.** They asked. "Is my trial stopped?" gets the plain state of the account, as detailed as the question. A support answer is an answer, never a pitch: a customer with a request open (`record.md`, A support request) gets what they asked, the state of the fix and the day they hear from us next; no offer, no upgrade, no question about their business rides on it.
- **A notice.** Something on our side fails or will stop, it costs them, and they cannot see it: a connection we refuse because of an old account, a scheduled job that will end with the plan, a key that is refused every day. They need the fact to decide.
- **A date they would lose something on.** The day access ends. It is on their settings page.

A notice follows three habits, because it is the case most easily abused:

- **Smallest grain that lets them act.** They must be able to recognise the thing and ask a colleague about it: "a daily search for hiring posts still runs on your account and stops with it on 6 Dec". Its kind, never its keywords. "A script still calls us with your key and is refused", not the hour, not "62 nights".
- **About our working, not their conduct.** What failed, since about when, whose fault, what we can do. No guess about them inside it ("I suspect nobody at your company was told").
- **Nothing rides on it.** A notice carries no pitch and no second fact pulled from the account to make them care ("before the plan stopped, 35 people had answered you").
- **Except when the failing thing is theirs and they have left.** A lapsed customer whose own integration still calls the product did not get a notice wrong: they built on us. That is a win-back, written as one (The situations, After the end), and the clean-up becomes its by-the-way line.

The product itself may report numbers: a digest, a receipt, an alert are the system speaking, and the reader set that up (writing rules, system lane). A person reciting the same numbers means a person was watching. That is the whole difference between a weekly report and the mail of 3 Dec.

### 5. Whose data is it?

The people a customer searched, kept, wrote to, and those who answered, are not our contacts. The customer put them in our product to do outreach; we hold them on the customer's behalf. Using their names to write our own retention or sales mail is a use the customer never asked for, and under GDPR it is the customer's data to decide about, not ours (F3). An email is also read by others: forwarded to a partner, open on a shared screen.

So no person and no company from their lists, searches or conversations appears in a message of ours. Not two, not one, not "among them". This replaces the earlier allowance of two names of people who answered. The same goes for a category that points at one company ("a Paris restaurant in your list of lawyers").

Somebody they named to us themselves, in a mail or on a call, is told, not observed: "you mentioned your CEO would read it" is fine. A public fact about their own company (who the CEO is) is public; whether to say it is question 6.

### 6. Who am I to this person?

The same sentence is natural from one mouth and strange from another. The further the relationship, the narrower the sayable.

| They are | They expect me to know | Sayable | The specific part comes from |
|---|---|---|---|
| **A stranger** (cold) | nothing | what they said in public, and why it made me write | their own sentence, my reason |
| **A signup** who never spoke to us | that they signed up, that a trial runs | public facts, the state of the account at its plainest, a notice | their site, the help offered |
| **A paying customer** | the plan, the invoices, what they asked support, the reason they gave | all of the above, their own words to us, a receipt in full | their words, their business |
| **Somebody we met** | everything said on the call and in the thread | their sentences, what we promised, what is still owed | the thread |

Two refinements.

- **A public fact said without its source reads as watched.** "You already send through <tool>" lands differently from "I read <tool>'s case study about you". When the reader may not remember it is public, name where you read it, in the sentence.
- **Precision is a tell.** Say a fact at the grain a person would remember it: "your call in November", "this week", "a few times". The grain of a log ("on 2 Dec at 09:40 UTC", "six times", "23 invitations in 30 days") shows the log. Exact days are for what they must act on (access ends 9 Dec) and for what we owe them (the proposal of 23 Nov, a late answer to their mail of 27 Nov).

And a public act is not always a public statement. A post or a comment with an opinion was said to everybody; answer it. A keyword typed under a post to receive a file was a transaction with its author: it tells us whom to write and about what, and the message says at most "I saw you asked for X's guide", never the keyword and the day.

### 7. The test

Read the draft as them and stop at each sentence: **"how does he know that?"** The sentence stays when their own answer is "I told him", "it is on my site" or "he is my supplier and I would expect that". It goes when the answer is "he went through my account" or "he read my contacts".

Then a second pass, the other way: **cover the name; could this have gone to 10,000 people?** If yes, the hidden facts were removed and nothing was put in their place. Go back to question 3: the public twin, their own words, the precise question, the concrete help. A message that passes the first test and fails the second is the opposite failure, and it is as common ("have you had time to read it?", "how is it going with <the product>?").

Third, for anything about a notice or a receipt: **could they act on this sentence?** If it only proves we looked, cut it.

Fourth: **is the thing on their mind in it?** A call nobody held, a charge that went through yesterday, a request left unanswered for six days: when something happened between us that they are thinking about, the message names it first, in the active voice, with our part owned ("I did not write to you after it: that is on me"). Stepping around it is feigned ignorance of another kind.

Fifth, the register check: **is it written as they are written to?** Put the draft beside `register`: same language, same tu or vous through every verb and possessive, the greeting used with them, about their length. One difference and the message is refused: rewrite it, do not show it. The only exception is the founder's own word about this person, and then `register` is rewritten first (`address: tu (owner, 4 Dec)`), so the next message does not need the exception.

Two other tests give the same result and are worth a second look when in doubt: the screenshot test (if they posted this mail, would we be embarrassed?) and the meetup test (would I say this to their face without them wondering how I know?). [F2, F3]

### On a call

The same sort applies to the first twenty seconds: told, public, account state, and when the cause may be ours, the admission of question 3's fourth way, which is the best reason to call at all. The caller gives his name. The difference comes after. A person on the phone can ask "how do you know?" and the answer is the true one: "I looked at what our search returned to you before calling, because I think the fault may be ours." Once they open a subject themselves ("the people were wrong"), it is told, and the founder may speak to it with what the brief holds, still without a name from their contacts. The brief's prepared replies follow the same line: no count is said aloud unless they asked for it. Nothing is asked of a person who left for lack of time that costs them time: the repair is done for them and sent.

## What a touch must bring

The owner's rule: give before you ask; every message is worth opening even if the reader never buys. A follow-up is therefore not a reminder of the last message. It is a new message that would stand if the last one had never been sent (writing rules: never back-reference another email).

Before each touch, name what it brings that the one before did not. There are five things it can be:

1. **An answer** to something they said or asked, even late.
2. **A smaller step**: one line by mail in place of a call, a half-page in place of the proposal, one account in place of twenty.
3. **Something useful by itself**: a reading of their own price page against ours, the way a similar firm splits its list, the two searches a studio needs. It comes from public facts and from what we know of the craft, never from their account.
4. **Something that changed on our side**: a slot read in the calendar, a fix shipped, an offer open with its end date (only `stillOpen: yes`).
5. **The end**: a clean close they can reopen. The last touch gives them the file closed, said once, without regret ("last one from me", never "I will leave you alone").

If the answer is "nothing new", there is no touch: wait for a signal or close the case. "Just checking in", "did you see my message", "any thoughts" bring nothing. The evidence here is thin and not all on our side: in Gong's sales-mail data "never heard back" and "thoughts" are the phrasings tied to fewer meetings, while its cold-mail guide finds short one-line bumps do work (F7; vendor data, cold mail). We do not send bumps to people we already serve because of the owner's rule, not because a study settles it.

**A touch does not build on a leak.** When an earlier message of ours said an observed fact, the next one does not repeat it, lean on it or apologise for it unasked. It stands alone on what is sayable, and what is sayable has not shrunk: the admission at the grain of a kind is still open after a mail that named names. Facts that entered the thread because they answered, or because we promised something, are told and may be used. A last touch may ask again the question the first one asked, when it brings something new beside it.

**An amount in a message is read in Stripe**, never in the ranking line (`act.md`); without that read, the month is named and the amount is not. An offer answers the reason they gave: a cheaper way to pay answers a price (`cases.md`, Price), and is not for somebody who left for lack of time, who did not raise one.

**A second touch may also be the last.** Then it brings something useful and the end together, and says so once.

**Silence raises the temptation to show more.** When the first message got no answer, the easy move is to pull one more fact out of the account to prove relevance. That is the 3 Dec mistake arriving by another road. Each touch runs the seven questions again; the second is not allowed more than the first.

**When to stop.** When they said no. When the play's `stop` is reached. When the list of five is empty. Stopping is logged (Closing a case, below), never left as a next action nobody will take.

## The situations, as reasoning

Each time: what is sayable, what the hidden facts are for, what each touch brings, when it ends. Clocks and stops: `playbook.md` and the person's `play`.

### A signup who stopped

- **Sayable**: that they signed up; what their site says they sell; a notice if something of ours blocked them.
- **Hidden, and for what**: the step where they stopped (which help to have ready), what they searched and kept (whether target and offer match: which question to ask), whether they come back (when).
- **Touch 1**: who writes, one sentence from their site, the question that tells us who buys from them, the offer to do the first real use together. If their list and their offer do not match, the question is about their buyers, never about the list.
- **Touch 2**: something useful by itself for a firm like theirs (how such a firm usually splits its search), and the smaller step (one line back).
- **The blocked signup** (we refused them, a setup failed on our side): this is a notice. Say what failed and that it is ours, offer the repair, ask the one thing we need to do it.
- **With no public page and no words to us**, the answers they gave in our signup form are told (the AI they use, how they heard of us), and the specific part is the help itself: the exact step, done with them. Ask a choice ("by mail or on a call"), never "what do you sell".
- **The day after a first charge** they are a paying customer and the charge is on their mind: name that the month has started, say what we will do so it pays back, and say that stopping is an accepted answer. The rule against naming a coming charge covers the days before it, not the day after.

### A paying customer going quiet or leaving

Before any of this: a paying customer who is only quiet (no cancel, no reason given, no message of theirs in about two weeks) is not written to. Quiet is not leaving; a message reminds him he pays. What this section says starts with a signal of theirs (a cancel, a reason, a drop they told us about), or with the renewal window of a yearly plan when there is something useful to bring (`cases.md`, A paying customer: doing nothing is the default).

- **Sayable**: the plan, the day access ends, the reason they gave, in their word; their business as their site tells it.
- **Hidden, and for what**: what their use brought back (is there something to save: decides whether to write at all, and which help), the gap between the reason given and the use seen (which question), an automated job still running (a notice, smallest grain).
- **The question** asks what the product was worth to them, open, so both answers are welcome: "did it bring you conversations worth the price?" and never "you got 3 meetings". When their own prices are public, the arithmetic of their business against our price is the most useful thing we can bring, and it needs nothing from their account.
- **Leaving is an accepted answer, said in the message.**
- **Touch 2**, only before access ends: the smaller step or the changed thing (a cheaper plan when open). After the end date it is a win-back, one message, weeks later, built on what changed.
- **Ask "what", not "why".** "What made you cancel?" asks for a story; "why did you cancel?" asks for a defence. One company that tested the two wordings saw replies to its exit mail go from about 10% to about 19% (F6: Groove, 2014, one company). The reason ticked in a form is often not the whole reason, so the question asks for what happened, with no offer attached.
- **A cancel or delete they asked for in writing**: the cancel and one confirmation, complete and unconditional, and nothing else in it: no question, no offer, nothing we noticed in their account or their billing (`cases.md`). Whether the reason they gave later earns a separate message is decided there; for a delete, or when they asked not to be contacted, never.

### A meeting that did not happen

- **First, know which case it is.** Held or not, and who was absent: the founder says. Nothing is drafted on a guess.
- **Sayable**: the booking (they made it toward us), its subject as the booking page named it, our absence if it was ours.
- **Hidden, and for what**: how they use the product (which part of the subject to open with, which help), how warm they are (how fast to write).
- **Touch 1**, the same or the next working day: the call did not happen, said in the active voice, with what is ours owned (our absence, or our silence since); the one question that makes the next call worth having, which they can also answer in one line by mail; how to rebook. No guilt on them: about one booked demo in seven is missed (F4, a vendor's figure), it says nothing about the person.
- **Touch 2**, about a week later: the smaller step. The answer they would have had on the call, in writing, as far as it can be given without their reply (what the service covers, what it costs when the price is public, who it does not suit).
- **Stop** after two. A person who booked and did not come twice has answered.

### A proposal with no answer

- **Sayable**: everything in the thread and on the call. This is the richest material we ever hold, and all of it was told.
- **Hidden, and for what**: who really decides (public: their company page), what changed at the company. They shape the question; the guess stays in `hypothesis`.
- The days of each touch are the play's (`playbook.md`, 10).
- **Touch 1**, written: their own sentence from the meeting, and the one question about what is missing to start. Not "have you read it".
- **Touch 2**, when touch 1 stayed unanswered: a call by a founder (When a person needs a human voice, below). Its written fallback, after a `no_answer` or with no number held, is a new thing: the fault taken on us ("I sent it without asking who else should read it"), or the block they named answered, or a smaller first step the founder agreed to.
- **Touch 3**: the end. "Not now" with a month is a win and gets a dated next action.
- **"Come back in January."** A date they gave is told. The touch on that date is an answer to their request: it opens with it, brings one useful thing (their public prices against ours), and its close is the end of the file unless they reopen it.
- Silence after a proposal is more often indecision than a no (F5: 40 to 60% of lost deals in one large call study): lower the pressure and shrink the step. Never a trick question.

### When a person needs a human voice

A decision is rarely taken in a mail thread, and a founder's half hour is not spent on everybody. Two cases put his voice next in line: [owner, 2026-12-03]

- **A decision stage**: a proposal is out, a price is on the table, or more than one person decides (they named a boss, a partner or a team; the brief says the budget is not theirs).
- **A deal above the instance's high-ticket threshold.** The instance file says what counts (a kind of offer, an amount, a number of seats) and which personas get calls.

For them, the next action after one written touch left unanswered is a call by a founder, not a second mail:

- `next` with `channel: call`, due as `rules.json` counts it (`callAfterWorkingDays`) after the unanswered message, on the first day his cap leaves room (`record.md`: a call counts as one). Several such people are spread over the week, never stacked on a day.
- **The call asks, it does not sell**: where the decision stands, who else decides, and what would help them carry it inside (a half-page they can forward, twenty minutes with the one who decides). Its first twenty seconds follow the sort above (On a call) and go in the brief's `message`.
- **The written fallback is planned with the call**, in the same `what`: after a `no_answer`, the message that would have been the second touch, two or three working days later, asking what the call would have asked. One call and one fallback, then the play's closing message.
- **No number held**: the next action is still a call and says so; the lookup is the founder's decision (`act.md`, Which number). With no number on the due day, the fallback goes in its place.
- **Nothing here lifts a limit.** The assistant plans and prepares, the founder dials (`act.md`). A paying customer who is only quiet is left alone (`cases.md`), somebody in support gets only their answer, a case that waits on a person waits (`human-decisions.md`), and a person who asked for writing only gets writing.

Below the threshold and before any decision, the play's own channel stands. Where a funnel adds a voice, segment by segment, is a tradeoff the owner writes in the instance file: it is never improvised for one person.

### After the end: a win-back

- **Sayable**: that they were a customer, the reason they gave, what changed since that answers it.
- **Hidden**: what they used most (which change to lead with).
- It is touch type 4 or it is nothing: no change that answers their reason, no message.
- **An integration of theirs that still calls the product is the signal.** A script, a scenario or a connected tool that keeps calling after the plan ended says they built something on the product and never switched it off. The message opens on what they built, in its kind ("your script that reads your inbox still runs against us"), and on what is still there for it (the account, what they kept). Never on the refusal, never on the plan that ended. One ask: do they want it running again. The offer is the one that fits the reason they gave; with no reason recorded, the lightest public way back the instance lists (`cases.md`). The technical clean-up (the key switched off so the calls stop failing, how a new one is made) is one by-the-way line at the end, after the ask. The grain stays the notice's: its kind, no count, no hour (question 4).

### A stranger who did something in public

- **Sayable**: their public sentence and why it made us write. Nothing from a tracker (an email opened, a link pressed, a page visited): those are observed.
- **The follow-up** after an accepted invitation brings something useful on the subject they raised, then one question.

## Proof: what a blind reader said

On 3 Dec 2026 the method was applied to the stored briefs, then tested with fresh agents over four rounds: a writer given only this file and the raw facts of a person, and a reader playing each recipient, given the stored message and the new one unlabelled and asked "how does he know that?", "could this go to thousands?", "would I answer?". Scores and the eight worked cases, made anonymous, stay in the first instance's private notes. [field, one day, 16 pairs, a model as reader, no reply measured]

- **The leak disappears.** Over 16 pairs the stored messages drew 18 sentences marked as strong watching, the new ones none. The worst sentence read was the one the owner refused.
- **The first draft of this method made bland mail.** The cold writer, with the facts removed and nothing put back, wrote "what do you sell, and who buys it?". In the first round 4 of 8 new messages were judged sendable to thousands, and the reader preferred the stored version for 3 of them. What they lacked, in the reader's words: one thing about the recipient's situation they did not already know, or an admission of what went wrong on our side. The fourth way of question 3, the guard "give before the question" and the fourth test of question 7 were written from that.
- **The fix that worked** was the admission of our own output at the grain of a kind. Without the kind it lost again (round 2); with it, it won both pairs it was tried on (round 3). Over the four rounds the reader preferred the new version in 10 of 16 pairs, and for the version now stored, in each of the 8 people whose stored version was read.
- **A writer who has only this file** won 5 of its 10 pairs. Its losses were the bland ones above and one call, lost three times, because the file did not say plainly that the admission may open a call or follow a mail that had leaked. It says so now (question 1, On a call); that wording has not been read blind.
- **What stays unresolved.** The reader still found a list quoted by name more convincing than its kind, and said so. We accept that cost: the kind is the most we say. Whether real customers answer more or less is not known; the count starts with the first 30 sent this way.

## What the brief keeps

Nothing is removed from what the founder reads. The observed facts stay in `why_now`, `goal`, `hypothesis` and `ask`, tagged `(ours: ...)` as `brief.md` says, because he needs them to decide and to answer when the person replies. Names of third parties may stand in those blocks for him; they never cross into `opener` and `message`.

What changes is the bridge. Each observed fact in the brief is followed by its use (question 2), and `hypothesis` ends with the question as it will be asked, already free of the fact. `opener` and `message` are then written from the told, the public and the account state alone, and pass the test of question 7.

When the person answers, the founder is no longer cold: they opened the subject, and he may now speak to what they raise, still without names from their contacts.

## Closing a case

A board that keeps finished cases with an invented next action lies twice: it hides the open ones, and it invites one more message to somebody who is owed none. A case that is done leaves the board.

When a case is closed, and what the next step is when it is not: `cases.md`, which this section follows. The question is "are we sure?", and sure means one of three things happened:

- **They said no after we addressed their actual reason, or asked us not to contact them.** Their words are the proof. A reason given on leaving ("too expensive", "no time", "it did not work") is not a no: it is an objection, and it has a next step (`cases.md`, The reasons).
- **The reason is one we cannot address**: a country we do not sell to, they left the job, a competitor chosen after a real comparison and they said so, abuse.
- **The sequence reached its stop in silence, after the reason was addressed.** This one is "parked: no answer". It says nothing about them, and any new signal reopens it.

A request fulfilled (a cancel confirmed in writing, an account deleted, a key switched off because they asked) closes the request, not the person: the reason they gave still gets its one question, unless they asked not to be contacted.

Not sure is everything else: a call whose outcome nobody recorded, a question to the founder still open, a charge to check on a given day, a follow-up still inside its play, a reason nobody answered, a refund or a promise still owed. Those stay, with a dated next action that names the real thing to do. Except a paying customer quiet for about two weeks with nothing due now: their old request or next is closed `let_be`, left as it is until they write (`cases.md`, A paying customer); and money we owe, paid when they ask, never planned as a message of ours.

How: one `log` with `done`, outcome `declined`, and no `next`. The note starts with which of the three it is and its proof ("Closed: said no on 7 Aug to half price for six months"; "Parked: no answer to the mail of 7 Dec that answered his price remark"). Never "nothing owed" or the reason itself as the ground. The person moves to the Lost list under the board with `next` none. Nothing is deleted: the brief and the story stay, and a new signal of theirs brings the case back by itself. A close is not a judgement on the person and no message announces it, except the receipt they asked for.

The test before closing (`cases.md`): which of the three is it, in their words; did they ever hear what we can do about their reason; and if this person wrote tomorrow, would anything we promised be missing? One "no" or "not sure" and it is not closed.
