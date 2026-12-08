# The record: the next action, what was done, and a refusal

Load before a `log` that plans (`next`), records (`done`), corrects, or was refused. `ask` and `log` are the book's two tools; their real names are in the launcher's first message or the MCP server's own list (`supacrm_ask`, `supacrm_log`).

## The next action

`next` = `channel` (call, email, linkedin, whatsapp), `due` (a day, YYYY-MM-DD), `what`, and `reason` for a verified customer. One per person: a new one replaces the old one.

- **How `what` is written.** One plain sentence a person would say to a colleague: the channel, a verb, the thing. "WhatsApp: tell her the export is fixed and ask her to run it again." "Email: send the yearly quote she asked for on 2 Dec." The story (what happened, the dates, the amounts, their words) is in the `done` lines; who they are and the proofs are in the brief. A card shows the first sentence of the line and the panel all of it, so a line that opens with the proofs hides the action. Nothing is refused or cut for its length: this is how it is written, not a limit. [owner, 2026-12-03]
- **`reason`, for a verified customer** (billing says they pay now and the product says a paid offer or credit left; the book refuses the `next` with `reason` when it is missing). `support`: the action answers, fixes or books again something THEY asked; they go to the Support tab and have no card on the sales board. `sales`: it sells them something (an upgrade, a renewal, a referral, a check-in you started). In doubt: `sales`, and say the doubt to the founder.
- **A day holds what its owner can do.** When `ask` says `overCapacity`, the member's first people (the instance's daily cap) are the day; the rows that read `later` wait, in order. Do not pull from `later` to fill a day.

- Due before the date that makes it urgent: the end of access, the play's `stop`. Never on that date itself.
- **Quiet before a first charge** (the one place this rule lives). A row whose `why` says "no contact in the N days before a first charge" (the book's rule; who decided it and the product's legal notice: the instance file): no email, no message, no call, nothing that names the charge or its date. The next action is then `channel: email`, `due:` the day after the charge, `what:` "No contact before the charge of <date>. Check whether it went through, then help them get value." The brief says the same and holds no message. A trial set to cancel has no charge coming: the cancel play applies.
- Channel: a call when `phone` is held and money is at stake (a cancel, a failed card, a paying customer); a call by a founder, number held or not, when a decision is open or the deal passes the instance's high-ticket threshold and one written touch stayed unanswered (`followup.md`, When a person needs a human voice: the written fallback goes in the same `what`); otherwise the play's `channel`. Put the number in `what` for a call.
- A draft that waits: `create_draft` rewrites `what` itself to start "Gmail draft ready (draft <id>)".

## What was done

`done` = `channel` (call, email, linkedin, meeting, whatsapp, chat), `outcome` (sent, talked, no_answer, replied, booked, proposed, declined, skipped, let_be), `note`, `at` when it was not just now, `externalId` when the thing has an id in its tool (`call:<call id>`, `calcom:<booking uid>`; Gmail's are written by the tools). One, or a list when several things happened. It closes the next action: give the following `next` in the same call, or the person comes back as `no next action`. `declined` parks them. `let_be` leaves a paying customer as they are (`cases.md`, A paying customer: doing nothing is the default): nothing is sent, the next action goes, the board says "Left as it is". The same thing logged twice is one line: same `externalId`, or same channel, outcome and moment.

- **`declined` and `skipped` are not for a reason they gave.** Before either, load `cases.md`: a reason for leaving is an objection with a next step; `declined` is for a no said after we addressed it, for a reason we cannot address, or for "do not contact me", and its note starts with which ("Closed: ...", or "Parked: no answer ..." when the touches ran out in silence). A line that closed somebody who never said no is taken out with `correct`.

- A note starts with what the board must say in the line itself, in under 70 characters and before the first full stop, semicolon or bracket: an email's subject or gist, who was in a meeting ("With both founders, Google Meet"), their answer in a few words. The board prints that first clause after "Email sent:", "Meeting:", "They replied:"; the rest opens under it. [owner, 2026-12-03]
- A commercial proposal sent is always logged, as `outcome: proposed` with `proposal` instead of `note`: `reference` (the document's own, when it has one), `amount`, `currency`, `per` (`once`, `month`, `first_month`), `scope` in a line or two. The book keeps the person in the board's proposal column, with the amount on the card, until they say no (`declined`) or 60 days pass. The document itself is never uploaded, attached or pasted anywhere: it stays in the mail that carried it. [owner, 2026-12-03]
- A past line that is wrong is put right, never logged again: `correct` = `line` (the id ending the line in `ask` with the person, `[line <id>]`) with `note` (what it says from now on) or `remove: true` (logged twice, or it never happened). Only to make the story true.
- The other founder's deal (his thread read in your founder's mailbox): `owner: "<his owner key>"` on `next` and on each `done` (the keys: the instance file, Founders; an unknown key is refused with `unknown_owner` and the list of keys under `fix.owners`). Without it the line is signed by whoever holds the connection.
- What matters is told to the team by the book's notifier, once (a reply, a meeting booked or held, a proposal, a no): post nothing yourself.

## A support request

Support is not sales. Somebody who asks for help (a question, a bug, a how-to, a cancel, a refund) is logged with `support`, never with `done`: `asked` (what they asked, one line), `channel`, `since` (when they asked, or when we answered), `waitingOn` (`us`: they wait for our answer; `them`: we answered), `severity` (`blocked`: they cannot work; `degraded`: something works badly; `question`), `kind` (`cancel`, `money` for a money claim of theirs, `bug`, `how_to`, ...: a kind a member decides waits under "Needs your decision" and blocks every `next` until a member's `decision` is logged, `cases.md`, Money claims), `owed: true` when we owe them a refund or a promise. To open it, `askedBy: "customer"` and `proof: {at, channel}` of their own message: what we noticed is never a request (`not_asked`), and a closed request opens again only by a message of theirs after the close (`closed`). Log it again each time it moves, with the same `asked`. When they write again while it already waits on us, log their message with `done` `replied`: the wait keeps running from their first unanswered message.

- Anybody with an open request leaves the to-do and the board for the Support tab until it is closed, however long it waits (`ask` with `lane: "support"` lists them). A verified customer (billing says they pay now and the product says a paid offer) is in its list; anybody else is in its second group, "customer unverified", the answer naming the proof that is missing. What you do for them meanwhile is logged with `done` as usual: the book files it under the request.
- Close it with `done`, `outcome: resolved`, and a `note` saying what was fixed; add `settled: true` when it carried `owed` and the refund is paid or the promise kept (without it the book lists it as `debt_unsettled` and the customer as a churn risk). `resolved` is for a support request only; without one open the book refuses with `no_request`. Resolved means they confirmed, or seven quiet days passed after a complete answer (`cases.md`, Support, which also gives each type its owner, its complete answer and its delay). Start `asked` with the type ("Billing: ...") and give `since` the real day.
- **Left as it is**: `done`, `outcome: let_be`, for a paying customer whose newest message is older than about two weeks and who waits for nothing due now (`cases.md`, A paying customer). It closes the request WITHOUT calling it resolved (never late, never a debt, no churn-risk card) and drops every next action of theirs, sales or support; the note says what was left and the day of their last message. Their next message reopens it (`closed` refuses an older one).
- **`support` records only what the customer asked**, in their words, with the day and channel of the message that proves it. An unused account, a promise found in a note: observations, never a request, a next action or a message; they go to the owner's list. Money we might owe (a double charge, a refund, a credit, an amount billing shows) is not looked for and not recorded at all, on no list; only the customer's own explicit ask opens it (`cases.md`, A request is what they asked). A promise is logged only when we wrote it to them: quote the day and the channel.
- What tells a customer may leave is logged with `signal`, under the kinds every book has: `call_missed_by_us` (they booked, we were not there), `complaint` (in their own words, quoted in `detail`), `usage_dropped_after_support`, `refund_asked`. One person is in one place: while their request is open they are in the Support tab only, their line tagged "Churn risk" once it has waited more than five working days on us, or asks for a cancel or a refund, or carries a debt of ours. Once it is closed, each signal left (and a late close, a debt not settled) puts them on the board under "Churn risk".
- The book's notifier tells the team "Customer in support" itself, once: post nothing yourself.

## Personal, not business

`personal` = `channel` (`all` for the whole person, or the one channel: `whatsapp`, `email`, `call`, `linkedin`), `off: true` to take it back, `because` (his words). Only with `by: "human"`, on the founder's own sentence; with `person`, alone in its call. Its lines leave the story (superseded), nothing is read or planned there again, and somebody wholly personal leaves the to-do and the board (`human-decisions.md`, Personal, not business). A `next` on a personal channel and a brief of somebody wholly personal are refused (`personal`).

## Several ids, one person

One person is one row, however many ids their channels give them. Each id is a `contact` point (`kind`, `value`, `source`, `seenAt`, `confidence`, `externalId`), and a person holds as many as were seen:

| Channel | The ids of one person | `kind` |
|---|---|---|
| WhatsApp | their number in E.164, and the hidden id their messages may come under instead (a LID: digits, `…@lid`) | `phone`, `whatsapp` |
| LinkedIn | the member-id address (`linkedin.com/in/ACoA…`, never changes) and the profile address they chose (can change) | `linkedin`, twice |
| Mail | every address they wrote from | `email` |

- Before a `lead` or a brief for somebody who looks new, `ask` with each id you hold (the number, the hidden id, both LinkedIn addresses, each email, the name). Found under any of them: it is that person; log the other ids on them as `contact`, never a second row.
- `sure` when the source holds the id under their own identity (their chat, a mail from their address, the member id of their own LinkedIn conversation); `likely` from strong context (a signature); `suggested` waits for the founder's yes and is never used before.
- A point never merges two people. An id somebody else already holds is shown (`heldBy`), and the founder decides. Conversations nobody in the book holds: `node reconcile.cjs` settles them (attach only when its rules and the model name the same person, else create, discard, or ask him), `--write` after he read the list.
- Two rows that are one person all the same: work the one with the reply, and name the other's key to the founder (`cold.md`, No duplicates).

## A refusal

`log` refuses with `{ok: false, error, message, fix}` and writes nothing. Act on `error`, never on the wording of `message`:

| `error` | Means | Do |
|---|---|---|
| `nobody` | no person under that key, email or LinkedIn address | `ask` with the name or the company; somebody new enters with `lead` (`sweep.md`, section 4) |
| `unknown_owner` | `owner` is no key of this book | use one of `fix.owners` |
| `no_line` | `correct.line` is no line of this person | read the person again: each line of `done` ends with its id |
| `proposal`, `correction` | the shape of a proposal line or a correction is wrong | as `message` says: `proposed` comes with `proposal` and no `note`; a correction gives `note` or `remove`, never both |
| `lead_id`, `who`, `nothing` | the call names nobody, or nothing to write | give `person` or `lead` (a lead alone is added to the book), or `people` for a list of up to 500 |
| `money`, `people` | an `amount` without its `currency`; `people` given with more than one `signal` | as `message` says. Any signal `kind` is kept; a payment is `kind: "payment"` with `amount` and `currency` |
| `no_register`, `register_parts` | the brief does not say how the person is written to, or `register` lacks one of its five lines (`fix.missing`) | read what was exchanged with them and write the lines (`brief.md`, the table); nothing exchanged: `unknown: never talked` and the default |
| `no_channels_read`, `channels_read`, `channel_missing` | the brief's `read` is absent, has a line of another shape (`fix.unreadable`), or leaves out a channel of the workspace (`fix.missing`, each with how to read it) | read the channel, or write `<channel>: not read, <why>`; never drop the line |
| `no_request` | `resolved` for a person with no support request open | log the request first with `support`, or use another outcome |
