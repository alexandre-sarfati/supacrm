---
name: crm-next-action
description: "Use when the founder asks who is due today, what is on his plate or what waits for him, what to do next with a lead or customer, to prepare or check a follow-up draft, or answers a question, approves a text or says go (send it): next.cjs, rules.json, lint.cjs, replay.cjs, today.md read in chat, the holdout's results (--results). Not for reading what was exchanged (crm-brief) or syncing channels (crm-listen)"
---

# Next action: who is due, and what to do

Use this skill for the day's list and for one person's next step. Two deciders answer: the agent, and a fixed rule table (`kit/rules.json`) as a second opinion. They agree: the decision stands and its draft is prepared. They differ: one question for the founder, with both options; nothing is drafted on a guess.

Run every command from this skill's folder; `kit/` there is the shared kit (one copy for the three skills). The shared rules are `kit/SKILL.md`, Hard limits: read them before the first write of a session.

## The one command

```bash
node kit/next.cjs --due --dry        # today's due list of this founder, his daily cap first; nothing written
node kit/next.cjs --due              # the same, kept in today.md, which you read to him in chat
node kit/next.cjs "<person>" [--dry] # one person: the card, or the question
```

"What is on my plate" is that list and nothing else: the cards in their order (calls and deals, then the replies owed, then the cold ones), each question with its A and B, then the lines under "For information". It is the list of `today.md`; there is no other file of things waiting for him. The brief and the next action are his assistant's local layer: the book keeps the people and their lines, nothing more.

Then only on the founder's own words, never yours:

| He says | Command |
|---|---|
| A, B or a decision on a question | `node kit/next.cjs --answer "<person or number> <A, B or a decision>"` |
| a text is right as it is | `node kit/next.cjs --approve "<person or number>"` |
| go, for the cards he names | `node kit/next.cjs --go "<his words>"` |
| a LinkedIn or WhatsApp text left from his phone | `node kit/next.cjs --left "<person>"` |
| A or B on a "Who is this" question | `node kit/next.cjs --answer "<handle> A"` |
| what the cards add | `node kit/next.cjs --results` (read only: people drawn, answered within 14 days, booked within 21, card against withheld, week by week) |

A draft is shown only once `kit/lint.cjs` passes it. A rule or the kit's prose changes only when `node kit/replay.cjs` (his past corrections, replayed) does not get worse.

## Reads and writes

| | |
|---|---|
| Reads | the book's to-do (`ask`), the person's brief and lines, `kit/rules.json`, the instance file (offers, caps, signatures), his voice file |
| Writes to the book | the next action (`next`), a close or a "leave them" he decided, on his go, the sent line |
| Writes on this Mac | the state folder's `today.md`, `cards.json`, `questions.json`, `arms.json` (the holdout's draws: 1 in 5 of the people due, by person and month, gets no card) |
| Writes to his mailbox | on his go only: one draft, then that draft sent (`create_draft`, `send_draft`), which log their own line |

## Guard rules

- Never sends without a go. One go covers one text to one person, for 48 hours; an edited text needs a new go. `send_draft` refuses a go older than that, and a text they wrote after. `--go` takes his words, word for word.
- A first message to somebody new, a call and a LinkedIn message are his to do; the card prepares them.
- No paid lookup: never find a phone number or an email to make an action possible.
- Withheld by the day's draw: no card, no draft, no contact. Say who.
- His daily cap comes first: what is over it waits for tomorrow, it is not squeezed in.
- Close nobody for the reason they gave; money, law, a complaint or an exception wait on a person (`kit/human-decisions.md`).
- No message without the person's `register`: run `crm-brief` first when it reads `none`.

## Check

`--due --dry` ends with the list: one line a person, then the texts waiting for his go, then each question's two options. Every send shows `crm.logged: yes`; one that says SENT BUT NOT LOGGED is told to the founder.

Related: `crm-brief` (before any message), `crm-listen` (when the book looks behind).
