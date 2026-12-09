# The assistant kit: the map

For a founder and for his assistant. What to do with a person is in `SKILL.md` and the files it routes to; setting it up is `INSTALL.md` (five steps, one script: `install.sh`); this file says what exists, where it lives and what has already gone wrong.

## The chain on one screen

```
WHO STARTS IT          THE KIT (this folder)                  THE ASSISTANT                     THE TOOLS (MCP)
launchd or cron,   --> run.sh                             --> omp, headless, behind the     --> the book   ask (read) · log (WRITES the book)
each hour                1 doctor, map, REVIEW (scripts)      guard (guard.ts: no send, no      gmail      search_threads · get_thread · list_drafts (read)
                         2 rules, briefs (scripts)            draft, no booking, no call)                  create_draft, send_draft: on his Go or his word only
the founder, in a        3 the session, ONLY for judgment                                       calcom     reads; bookings only on his go
session ------------->   4 the cards -> today.md (script)    a session he attends: same        call tool  call prep only
"who is due", "send it"  5 REVIEW again, the digest          tools, no guard, his word is
                                                             the go
```

Nothing reaches a customer except through `send_draft` on the founder's click (a dialog on his Mac, one click a mail), or his own hand in Gmail. Every act reaches the book without anybody remembering: the gmail tools log their own line; REVIEW finds, each hour, every mail sent or received and every booking, and logs what is missing (key: `externalId`, `gmail:<message id>` or `calcom:<booking uid>`). Somebody the book holds out gets no brief, no draft and no contact: the tools refuse, and every report names them.

| File | One job |
|---|---|
| `SKILL.md` | the index and the shared rules: hard limits, the three calls a person, which file when |
| `skills/crm-listen`, `skills/crm-brief`, `skills/crm-next-action` | the three skills an assistant installs, one a flow: a short `SKILL.md` each (what it does, its one command, what it reads and writes, its guard rules). `install.sh` puts beside each, in the assistant's skill folder, `kit`, a link to this folder. One copy of every script, no skill holds its own |
| `install.sh` | one member's install, run again at will: checks the tools, the book's address and his key (Keychain), `~/.gtmsync/instance.json`, the three skills linked into omp or Claude Code, both launchd jobs off, the doctor. `--dry` is a test; `--uninstall` takes it away |
| `record.md` | `next`, `done`, a proposal, a correction, a refusal's code; the quiet before a charge |
| `brief.md` | what a brief holds and how a person is researched |
| `followup.md` | which facts may become words, what a follow-up brings, when a case is closed |
| `act.md` | an email, a call, a meeting: how the act is done and logged |
| `human-decisions.md` | claims a person decides (money, legal and data, security, harm put on us, complaint, press, contract, partner, exception): logged and named, never answered alone |
| `sweep.md` | deals that live in the mailbox, the calendar or the phone |
| `cold.md` | who enters cold, duplicates, when a cold lead leaves |
| `playbook.md` | how each play is run |
| `agents.md`, `hourly.md` | the unattended run: its steps (scripts, and a session only for judgment), the one place that asks the founder anything (`today.md`, read to him in chat by his assistant), the report |
| `instance.md` (yours; `instances/example.md`, `instances/`) | one company's words: founders, offers, rules, cold sources, ICP. Its json beside it: what the company shares (`title`, `product`, `sells`, `buyerTest`, `book`, `timezone`, `inside_domains`, `blocked`, `caps`, `map`) and, under `members.<member>`, what is one member's own (`founder`, `alsoSigns`, `mailbox`, `signatures`; a channel set to `false`, or `map: null`, is not his to read). `names.cjs` gives each script the two merged for the member of this Mac |
| `INSTALL.md` | the five steps of a member's install, the stop switch, update, uninstall |
| `references/`, `quality.json` | why the rules exist; sources and their grades. Never loaded by an agent, except `references/expert-evidence.md` on a "why" |
| `run.sh`, `doctor.cjs`, `review.cjs`, `guard.ts`, `runs.py` | launcher, doctor, REVIEW, the tool-call guard, the run ledger |
| `brief.cjs`, `register.cjs` | the brief of one person, on use: raw messages read on every channel, the register counted (`register.cjs`), one model call, each quote checked against the message it names (`brief.md`); its copies: `<state>/brief/` |
| `brief-eval.cjs` | the brief's score on a gold set: register, last speaker, open asks found, unsupported quotes (`brief-gold.jsonl` in the state folder, never in git; three invented cases in `brief-gold.example.jsonl`) |
| `next.cjs`, `rules.json`, `lint.cjs`, `replay.cjs` | the next action of one person or of the day's due list: the agent's decision and the rule table as a second opinion, a disagreement asked once (`questions.json`); the draft checker; the owner's corrections replayed (`cases.jsonl` in the state folder, never in git; three invented ones in `cases.example.jsonl`); `next.test.cjs` |
| `fresh.cjs`, `history.cjs`, `reconcile.cjs`, `conversations.cjs`, `linkedin.cjs` | read on use for one person, moving each channel's checkpoint (`SKILL.md`, Hard limits); the past, once, checkpoints only (Commands, below); whose conversation nobody holds (`record.md`, Several ids, one person); the readers they share |
| `collect.cjs` | what is new on every channel since its checkpoint, one line per message (no text, no model) for whoever an exact key names; strangers of every channel to the to-confirm list, which `reconcile.cjs` settles (somebody our outreach wrote to, only once they answer). The notes Google Meet mails after a meeting (Gemini) are the `meeting` line of the meeting held, on the guest of the cal.com booking that carries its Meet link. A line is `collected`: it never closes a next action. Every 5 minutes under launchd (`run.sh collect-on`); `--dry`, `--plist`. `reconcile.cjs` also reads the strangers any tool's webhook left at the app's channels (the book's `lane: "channels"`), so there is one to-confirm path |
| `names.cjs` | every name in one place: the product's, its server and tools, state folder, schedule label (`KIT_*` variables first) |
| `mcp/gmail.cjs`, `mcp/book.cjs`, `mcp/oauth.py` | the mailbox server, the book's client with its outbox, the token helper |
| `check-secrets.cjs`, `.gitignore` | no token, client file or log ever enters git |

## Where state lives

| What | Where | Written by |
|---|---|---|
| people, lines done, next actions, briefs, signals | the book | `log` only; its connectors; the product's feed |
| MCP connections | the assistant's MCP config (`KIT_MCP_JSON`; found by itself for omp and Claude Code) | the founder |
| tokens | `KIT_TOKENS` (default `mcp/`, ignored by git): `gmail.json`, `calcom.json`, `<call tool server>.json` (mode 600, they refresh themselves), `gmail.client.json` (the Google OAuth client) | `mcp/oauth.py` |
| everything a run keeps | the state folder, `KIT_STATE` (default `~/.local/state/gtmsync/`) | below |

In the state folder: `findings.json` (REVIEW's last result) · `attempts.json` (tries per finding) · `not-sales.json` (addresses REVIEW skips) · `ledger.jsonl` (one line a person prepared) · `today.md`, `cards.json`, `questions.json`, `info.json` (the founder's cards, questions and read-only lines: what his assistant shows him in chat) · `arms.json` (the holdout's draws, by person and month: what `next.cjs --results` counts) · `planned.json` (how far the rules read the collector's lines) · `inbound.json` (the inbound step's watermark per source, copied into the run's ledger line) · `runs.jsonl` (one line a run) · `issues.jsonl` (what a run found broken in its setup, `next.cjs --issue`; open until the founder closes it, `--issue '{"close":"<id>"}'`) · `omp-sessions/` (the hourly sessions' transcripts, kept out of the desktop's session list) · `reports/` and `report-latest.txt` · `doctor-latest.json` · `outbox.jsonl` (logs the book did not take; absent when empty) · `sends.jsonl`, `drafts.jsonl` (what the gmail tools sent and drafted, with the founder's words and the fact check) · `guard.log` (refused calls) · `logs/` · `STOP` (present = no run) · `lock/`.

## Names

| Variable | Default | Is |
|---|---|---|
| `KIT_NAME` | the name in `packages/rules/src/product.ts` | the product's name, when the kit is copied away from the repo |
| `KIT_SERVER`, `KIT_ASK`, `KIT_LOG` | `supacrm`, `supacrm_ask`, `supacrm_log` | the book's MCP server key and its two tools |
| `KIT_STATE` | `~/.local/state/gtmsync` | everything a run keeps |
| `KIT_PROFILE` | none | the founder's omp profile; the launchd label is `ai.gtmsync.hourly[-<profile>]` |
| `KIT_MCP_JSON` | omp's config, else Claude Code's | where the book's url and bearer are read |
| `KIT_TOKENS` | `kit/mcp/` (ignored by git) | the OAuth token files |
| `KIT_INSTANCE` | the local file's `instance` | the instance json; its `.md` is read beside it |
| `KIT_TZ` | the instance's `timezone` | the days and hours of the run |
| `KIT_RUN_TIME`, `KIT_LEAD_MODEL`, `KIT_NOTE` | 25m, …, none | caps and switches of a run |
| `KIT_MEMBER` | the local file's `member` | whose machine this is, as the book names its owners |
| `KIT_BOOK_KEY` | the Keychain (service: the product's name, account `KIT_BOOK_KEY`) | the member's own key of the book. In the environment: a test only, and the doctor says so |
| `KIT_LOCAL` | `~/.gtmsync/instance.json` | the member's local settings, never in git, no secret. `install.sh` writes `workspace`, `member`, `book` (the book's address: the scripts then reach it with the Keychain's key, whatever the MCP config says), `instance`, `tokens`, `assistant`, `servers` (an http server the scripts call, read before the MCP config: cal.com) and `installed` (what an uninstall takes away). By hand: `whatsapp: { store }` (the bridge's store folder, when the MCP config names no `whatsapp` server); `callTool: { mcp, prep, url }`, the call tool's server key, its prep tool and its MCP url (none: no call prep; its calls are read from the book, which takes them itself); and `profile`, `instance`, `tokens`, read when `KIT_PROFILE`, `KIT_INSTANCE` or `KIT_TOKENS` is not set |

The prose calls the two tools `ask` and `log`; the launcher's first message gives the session their real names.

## What must not change

The limits a founder trusts: nothing is sent by a run, an email leaves only on the founder's Go for that one card; a first message to
somebody new, a call, a LinkedIn message are never the assistant's; `send_draft` refuses a recipient the book does
not hold; every sent mail is logged with `externalId gmail:<id>`; a failed log waits in the outbox and is replayed;
5 people a run, 20 a day, 25 minutes a run. The book's refusal codes (`error`: `nobody`, `unknown_owner`…) are
read by code, never their words: the table is `record.md`.

## Commands

`run.sh <word>`: `doctor` · `review` · `dry` · `live` · `dry "<person>"` · `status` · `digest` · `install` (writes both launchd jobs, off) · `enable` · `disable` (the hourly run and the collector, together). The collector alone: `collect-on` · `collect-off` (collect.cjs every 5 minutes under launchd). The past, once (every direct WhatsApp chat, 12 months of the mailbox; checkpoints only, a second run writes nothing): `node history.cjs`, then `--write`. By hand after a review: `node review.cjs skip <address|@domain> "<why>"`. Checks: `node --test guard.test.ts mcp/gmail.test.cjs`, `node check-secrets.cjs`.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| A mailbox search returns nothing from outside senders, or `omittedContent` / `DATA_PROTECTION_POLICY` | Google's remote Gmail MCP withholds every thread with an outside sender from a client without form elicitation | use the local `gmail` server only (`mcp/gmail.cjs`); the doctor's line "gmail reads outside mail" proves it |
| A send answers `SENT BUT NOT LOGGED` | the book did not answer | nothing: the line is in `outbox.jsonl` and leaves at the next gmail call or run; the doctor is red while a line waits that the book did not answer for, and warns with the refusal for a line the book refuses as written (never sent again as it is: log it by hand, delete its line) |
| A draft is refused "signature must be one of: none" | the instance json holds no `signatures` for this member (`members.<member>.signatures`) | `INSTALL.md`, step 3 |
| REVIEW keeps naming an accountant or a supplier | they are a recipient like any other | `node review.cjs skip <address> "<why>"` |
| The doctor says "book health" answers 404 or 405 | the book's host does not serve `GET /health` yet | a warning only: the run goes on |
| The assistant app's own scheduler misses runs | it fires only while the app is open | launchd or cron and `run.sh` |

Failures met on one company's data: its instance file.
