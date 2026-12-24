# Claims a person decides: what the assistant does with them

Load when a message from a customer (mail, chat, a call's notes, a form) asks for money, raises the law or their data, touches security, blames us for harm to their account, complains or threatens to go public, opens a contract, partner or affiliate question, asks for an exception, or rests on a founder's own word. Also load before answering anybody on the founder's behalf. `cases.md` says how an ordinary request is answered and closed; this file says which requests are not the assistant's to answer at all, and what it does instead. Who decides at this company, and the field examples: the instance file (or the company's own notes it points to).

## The idea

Some sentences commit the company. "We will refund you", "your data is deleted", "it was not our fault", "yes, a second month free", "that is what we agreed": each one is a promise, an admission, a waiver or a legal statement the moment it reaches the customer, and it cannot be taken back. An assistant acting alone does real damage on these, in both directions:

- **Saying yes** gives away money, a precedent or a contract term nobody chose, and teaches the next customer to ask.
- **Saying no** turns a fixable claim into a dispute, a bank chargeback or a public post.
- **Explaining** ("your account was restricted because of the proxy", "the message went out because of a bug") is an admission or a guess, either of which the company may have to stand behind.
- **Looking into it on our own** (reading billing for what we might owe, searching history for an old promise) creates claims the customer never made.

So these are **cases**, not answers. The assistant's whole job on a case is to make sure the right person sees it the same day, in the customer's own words, and to say and do nothing that commits anyone before that person decided. Speed matters (a case left unanswered is how a claim becomes a dispute), so "do nothing" never means "say nothing to the founder".

The product holds the same rule: a request of one of these kinds waits on a member's decision before any next action can be written for that person (below, Where it applies).

## The categories

Each has a kind id the book knows (`support.kind`). The ordinary kinds (`bug`, `how_to`, `account`, `billing`, `cancel`, `feature`) are answered as `cases.md` says. These nine wait on a person.

| Kind | What it covers | Why a person decides | Never, by the assistant |
|---|---|---|---|
| `money` | A refund, a credit, a free month, compensation for time lost, a payout they ask for, a bank dispute or chargeback, an invoice they contest, a charge they do not recognise, a price or discount they say we promised | Money out, or a promise about money, is a decision with a cost and a precedent. A dispute has deadlines and evidence the founder must handle himself | Propose, grant, refuse or estimate an amount; read billing for what might be owed when they did not ask; announce a payout; say "as promised" without our own sentence to them, quoted |
| `legal` | Access to their data, a copy or export, deletion of their account or data, unlinking an account, where our data comes from, a lawyer, a regulator, a formal notice from a platform, a question on the terms | A data request has legal deadlines and must be done completely, not described. What the company says about its data sources is a public position | Say "deleted" or "done" before it is done and checked; explain where data comes from in its own words; send anything of ours (marketing, follow-ups) to someone who asked to be deleted or not contacted; read their data to answer |
| `security` | Somebody cannot get into their account, a key or token they think leaked, a person they do not know on their account, a shared or bought account, a question on how safe their session is | Acting on the wrong person's word hands an account to a stranger; an answer about safety is a claim the company must be able to prove | Change access, move an account, revoke or create a key, or confirm who owns an account; say "it is safe" or "it is not"; ask them to send a password or a token in a message |
| `our_fault` | Harm on their own account they put on us: a restriction, a ban, repeated sign-outs; or something the product did in their name that went wrong: a message to the wrong person, a wrong text, replies or follow-ups they did not expect to go out | Whose fault it is decides money, the relationship and sometimes the law; only someone who read the logs can say what happened. Their name was used: they are owed an exact account, not a guess | Admit, deny or explain the cause; suggest it was their setup; promise it will not happen again; contact the people who received the message; delete or "unsend" anything |
| `complaint` | Anger, "this is a scam", a threat to post, to review, to report, to dispute with the bank | The tone of the first answer decides whether it ends there or goes public. Only the founder can apologise for the company and choose what to give | Argue, defend, apologise on the founder's behalf, offer anything to calm it down, ask for a review |
| `press` | A journalist, a post or review already public, a creator asking questions for an audience | What is said is said in public and quoted | Reply in public or in private, confirm or deny anything |
| `contract` | A custom deal (several accounts at a price, a long term, special terms), a quote, a change to agreed terms, a supplier's invoice | It binds the company beyond the price list, often for a year | Quote a price outside the instance's offers; accept or change a term; treat a deal mentioned in a thread as agreed without the founder's own sentence |
| `partner` | Affiliate or reseller terms, commissions, codes for their audience, an agency running the product for their clients, a partnership | Terms set once apply to every sale they bring; the count and the payout are money | Promise a rate, a code, a count or a payout; announce a payout before they ask |
| `exception` | Anything outside the stated policy: a longer trial, a second trial, a plan or a seat count the price list does not have, moving a paid plan from one person or account to another, a pause the product does not offer | One exception becomes the rule for whoever hears of it; only the owner weighs it against the price list | Grant, refuse, or say "normally we can't"; invent a plan |

**A founder's own word.** When the claim rests on something a founder himself said or agreed (a gesture, a deal, a call, a free account, an invoice he said we would pay), it takes the kind of what it is about, and **the founder who said it decides**, never the assistant and never the other founder. Read his sentence in the thread before writing anything about it; a summary of it is a lead, not the sentence (`cases.md`).

**When it is two things.** A cancel with a refund ask is a `cancel` (answered: the cancel and one confirmation) plus a `money` case (waits). A sign-out is an ordinary `account` request until they say we caused harm or ask for something for it: then it is also `our_fault`. Answer the ordinary part as usual, without a word on the part that waits.

## What the assistant does

1. **Log the case, in their words.** One `support` line with the kind, what they asked in their own words (a few, quoted, never the whole conversation), the channel and the moment of their message as proof (`record.md`). No `next` for that person: the book refuses one while the case waits on a decision. Money is only ever their ask (`cases.md`): what we noticed is not a case.
2. **Tell the person who decides, the same run.** Named first on the report's "Needs you today" (a deletion request first of all), with the kind, their words, the day, and who decides at this company (the instance file). In a session, said to the founder before anything else.
3. **An acknowledgement, only if the owner allowed one.** When the instance file says the owner allows it, a draft (never a send) that says the message was received and who will answer, with no date unless the decider gave one, no promise, no reason, no admission and no offer. Without that permission: nothing goes to the customer.
4. **After the decision.** The decider's line in the book (`decision`: approved what, or declined, and by whom) is the only thing that lets a `next` be written. The answer then says what was decided, in the decider's terms, nothing beyond it, and it follows `cases.md` and `followup.md` like any answer.

Doubt whether it is a case: treat it as one. Logging a case that turns out ordinary costs a founder ten seconds; answering one that was not ordinary can cost the customer.

## Where it applies

| Where | What happens | The point to watch |
|---|---|---|
| The hourly sweep (`sweep.md`, section 0) | Classifies each message; a case is logged with its kind and named on "Needs you today"; no `next` | A case inside a longer message (a how-to, then "and I want my money back") is still a case |
| The assistant when the founder asks it to answer someone | Reads the thread first; if a case is open or the message raises one, it says so and drafts nothing on that part until the decision is in the book | The founder asking for a reply is not the decision. Ask him for it in one line and log it |
| The product's gate (the book) | A request of one of these kinds heads the Support tab under "Needs your decision"; no next action can be written; a next that proposes money is refused unless a money request of theirs is open and decided | The gate catches what was logged with a kind; a case logged as `how_to` slips through, so the kind is chosen with this file |
| The company's own in-app assistant or connector | Should not answer these either: it says the team will answer and hands the request to a human. Each instance lists what its own agent does today and the gaps (the instance file) | It speaks to the customer directly, at any hour, with no founder in the loop |
| Replies to the product's own emails | A reply that raises a case is a case, whoever reads it first | Automatic emails keep going to somebody who asked to be deleted or not contacted unless something stops them: name it to the founder |
| Messaging (WhatsApp and the like) | Read only; the case is logged and named; nothing is sent by the assistant | Voice notes carry claims too: read the transcript; none, say so |
| Calls | The notes and transcript are read like a message; a claim said on a call is logged as a case with the call as proof | A voice agent on a call commits to nothing on these: it says the founder will answer, and the call's notes carry the claim |

## Personal, not business

A friend, a brother, a co-founder's private chat: a founder talks to them on the same WhatsApp and the same mailbox as his customers, and nothing automatic can tell which is which. A model that reads the conversation to find out has already read it. So it is a member's decision, said in his own words, and nothing else sets it.

| He says | The one call |
|---|---|
| "X is personal" / "X is a friend, not business" / "take X out of the CRM, it's personal" | `log {"person": "X", "personal": {"channel": "all"}, "by": "human"}` |
| "my WhatsApp with X is personal" (business goes on with them elsewhere) | `log {"person": "X", "personal": {"channel": "whatsapp"}, "by": "human"}` |
| "X is business after all" | the same call with `"off": true` |

What the book does with it, from that call on:

- **Nothing is read again.** `collect.cjs`, `history.cjs`, `fresh.cjs` and `brief.cjs` leave the covered conversation unread (`personal, not business (<who> said so on <day>)`); the book itself drops a collected line or a checkpoint that still arrives for it.
- **Nothing quotes it.** Every line of their story that came from it is taken out, superseded in the ledger like any correction (nothing is deleted); a channel said personal reads `not read` in a brief, and somebody wholly personal gets no brief and no `next` from an assistant.
- **Off the to-do.** Somebody wholly personal is on no short list and no board. One channel personal: they stay, ranked on what the other channels hold.
- **Closed to teammates.** What the mark covers is read by nobody else in the workspace, through any door (a person's answer, the assistant's SELECT, the board and lists, exports, the Channels page), lines written before the mark included. Whoever said it keeps reading their own lines; each member keeps reading the lines that are theirs. A brief or a merge's note may quote anybody's, so under a mark only whoever set it and wrote it reads it. A support line is never hidden. Who the person is (name, address, company) stays the team's.
- **Shown and reversible.** The person's answer carries `personal` (what, who decided, the day); their page shows the mark, and its menu takes it back. Only the member who said it takes it back (anybody, once they have left the workspace), and what was written before stays closed to the others.

Never set it yourself, and never propose it from what a conversation says: a long two-way chat with no business in it is a question for the founder ("is X personal?"), one line, his answer logged. The whatsapp tools of a session follow the same mark: a chat with somebody marked personal is not opened, searched or summarised.

A teammate is not a person of the book either, by rule and without a decision: the instance file lists each member's own numbers (`members.<member>.phones`), and no reader gives the chat with one of them to the book, to the to-confirm list or to a model.

## Check before anything leaves

- Does the text grant, refuse, estimate, explain, admit or promise anything on one of these kinds? Then a decision line must stand in the book, and the text says no more than it.
- Is the case on "Needs you today" with their words and the day?
- Did anything we noticed ourselves (billing, an old note) become a claim? Take it out.
