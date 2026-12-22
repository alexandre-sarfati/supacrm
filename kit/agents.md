# The hourly run: scripts, one session when judgment is needed, one place for the founder

A run is started by a clock or by the founder, never by another run: `run.sh` (launchd, each hour, Monday to Saturday 08:00 to 19:00 in the instance's time zone). It is a chain of scripts. A model session runs only for what needs judgment (`hourly.md`); a quiet hour has none. [owner, 2026-12-07: "move every step a script can do out of the prompt"]

The split is the one Claude Ship uses on a pull request: one finds, one fixes, and the last step stays with the human. [method, T2: code.claude.com/docs/en/claude-ship, read 2026-12-03] Here the last step is the send, the call and the booking, and the human takes it in one place: `today.md`, which his own assistant reads to him in chat. The brief and the next action are this local layer, on his Mac; the book only keeps the people and their lines.

| Step | Is | Does | Never |
|---|---|---|---|
| 0. Doctor | `doctor.cjs` | every link of the chain, `OK`, `WARN` or `RED` with the exact fix; red stops the run before it reads or writes | |
| 1. Map | `map.cjs`, the day's first run | the market map's buyers as cold leads and signals | |
| 1b. Personas | `persona.cjs`, the day's first run | a persona (a card of the instance's `cards`, or `none`) for whoever the book holds without one: rules, then a model; written only in the cells `personaFill.write` lists (measured at 0.9 or more on a held-out key); the unknown and why in `persona-last.json` | touches a persona the book holds, writes `unknown` |
| 1c. Photos | `avatars.cjs`, started beside the day's first run | a small copy (128 px) of the profile photo of whoever has a LinkedIn address and no photo in the book, or `none` when their profile shows none, and with it what the same profile says of them (headline as `role`, current company, country) where the book holds none: from the account's own BeReach contacts first (free), then BeReach's public profile read (one credit a person, 300 people a run at most, never through a LinkedIn account); the count in `avatars-last.json` | writes a LinkedIn image address (it expires), asks twice for somebody settled, contacts anybody |
| 2. REVIEW | `review.cjs` | compares Gmail and cal.com with the book, counts the invariants, writes `findings.json` | writes to the book |
| 3. Rules | `next.cjs --plan` | what each line the collector wrote calls for, when a rule decides it: a meeting booked, a followed member's meeting, a message sent by hand | decides what a reply means |
| 4. Briefs | `brief.cjs` | the brief of whoever is on the short list without one, and of whoever a new line is about | |
| 5. Session | omp, headless, behind `guard.ts`; only when needed | `hourly.md`: a finding no rule settles, a reply to read, the day's sweep | sends, drafts, dials, books, writes a file for the founder |
| 6. Cards | `next.cjs --due --owner all` | each founder's due list: cards, questions, read-only lines, kept in `today.md` | sends: an email leaves on his go, given in chat (`next.cjs --go`) |
| 7. Digest | `runs.py report` | the run's report, 6 short lines at most | |

The lines of what happened (a mail sent by hand, a reply, a booking) are the collector's (`collect.cjs`, every 5 minutes, outside the run).

## One place for the founder: `today.md`

Nothing else asks him anything: no `ask.md`, no approvals file, no switch to turn on. [owner, 2026-12-07] His assistant reads `today.md` to him in chat; he answers there, and the assistant runs the command.

| What waits for him | In `today.md` | He says, in chat |
|---|---|---|
| a text ready for somebody, by email | an email card with its text | go (`next.cjs --go "<his words>"`: drafted and sent from his mailbox now), or what to change |
| a text for LinkedIn or WhatsApp, and whether it left | a card with its text | that it left (`next.cjs --left <person>`) |
| a call to make, and whether it was held | a call card | what was said |
| a decision (the two deciders differ, or the session asks: `next.cjs --ask`) | a question | A, B or his own decision (`next.cjs --answer`), then the text it gives waits for his `--approve` or his go |
| who a stranger is (the reconcile could not settle it) | a "Who is this" question | A or B (`next.cjs --answer "<handle> A"`) |
| a fact to know (the session's `next.cjs --info`; a finding only he can settle) | a line under "For information" | nothing |

A followed member gets no list: nothing is prepared for his people.

What the cards add is counted on the same Mac: 1 in 5 of the people due is withheld by person and month (`arms.json` in the state folder), and `node next.cjs --results` compares answers within 14 days and meetings within 21, week by week.

The order: calls and deals first, then the replies owed, then the cold ones. The same list is `today.md` in the state folder, which is what an assistant reads when he asks what is on his plate (`node next.cjs --due --dry`, or the file).

Nothing is sent by a run, ever: there is no switch that lets a send through. An email leaves on his Go for that one card; a LinkedIn or WhatsApp message, a call and a booking are his own hand.

## Mode

- `dry`: reads only. Nothing is logged or kept; the report is the one file written. Use it after any change to these files.
- `live`: briefs, next actions, cards and questions are written.

`guard.ts` holds the session outside the model: a refused call does not run and is listed in `guard.log`. You are the run only when your first message says "Unattended run". In a session the founder attends, "run the hour" means: start `run.sh dry` or `live` from the shell and read him its report.

## REVIEW's findings

Each finding: `id`, `severity`, `kind`, `person`, `who`, `detail`, `fixBy` (`collector`, `steward`, `founder`), `how`, `attempts`, `status`. A finding tried twice without success comes back with `fixBy: founder`.

| Severity | Kind | Means | Settled by |
|---|---|---|---|
| high | `send_without_line`, `reply_without_line`, `booking_without_line` | it happened, the book has no line | the collector, at its next pass. It starts as far back as REVIEW looks (96 hours); still a finding an hour later: `run.sh doctor`, collector, or one `node collect.cjs --backfill <days>` |
| high | `unknown_recipient`, `booking_by_unknown` | the founder wrote to, or was booked by, somebody the book does not hold | the session |
| high | `open_proposal_without_next_step`, `outbox_not_empty` | a deal nobody will chase; a log the book did not take | the session; the collector's next pass |
| medium | `no_brief` | on the short list with no brief | `brief.cjs`, step 4 |
| medium | `no_next_action`, `late_without_a_reason`, `booking_cancelled` | a plan is missing or no longer true | the rules when a collected line explains it, else the session |
| medium | `meeting_outcome_unknown`, `draft_unchecked` | only the founder knows, or it is his to do | `today.md`: what was said on the call card, else a read-only line |
| medium, low | `reply_from_unknown_address`, `unknown_sender` | somebody the book does not hold wrote | the session |

Skipped by rule, never a finding: mail between the founders, robots and vendors' sending addresses, automatic replies, lists, and every address in `not-sales.json` (`review.cjs skip <address|@domain> "<why>"`).

The invariants, counted at every review (the chain's reliability score is the number broken):

1. every send, reply and booking has its line;
2. every person on the short list has a brief;
3. every person on the short list has a dated next action;
4. every open proposal has a next step;
5. no next action more than 2 days past its due day, unless the founder has them on today's cards;
6. every draft waiting in Gmail for an outside person has a recorded fact check;
7. no row owned by nobody.

A followed member's people are in none of these counts.

## Limits

| Limit | Value | Held by |
|---|---|---|
| attempts at one finding | 2, then it is the founder's | `attempts.json`, REVIEW |
| people the session works a run | 5 | `hourly.md` |
| questions the session asks a run | 3 | `hourly.md` |
| cards a founder a day | his cap | the book (`dailyCap`), `next.cjs` |
| length of a session | 25 minutes | `omp --max-time` |
| length of the cards step | 10 minutes | `next.cjs` |
| runs at once | 1 | a lock folder |
| paid reads | none unattended | the guard knows no paid tool |
| a broken setup (a tool failed, a channel not read, a file or key missing, a result that cannot be true) | reported by the session (`next.cjs --issue`), never worked around in silence; closed by the founder once fixed | `issues.jsonl`: the top of `today.md`, the report's `Broken:` line, the digest |
| tries at the day's sweep | 3: a live sweep that leaves `inbound.json` unwritten is `missed` (the report's `Broken:` line, an issue) and done again by the next run | `run.sh`, the ledger row's `sweep` |
| stays with the human | every send, call and booking; whether a meeting was held | the guard; `today.md` |

## The report

`report-latest.txt`, written at every run by the launcher, session or not, 6 short lines at most:

```
Monday 7 December, 16:00, live run, 95 s; no session needed.
New: Jane Doe: email replied 2026-12-07; map: 2 new leads, 1 signals.
Prepared: 1 next action by rule; 2 briefs; alexandre: 3 cards, 1 question, 1 to know. All in today.md.
Session: 1 reply planned (Jane Doe: call 9 Dec).
Broken: nothing.
```

(The example is an illustration; the `Session:` line is there only when a session ran.) Who, what text, which question: `today.md`. The launcher then appends one line to the run ledger, `runs.jsonl`: time, mode, exit, the doctor's result, findings, fixed, open, waiting in `today.md`, invariants broken.

## Running it

- State folder: `KIT_STATE`, by default `~/.local/state/gtmsync/`; what each file is: `README.md`, Where state lives.
- `run.sh doctor` · `review` · `dry` · `live` · `dry "<name, email or key>"` (one person now: their brief and their card, no session) · `status` · `digest` (the week in 5 lines).
- `run.sh enable`: the hourly live runs and the collector start. `disable`, or an empty file named `STOP` in the state folder: they stop. Both are the founder's (`SKILL.md`, Hard limits).
- Why launchd and a headless session, not omp's scheduled tasks: a scheduled task set to read-only is refused every MCP tool and has no shell; and it only fires while the omp app is open. [fact, 2026-12-03: 15 runs missed, one blocked on an MCP read]
- What the model costs is never counted, capped or reported: the accounts are subscriptions. [owner, 2026-12-07]
- Measured on 7 Dec 2026, one dry run, same hour: before the split 90 s with a session of 10 steps that wrote the whole report; after it 87 s with 3 briefs written by script and a session of 5 steps (13 s) for the findings left; an hour with nothing to judge runs no session.
