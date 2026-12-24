# The hour: what is left to the session

Everything a script can do, a script did before you start (`agents.md`): the collector wrote what happened on every channel, the doctor and REVIEW ran, the rules planned what each new line calls for when no judgment is needed (`next.cjs --plan`: a meeting booked is the call on its day, a followed member's meeting is his follow line, a message sent by hand is the check of its answer), and every missing or moved brief was written (`brief.cjs`). After you, `next.cjs --due` prepares each founder's cards and keeps them in `today.md`, which his own assistant reads to him in chat, and the launcher writes the run's report.

The session exists for three things only, and the launcher's first message says which of them this hour holds. With none of them there is no session at all.

1. **A finding no rule settles** (`findings.json`, `fixBy: steward`).
2. **A reply to read** (the lines starting `REPLIED` in the run's `.plan` file).
3. **The day's sweep** (first run of the day): `sweep.md` in full.

It contacts nobody, drafts nothing, sends nothing. It writes no report, no `today.md`, no file for the founder.

Something broken in the setup (a tool failed, a channel cannot be read, a file or a credential is missing, a result cannot be true): `node <kit>/next.cjs --issue '{"what":"<one sentence>","tool":"<tool, file or channel>","error":"<its message>"}'`, once, in both modes, then go on with what still works. It heads `today.md` and the run's report until the founder fixes it. A refusal of the guard is no issue.

## Dry mode

Reads only: no `log`, no `--ask`, no `--info` that writes (both take `--dry`). Your first call is the shell command `echo KIT_GUARD_SELFTEST`: the guard must refuse it. If it prints, stop and end with "guard not loaded". A call the guard refuses is final: do not look for another way.

## What the guard lets through (both modes)

A session reads strangers' mail, so `guard.ts` lets through only what is listed there; do not try another way round a refusal.

- MCP tools: called directly, or as `mcp__…` commands in bash. No `eval`, `ctx_execute`, `python` or `curl`: to loop, use a bash `for`; to read JSON, `jq`.
- bash: `cd` (full path), `cat head tail cut wc ls sort uniq tr grep sed awk jq date echo printf sleep wait timeout`, `node <kit>/<script>` (`brief`, `fresh`, `history`, `review`, `next`), and only your own variables.
- Files: read the state folder, the kit, the instance's folder. Written: `inbound.json`, `ledger.jsonl`, `report-latest.txt`, `sweep-latest.txt`, `ask.md` of the state folder, or `/tmp/<name>.json`.
- No web page and no web search.

## 1. A finding no rule settles

One read of the to-do first: `ask` with no argument. Then each finding with `fixBy: steward`, high first, five people at most a run. Its `how` names the file to load.

| Kind | What you decide |
|---|---|
| `unknown_recipient`, `booking_by_unknown`, `unknown_sender`, `reply_from_unknown_address` | who this is: somebody the book holds under another address gets the line there; a deal enters as the founder's lead with its dated story and a `next` (`sweep.md`, sections 2 to 5); anything else: `node review.cjs skip <address> "<why>"` |
| `no_next_action`, `open_proposal_without_next_step` | the `next` their story calls for (`record.md`; a proposal: `sweep.md`, section 5) |
| `late_without_a_reason`, `booking_cancelled` | replace `next` with what is true now. The reason to act has gone (they paid, they left, the deadline passed): say so in the new `next`. Never `done` skipped unless the founder already said to drop them |

- A run reaches no web: somebody who needs outside research is named in the report, for the founder. One `task` subagent a person only when their threads are too long to read here; otherwise fix it yourself. A subagent never starts a subagent and never touches a second person. Check its answer before it counts: the next action is due before the deadline, no offer without `stillOpen: yes`.
- A brief is never written by hand: `node <kit>/brief.cjs <key>`.
- Append one line a person to `ledger.jsonl` (live only): `{"day","at","key","finding","result":"prepared|failed","next":"<channel> <due>"}`. A `failed` line adds one to the finding's count in `attempts.json`; REVIEW gives a finding tried twice to the founder.
- The quiet before a first charge (`record.md`): never planned as late; a `next` that names the charge is replaced as that section says.

## 2. A reply to read

For each `REPLIED` line: read what they wrote (`node <kit>/fresh.cjs <key>`, then their brief, already written this run), then `next` as their answer calls for (`sweep.md`, section 5; `cases.md` for a reason, a cancel, a price). An out-of-office or a bounce that slipped through is corrected (`correct`, `remove: true`). A cancellation (`cancelled` in the line): replace a `next` that names the meeting with what is true now.

## 3. The founder: one place, `today.md`

You never write to him in a file. What he must decide, do or know reaches `today.md` through `next.cjs`, and his assistant reads it to him in chat:

| It is | You run | He sees |
|---|---|---|
| a decision only he can take (two ways to go, both defensible; money, law, a complaint, an exception: `human-decisions.md`) | `node <kit>/next.cjs --ask '{"person":"<key>","question":"<one sentence>","a":{"decision":"MESSAGE","channel":"email","due":"YYYY-MM-DD","what":"<one sentence>"},"b":{"decision":"CLOSE","what":"<one sentence>"},"evidence":["<a dated fact>"]}'` | a question card, A or B |
| a fact he should know and has nothing to do about (a call held, what a reply said, a line corrected) | `node <kit>/next.cjs --info '{"person":"<key>","line":"<one plain sentence>"}'` | a line under "For information" |
| a text for somebody, a call to make, something he did or did not do | nothing: plan the `next`; the card is prepared after you | an email card (his go in chat), a LinkedIn or WhatsApp card (he says it left), a call card (what was said) |

Decisions: MESSAGE, CALL, WAIT, LET_BE, CLOSE. One question a person, asked once: it stands until he answers or something happens with them. Three questions a run at most; the rest waits for the next hour.

## A followed member's side

The to-do answers `followed` when the team only follows a member (the instance file, `members.<member>.follow`). His people are on no to-do, in no count and under no finding. For them: no brief ordered for an action, no `next` of ours, no `--ask`, no `--info`, and nothing that tells the founder to ask him anything. Their follow line is the rules' (`next.cjs --plan`); nothing is prepared for them.

## End

One line, 200 characters at most, of what you settled: "2 findings fixed (Jane Doe: next email 9 Dec; acme.io skipped), 1 reply planned, 1 question asked." It is the report's `Session:` line. Then stop: no second pass, no waiting.
