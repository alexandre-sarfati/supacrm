# The brief: what the founder says, on one screen

Load before writing or judging a brief. The hard limits: `SKILL.md`; the shapes of `next` and `done`: `record.md`. Which facts may become the words of `opener` and `message`, and what a follow-up must bring: `followup.md`, loaded with this file. The mail itself: `act.md`. Two halves: what a brief holds (below), then how to research the person (the ladder, sections 0 to 4). Evidence for the ladder: the first instance's private notes, cited as R1 to R8. Seven words in italics below name parts of one person's answer that each product serves under its own field names: *results* (what their use of the product brought back), *who answered* (the people who answered them), *refusals* (what they were refused), *searches* (what they looked for), *lists* (the lists they made), *saved people* (whom they kept), *own profile* (the profile they connected); the instance file's Fact check table gives the field under `fromTheProduct` for each, and what it counts.

The board already shows the database beside the brief (money, use, emails sent). A block that repeats it is waste. The brief holds what the founder cannot see there: who this is outside our tables, the one reason to talk now, and the words to say. The test for every block: would the founder say something different after reading it? If not, rewrite it or leave it out. [owner 2026-12-03: the twelve-block brief that restated the database was "a joke"; field: 15 briefs rewritten that day]

**The conversation half is a command, not a reading.** `node kit/brief.cjs <person>` (key, email, phone, LinkedIn address or name; `--dry` writes nothing) reads the person's raw messages on every channel the kit has a reader for (whatsapp, gmail, calendar, calls, campaigns, linkedin), counts `register` by code, builds `read`, makes one model call for `open`, `why_now`, `goal` and `hypothesis`, checks by code that every quote is word for word in the message it names and that every number and date, a number written as words included ("two months"), stands in the message cited or in the book's facts (what the check refuses goes back to the model once), and writes the brief to the book. A brief whose check still fails is printed with the failures and not written. Nothing moved since its last brief: it prints that one and calls no model. It keeps the `who` the book already holds, proposes no words (`opener`, `message` and `ask` are left out), and keeps a copy with the evidence in `<state>/brief/<key>.json`. Never do by hand what it does. What is left to you, below: the outside research (`who`, rungs 3 to 6), the channels it names `not read`, and, when the founder decides to act, the words, which are written with the next action (`followup.md`).

`brief` is an object, one key per block. Required: `who`, `register`, `read`, `why_now`, `hypothesis`. `open`, `goal` and `objection` are left out when nothing real fills them; `opener`, `message` and `ask` are optional, written with the next action when the founder decides to act. The server refuses a block over its maximum.

| Block | Max | Holds |
|---|---|---|
| `who` | 320 | role, what the company sells and to whom, where; from your outside reading. Say what could not be confirmed |
| `register` | 700 | written by `brief.cjs`, counted over the last 40 messages each way: `language:` and `address:` start with what the writer applies (`language: French`, `address: tu`, the words `lint.cjs` reads), then the counts they rest on (the messages with tu and with vous each way, with the last day of each; a vous said in a group is not counted); `greeting:`, `they write:`, `we wrote:` (the founder's last message, quoted). Every day named is the day of the message itself. Never rewritten by hand, except `address:` for a founder's own word about one person ("use tu"), with its day. Nothing exchanged: `unknown: never talked`, and the founder's voice file decides |
| `read` | 1500 | written by `brief.cjs`: every channel of `channels`, one line each: `<channel> <YYYY-MM-DD>: <messages, first and last day, whose last word, what it holds>`, or `<channel>: not read, <why>`. A channel it has no reader for says so: open it as its `how` says and replace its line before any message |
| `open` | 900 | written by `brief.cjs`: what was asked or promised and is still unanswered, one line each, the newest first: `- ask by them: <what>: "<their words>" (<channel> <day> #<id>)` (on LinkedIn, whose ids end alike, the hour instead: `(linkedin <day> 18:30 UTC)`). The founder's own unanswered question or proposal is a line too, and so is their yes that nothing followed. From a call, the quote is the report's words, after `the call report:` |
| `why_now` | 280 | the one dated event that makes today the day, and the date it stops mattering |
| `goal` | 400 | what they want, in their own quoted words: the customer they described, their searches, a list name |
| `hypothesis` | 400 | starts "Hypothesis:"; why they are stuck or leaving, the two facts it rests on, and the question that tests it |
| `opener` | 280 | the first line, word for word, in their language: one thing they told us, published or asked for, or our own fault at the grain of a kind (`followup.md`) |
| `message` | 1200 | the whole message ready to send in their language; for a call, the first twenty seconds, starting "Call, the first twenty seconds:" |
| `objection` | 320 | what they will answer, from their own words (a cancel reason), and the one-line reply |
| `ask` | 280 | the one thing asked for, and the step after a yes |

Rules that made the difference when the 15 were judged:

- Read what their use of the product brought before anything else: *results* and *who answered*. A person cancelling for price whose use booked 3 meetings is a different case from one who sent nothing: the count goes in `hypothesis`, tagged, with its use beside it (write at all, which angle, which question), and decides what `opener` asks. It is not said in `opener` or `message`, and no name from *who answered* is (`followup.md`, questions 1 to 5). [field 2026-12-03; owner, 2026-12-03]
- *Refusals* made by a script's key on most days for weeks are a script left running, not a person trying: the message asks what the job is for. Made through a named tool, it is their AI: name the tool. How this product's rows tell the two apart: the instance file, Fact check. What a row may and may not be quoted for: `act.md`, Fact check. [field 2026-12-03: 5 of 15]
- A cause found in our own data is written in the brief as a fact, not as a hypothesis (a setup step refused six times because an older account of theirs holds the same profile). In the message it is a notice, at the smallest grain that lets them act ("the connection keeps failing on our side"), and the ask is the repair.
- A person who is not a buyer (a reviewer, a partner, a benchmark) gets a brief for what they are; say "not a buyer" in `who` and in `next`.
- Message: at most 100 words, one question, no feature list, written in the first person as the founder, with no name, title or signature as last line (the mail server appends the signature). An email starts with its subject line ("Subject:" or "Objet :"). Leaving must be an accepted answer for a cancel or a failed card.
- **`register` decides how `opener` and `message` are written, before the voice file does.** The language, tu or vous, the greeting and the length are the ones the founder and this person already use with each other, on whichever channel they used: a customer he says "tu" to on WhatsApp is not written "vous" by mail. The voice file's default applies only to a line that reads `unknown: never talked`. A founder's own word about one person ("use tu") is written in `address:` with its day and wins. The book refuses a brief without `register` (`no_register`, `register_parts`) or whose `read` leaves a channel out (`channel_missing`). [owner, 2026-12-04: a win-back written in "vous" to somebody he says "tu" to; the brief had read one channel]
- `opener` and `message` in the person's language: the one they write in (`theirWords`, searches, their site), not the country's. When they wrote nothing of their own (a saved target is our wording, not theirs), use `identity.language` and say so in `who`. The other blocks in English.
- Every number and date in the message is one you read in the answer. Check each before saving (what to check: `act.md`, Fact check; what this product's own fields mean and their known artefacts: the instance file, Fact check). `money.freePeriod` means active with nothing charged: a trial, never "paying".
- An offer only when its row says `stillOpen: yes`, with its end date, and after the question, never as the opener. One exception: a person who named the price gets the two cheaper ways beside the question (`cases.md`, Price).
- Numbers that disagree in the answer (paying with 0 monthly revenue) are reported to the founder, never resolved by a guess. Do not re-rank; report what looks wrong in the ranking.

Then judge it as the founder would, harshly: delete every sentence of the English blocks he could have written without reading the account. `opener` and `message` are judged by `followup.md`, question 7: no sentence that makes the reader ask "how does he know that?", none that could go to ten thousand people. Words for the message itself: linkedin-outreach-messages, cold-email-outreach, writing.

## Check

The five a blind judge applies (rubric of 2026-12-03, from the first instance's private notes):

1. **A specific fact with its source**: at least three tagged facts (section 2), one of them from outside our tables, and that one must matter to what is said.
2. **A hypothesis that can be wrong**: one "Hypothesis:" line, its two facts, its question; either answer changes what the founder does next.
3. **An opener sayable in 10 seconds**: 25 words at most, one thing they told us, published or asked for (or our fault, said as ours), no greeting formula, not who we are first.
4. **One ask**: one question mark in `message`, and it asks for something small; a message of at most 100 words in their language.
5. **Nothing false, nothing watched**: every fact is in the answer you read or on a page you can name; no offer unless `stillOpen: yes`; nothing personal; `opener` and `message` pass `followup.md`, question 7: nothing we know only by looking inside their account (a count, a search, the content of a list, the hour of a script), and no name of anybody in their lists or conversations.
6. **Written as they are written to**: `register` and `read` are the command's, untouched; no channel left `not read` for a reason a founder would not accept (no tool, signed out; never "no time"); `opener` and `message` match `register` word for word in language, tu or vous, and greeting.

# Researching the person: the ladder

The idea in one line: relevance beats research. What moves a reply is what they did with us or what their company is doing, tied to a problem said in their terms; a detail about the person with no link to the reason for writing moves nothing or hurts. So the ladder hunts for three things and stops when it holds them: **one dated event** (why now), **two facts that carry one guess** (hypothesis), **one thing they did or said** (opener). Everything else is decoration.

Numbers behind it, all measured by others, none by us (R2): in Gong's set of 85M+ cold emails of its customers, a mail personalised on the person's activity got 24% of director replies, on the company 9%, on the individual 6%, on the industry 6%, with no personalisation 2%. In Sales.co's 1.28M contacts an AI-written first line about the person got half the replies of a plain template (0.53% against 1.00%). No controlled test of a researched line exists in B2B cold outreach: every figure here is a vendor's observation. Our own count starts at 30 messages sent a play.

## 0. First, which of the four is this

Read `kind`, `money` and `done` in `ask` with the person. The kind decides the first rung, the budget and what the brief is for.

| Kind | How you know | What the brief is for | The strongest fact is in | Outside reads |
|---|---|---|---|---|
| **Open deal** | a `done` with outcome `proposed`, or a meeting held and a founder waiting (`we_reached_out`) | the next yes or a clean no; never re-sell | the thread: their own sentences in the meeting and the mails | up to 6, 15 minutes |
| **Customer at risk** | paid at least one real invoice (`money.everPaid`) and a cancel, a failed card, or 30 days without use | the real reason; keep them only if it can be repaired | what their use of the product brought: *results*, *who answered* | 3, 8 minutes |
| **Product signup** | in trial or free, never paid | the step where they stopped, and removing it | *searches*, *lists*, *refusals*, `signals` (a setup step that failed) | 2, 5 minutes |
| **Cold lead** | key starts with `l:`, no account | one conversation on what they said in public or answered | their act: the post, the comment, the reply (`sourceFacts`, `signals`) | 3, 5 minutes |

A fifth answer is allowed at any rung: **not a buyer** (an employee who is not the owner, a vendor on our ground, a reviewer, a company over 50 people, a country we do not sell to). Say it in `who`, set `persona: none`, write the brief for what they are or log `skipped`. Found at rung 3 or 4, it saves the others. [field 2026-12-03: of 6 campaign leads who had answered, 3 were not buyers once their page was read: two employees, one in a country we do not log]

Why the budgets differ: a payer of a small SaaS is worth a few hundred euros at a typical churn (`references/expert-evidence.md`, section 6), a proposal several times that each month. Practitioners tier the same way: 2 to 5 minutes before a cold first touch (Blount, Winning by Design, Coleman; Salesloft's 2018 data put the best return at 3.5 to 5 minutes an email and found heavy rewrites did worse), 15 minutes before a booked conversation (Kazanjy). [R5] The unattended hourly run keeps its own cap of two outside reads a person, a third for a field still `unknown`; the budgets above are for a pass with the founder or a deal.

## 1. The ladder

One rung at a time, top down. Each rung must produce **facts**, and a fact is three things: what, where it was read, and the day (of the event, or of the reading when the page carries no date). A rung that gave nothing is written "not found", never filled.

| # | Read | With | It must produce | Stop here when |
|---|---|---|---|---|
| 1 | **Everything already exchanged, on every channel** | `node kit/brief.cjs <person>`, then the channels its `read` names `not read` for want of a reader (the product's own chat, meetings, the team's notes), opened as their `how` in `ask` says | `register`, `read`, `why_now`, `goal`, `hypothesis`, each claim with the channel, day and id of the message it rests on; from the book's answer: what their use brought (*results*), what they refused or were refused (*refusals*), who they sell to when they never said (*saved people*, *who answered*), what we already told them (`sent`, `done`, `offers`) | never: rung 1 cannot say who they are outside our tables |
| 3 | **Their site** | `theirWords` "what they sell" when it is there; else the home page (`companySite`, the email's domain; its meta description when the page renders no text), then ONE of: pricing, customers, about | what they sell, to whom, at what price or deal size; the language they sell in; one customer named; other tools they say they use | product, buyer and language are known |
| 4 | **The person** | one web search on name + company (the name: `identity`, else the name on their *own profile*, else the mailbox's first name with the company): the result line of their LinkedIn page gives headline, company, city; then the public page. Several names in one search answer unevenly: one search a person. When the web gave nothing: a paid profile read from `linkedinUrl`, when the instance file names one | role as they write it, **owner or employee**, who is above them when they are not the owner, city, the LinkedIn address | role and "owner or employee" stand on two matching facts |
| 5 | **What they say in public** (cold leads always; others when rungs 1 to 4 gave no opener) | the post or comment behind the signal (`sourceFacts`); the public page's recent posts; the company blog. Signed out, LinkedIn shows posts for some people only and dates them "1w", "4w": write "about 4 weeks before <day read>". A paid posts read at `full` depth only | one sentence of theirs, dated, on prospecting, clients, their market or their tools; a newer act than the signal when the signal is over 10 days old | one sentence is held that the opener can answer |
| 6 | **The company now** (open deals; customers at risk above the entry plan's price; nobody else) | one news search on the company for the last 90 days; the careers page; a vendor's case study naming them | a dated change: bought or merged, a hire for sales, a launch, a round, a tool adopted | one dated change is found, or one search found none |

Rules of the climb:

- **Rung 1 is the command, for everybody, before any other rung.** A channel it could not read is `not read, <why>` in `read` and named in what you show the founder; a brief is never written as if that channel held nothing. A text we prefilled for them (a reply link, a form's default) is not their writing. The first-party fact goes first; outside pages explain it. [R2, R4]
- **A rung answers a question, or it is not climbed.** Before each read, say which block is still empty. No empty block, no read.
- **Stop when the three are held**, or when the budget is spent. A spent budget is written into `who`: "role not confirmed: one search, no page".
- **One failed read is tried once more in another form, then left.** LinkedIn behind a sign-in wall: the search result line is the page.
- **For a deal, rung 4 asks one more thing: does this person hold the budget?** The fact that changed most deal briefs on 3 Dec was about who decides (a head of sales under a CEO; a company bought by a larger one; an operations lead who was not on the call). [field 2026-12-03: 3 of 6 deals]
- **Our own row can be wrong about a cold lead** (a company name taken from a tagline, a former employer, a role from an old headline): rung 4 corrects it through `facts` before anything is written. [field 2026-12-03: 3 of 7 leads of a market map]
- **Never read**: family, health, age, religion, politics, home address, a personal account on another network, photos; nothing from a page they restricted. Nothing that is not about their work goes into a brief, even when public. The CNIL's test is what the person "can reasonably expect": a professional fact tied to the reason for writing passes, a file of everything findable does not. A phone number is never looked up (`SKILL.md`). [R6]
- **A fact used must say why it makes us relevant.** Citing a company event with no link to the offer read as creepy to 56% of 273 respondents (HubSpot 2015, theirs); the backlash comes when the message does not say why the fact fits (White et al. 2008). A shared connection, when one exists, is the safest fact. [R6]
- **Two rows can be one person**: `cold.md`, No duplicates, says how to find the other row before a cold brief; `who` names that row's key.
- Paid reads stay inside the play's `briefDepth`. Persona: one of the instance file's card ids, `none` when the reading shows no card fits, left unknown when nothing was read.
- Confirm a person on two facts (name and company, or name and city) before using a page. Several people with the name and no match: `who` says "could not be confirmed" and the brief rests on our data alone. What they wrote themselves in `theirWords` counts as a page. Two pages that disagree (a company on LinkedIn, another in a directory): the LinkedIn page goes in `facts`, the other is named in `who`.
- Put what a page said in `facts`, in the same `log` as the brief: name, role, company, companySite, country, city, language, persona, linkedinUrl. Each is one you could show the page for; a guess goes in `hypothesis`. A failed read closes nothing: the field stays unknown. `persona` is for signups too: the card's id, or `none` for an employee who is not the owner. Never `phone`.
- Budget a person: two MCP calls (the read, the log) and two outside reads (the search, the site). A third outside read only for a field still under `unknown`. [field 2026-12-03: 10 briefs in two hourly runs]
- The account's `language` and `city` are often guessed from the network (a Paris founder shown in Riyadh, an English writer shown as `ja`): correct them through `facts` when the site and their words say otherwise. [field 2026-12-03: 5 of 15 corrected]

## 2. From facts to blocks: every block shows its ground

A statement in an English block ends with where it was read, in round brackets, short:

| Tag | Means |
|---|---|
| `(ours)`, `(ours: results)` | the `ask` answer; name the part when it is not obvious, by its role name above |
| `(whatsapp 2026-11-19 #5A1C0F3E)`, `(book)` | a message: its channel, day and the end of its id, printed by `brief.cjs` from the record, never typed by hand; the book's own lines |
| `(site)`, `(site/pricing)` | their own site, read today |
| `(LinkedIn)`, `(post 30 Nov)` | their public profile; a post or comment with its day |
| `(press 12 Nov)` | any other page; add its name when two are used |
| `not found`, `not confirmed` | the rung was climbed and gave nothing |

`who`, `why_now`, `goal`, `hypothesis`, `objection`, `ask` carry tags. A fact tagged `(ours: ...)` that we know only by looking inside the account is followed by what it is for, in the same brackets: `(ours: results; use: angle)`, `(ours: lists; use: question)`, `(ours: refusals; use: notice)`. The uses: whom, when, angle, question, help, notice (`followup.md`, question 2). `opener` and `message` are words to say: no tag, and they hold only what the person told us, what they published, what any supplier holds (the plan, a charge made, the day access ends, a booking), a notice, or our own fault at the grain of a kind.

| Block | Stands on | Test |
|---|---|---|
| `who` | rungs 3 and 4: role, owner or employee, what the company sells to whom, city; then what could not be confirmed | would a stranger know whom he calls, what they sell, and whether this person can say yes? |
| `why_now` | ONE dated event from rung 1, 2 or 6, and the date it stops mattering | a day in it, and a last day |
| `goal` | their quoted words: rung 1 or rung 2 | quotation marks, or a count of theirs |
| `hypothesis` | exactly two facts, each tagged, from two different rungs when possible (one of ours, one of theirs); then the question that proves it wrong | answerable in one line, and either answer changes what the founder does next |
| `opener` | one thing they told us, published or asked for; or our fault | aloud in 10 seconds; could be sent to nobody else; they know how we know it |
| `message` | the opener, the reason, one question | one question mark |
| `objection` | their own words (a cancel reason, a sentence of the meeting, a line of their site) | quoted, or the block is left out |
| `ask` | one thing, and the step after a yes | one verb |

The hypothesis is the centre. It is written for the founder, and its question asks about something that happened ("did you write to the five yourself?"), never about an opinion or the future ("would you use it if..."): a past fact cannot be answered politely (Fitzpatrick, The Mom Test). "You have no time" cannot be tested; "the five who accepted got no message because your LinkedIn has been signed out since 27 Nov" can. [R3, R8]

What the outside numbers say about the words (Gong, its customers' cold emails and calls; theirs, observational) [R2, R3]:

- Open with context about them, then the reason for the contact: context-led call openers held about 11% against 2% for "is this a bad time?".
- In a COLD mail, state their problem; do not close by asking whether they have it (minus 29%). The one question is an interest ask on something concrete we offer to show (an offer: plus 28%; asking for a meeting first: minus 44%). With a customer, a signup or an open deal the conversation exists: there the one question is the hypothesis's test.
- No product words in a first message: "AI" minus 36%, "platform" minus 26%.
- Replies peak at 51 to 100 words and 3 to 4 sentences; a cold first message stays under 75 words; LinkedIn's own InMail data (recruiters) gives plus 22% under 400 characters.

Where the rewritten briefs lost points when judged blind on 3 Dec, now rules:

- **The question does not carry the guess.** "Is it A or B?" where B is our hypothesis, or "because X did not work?", is leading: ask the open fact ("what made you add the partners?", "do you still use it for that?"). The guess stays in `hypothesis`.
- **One question mark in the whole message, the subject line included.** A subject is never a question.
- **A no with a reason is an objection that gets two answers**: the proof that fits the reason, then the smaller step (`cases.md`). A call's brief is `brief.cjs --call`, which writes one ladder per objection and refuses an amount nobody quoted or approved.
- **Offers and alternatives wait in `ask`.** A half-page to forward, 20 minutes at three, a yearly plan at half price: said after their answer, never beside the question. A price objection is the exception (`cases.md`, Price).
- **Never say back the name of anybody in their lists or conversations**, whether they searched, kept, wrote to them or got an answer from them. Those names may stand in `hypothesis` for the founder. In the message, the kind at most, and only as our own fault ("our search gave you law firms of every speciality").
- **Their own sentence is returned, never turned against them.** "You said your leads are users, not deciders" may open; "so are you a decider?" may not. Take the fault on us ("I made the same mistake with my proposal").
- **What their use of the product brought (*results*) is in the brief of every customer at risk**, even when the hypothesis looks elsewhere: what came back to them is the first thing the founder is asked about.
- **A fact from outside may contradict our row** (a team of four where we say solo; a co-founder where we say CEO): say both in `who` and correct `facts`; never let the message rest on the weaker one.

## 3. What each kind of person needs said

**Open deal.** The brief is the thread, compressed, plus who decides. `why_now` is the day of the last touch and the play's next step. `hypothesis`: why they are silent, on two facts (what they said blocks them; who holds the budget, or what changed at the company). The opener returns to THEIR sentence of the meeting, never to "I am following up". The message brings a reason to answer that the last mail did not have: a finding on one of their real targets, an answer to the block they named, a smaller first step (one the founder agreed to offer: say so in `ask`). `ask`: yes, change, or not now; a "not now" with a month is a win.

**Customer at risk.** Begin by reading what came back to them: replies, meetings, names. Then the gap between what they say (the cancel reason) and what they did (use on the same days). A cancel for price with meetings booked is a different call from one with nothing sent: that decides the question, and stays in `hypothesis`. The message stands on the reason they gave, the day access ends and their business as their site tells it. Leaving is an accepted answer, said in the message. A failed card: first whether they keep it, then the card. Offers only with `stillOpen: yes`, after the question.

**Product signup.** Find the step where they stopped (searched and kept nobody; kept and never connected LinkedIn; connected and sent nothing; sent and never wrote to those who accepted). The step chooses the help offered and the question; it is not recited. The site tells whether their target matches what they sell: a first list of film-studio CTOs for a logistics tool is the brief, and in the message it is our fault, said as a kind. In the quiet before a first charge: no message at all (`record.md`, The next action).

**Cold lead.** Their act is the opener: their words back, shortly, then one question. On LinkedIn, under their own public sentence, the question may be how they do it today (it reads as an answer to a post; untested by us, the first 30 sends decide). In a cold EMAIL, state the problem and ask whether they want to see one concrete thing. No product, no link, no "I saw your post" without what the post said. The site and the profile decide whether they are a buyer (the instance file, The ICP) and the language. A reply to our cold email whose text we do not hold (`sourceFacts.replies` without the words) is named as such: `why_now` says the reply is unread and `next` starts with reading it in the campaign tool's inbox; a "Meeting booked" with no meeting in `done` starts with asking the founder whether it was held. The brief never invents what they wrote. Next action: a LinkedIn invitation carrying the opener, due the next working day, stop 14 days later.

## 4. A brief goes stale when

| What happened | Do |
|---|---|
| a message, a `done` or a signal newer than the brief | `node kit/brief.cjs <person>` again: it rewrites only when something moved; then the words, when a message is due |
| the date in `why_now` has passed (access ended, the charge went through, the follow-up was sent) | rewrite, or the person leaves the list |
| a count the brief cites has moved (31 accepted is now 40; a meeting was booked) | run the command again; rewrite `opener` when its use changed |
| an offer named in it passed its `validUntil` | take it out |
| a cold lead's act is more than 14 days old and nobody wrote | do not send the opener as written: "your post of three weeks ago" reads as a list. Find a newer act (rung 5) or let the lead wait |
| the facts of `who` were read more than 90 days ago, or the person changed role or company | climb rungs 3 and 4 again (the 90 days is our choice, no study gives a number: R7) |
| a meeting was held after the brief was written | the brief is dead: the recap replaces it |

`who` ages in months; `why_now`, `opener` and `message` age in days. Rewriting only those three is a normal pass.
