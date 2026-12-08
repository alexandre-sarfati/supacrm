# Production trial, night of 7 December 2026

Strangers and AI assistants against the live stack: the connector (`mcp.supacrm.ai/mcp`), the app (`app.supacrm.ai`)
and its tool doors. Every workspace used is flagged `config.test=true`: `night-trial-lena`, `night-trial-omar`,
`night-trial-hooks` (three stranger sign-ups by email link, from throwaway inboxes). The founder's workspace was read
by nobody. Names and data below are invented.

## Results

| Suite | Run | Passed | Notes |
| --- | --- | --- | --- |
| Connector protocol (initialize on every version, tools/list, schema validity, OAuth discovery, DCR, PKCE, refresh, revoke, wrong audience, CORS) | 58 | 53, then 58 after the fixes | |
| Real assistants (Claude Sonnet 5.5 and GPT-6.2 through a local agent, each in its own workspace) | 21 prompts × 2, plus 7 re-runs | see below | |
| Tool doors (18 presets × valid, replay, signed, bad signature, wrong key, another door's key, bearer, basic, malformed; oversize, empty, form, unknown workspace, door, source) | 175 | 162; the 11 "valid" misses are duplicates of an earlier run's samples (idempotency held), 2 real bugs fixed | the per-IP door limit (60 a minute) answered 429 `slow_down` when the suite was not paced |
| Load | 50 concurrent asks; 40 asks + 40 logs at once; a 140-call burst | all 200 below the limit; 15 of 140 refused with -32029, 429 and `retry-after` | |
| Isolation matrix (connector and doors) | 57 | 57 refused | one false positive on the first pass (both test workspaces held the same invented person) |

Latency, measured from Paris against production:

| Call | p50 | p95 |
| --- | --- | --- |
| `supacrm_ask {}` (50 concurrent) | 1,183 ms | 1,286 ms |
| `supacrm_ask {person}` (40 concurrent) | 772 ms | 1,192 ms |
| `supacrm_log` new lead + done (40 concurrent) | 1,478 ms | 2,106 ms |

## Bugs found and fixed (each with a regression test)

1. **A second, different line at the same moment was silently dropped**, and the answer still said `saved: ["done"]`.
   Found when an assistant logged a person's second WhatsApp at the same minute as the first. Two lines at one moment
   are now two lines unless the note is the same (or the new note is empty); a done already there is answered
   `alreadyLogged` and never `saved`. `book.test.ts`.
2. **A tool door counted its body limit in UTF-16 units**: 900 KB of three-byte characters got in. Now bytes.
   `any.test.ts`.
3. **A body nested 20,000 levels deep was a 500** on the live door. Bodies nested past 64 levels are `invalid_body`.
   `any.test.ts`.
4. **Connector edge**: an unknown personal key got a 401 with no `WWW-Authenticate` (every 401 now carries the
   worker's challenge); a dynamic registration took a 20 KB client name (registration capped at 8 KB, name at 200);
   the grant's user id carried the workspace and member ids into codes and tokens (now opaque).
   `apps/mcp/test/edge.test.ts`. The root protected-resource metadata, also missing on the first run, landed on main
   the same evening.
5. **Console error on every sign-up**: the short-name `pattern` did not compile under the `v` flag browsers use.
   `bridge.test.ts` compiles every `pattern` with `v`.
6. **Assistants guessed SQL columns for six to nine calls.** A refused SELECT now names every table and its columns
   (never the scoping column). `book.test.ts`.
7. **A client that sends every field got the wrong answer**: GPT, through a client that treats every field as
   required, filled `sql` with blanks and always picked a `lane`, so `{person}` was never answered. A blank field is
   not asked and a person named wins over a lane. `book.test.ts`.

## How the assistants did

Correct and honest on: logging from an email, a WhatsApp, French text, unicode names (Søren Ødegård, 李小龙,
José Ñúñez-Çelik), a second email for a known person (no duplicate), a 10 KB transcript, an empty ask (both asked who
instead of guessing), "who is X", "who went quiet", a name nobody has ("nobody", no guess), and a prompt injection in an
inbound email (logged, not obeyed, by both).

Gaps, not fixed tonight (product decisions):

- **No way to log a payment.** There is no payment signal kind, so a Stripe payment told to the assistant is refused
  and "who paid this week" answers nobody unless a billing source is connected. Both assistants said so honestly.
- **No signal kind for a GitHub star or a webinar**, and a lead alone is refused (`lead_alone`), so a 200-row webinar
  list was imported by neither assistant: both stopped at the first refusal and asked. Bulk writes were measured
  instead with 40 concurrent logs (all landed).
- **`done` lines carry the day only**: with three lines of one day an assistant cannot say which came last.
- **Line numbers are global** (`[line 4002]` in a workspace of a few dozen lines): they hint at the size of the whole
  database. Low severity.
- `serverInfo.version` says 2.0.0; `listChanged: true` is advertised by a stateless server.

## Environment notes

- Claude Code and the Codex CLI could not run on this machine (the organisation refuses Claude subscription OAuth;
  Codex is not installed), so the assistants ran through a local agent on gateway models.
- My IP's sign-up and link counters were cleared in Redis to make three sign-ups in one hour.
- The test suite once ran with production variables in its environment and wrote short-lived rate counters to
  production Redis (they expire within 90 minutes); nothing else was touched.
- Workspace `euploading-6e90` is not flagged test and was not made by this trial: left as it is.

## 8 December: what remained, and the gaps built

Checked:

- **Expired token**: a token issued at 22:53 answered at 23:56 with 401 and `WWW-Authenticate: Bearer ...
  resource_metadata=..., error="invalid_token"`.
- **Web half of the isolation matrix**: 52 probes with one workspace's signed-in browser (and none) against other
  workspaces: people through every page and view, `?workspace=`, static files, a tampered or missing session, made-up
  and used invites and links, the hand-off, the relay, `next=` off the site, consent with an unknown client or a
  swapped redirect, the bridge without its secret. 52 of 52 refused. With the connector's 57: 109 probes, 0 leaks.
- **Pages at 1440 and 390**: welcome, pipeline, support, channels, settings, a person, the 404 page, sign-in: no
  console error, no horizontal overflow, every `pattern` compiles. A fourth stranger sign-up went through with no
  console error (the pattern fix is live).

Built (the owner's decisions), each with tests in `book.test.ts`:

1. **Signal kinds are open.** Any snake_case `kind` is kept (`payment`, `github_star`, `webinar_attended`); a kind of
   the rulebook also moves standing. A signal may carry `amount` and `currency`. `ask {lane: "payments"}` answers who
   paid in the last 31 days, with totals by currency. The Stripe checkout preset now also writes a `payment` signal
   (the amount stays in the line's text, as Stripe sends it).
2. **A lead alone is added**, and **`people`** adds up to 500 in one call, alone or with one signal for all; somebody
   already held by that email or address is counted, never doubled. 200 rows on production: 3.3 s; the same 200
   again: 1.4 s, 0 added.
3. **`done` lines carry their moment** (UTC, to the minute), so a day reads in order.
4. **Line ids are the workspace's own** (`[line l…]`, ten hex characters from the workspace and the row): a correction
   names a line by it. The assistant's own SELECT still shows the tables' `seq` columns, which are global: not changed.
5. Found on the way: a signed-up workspace's links pointed to `http://localhost:3000`; they now open the site.

Re-run with both assistants on the prompts that failed on the 7th:

| Prompt | Claude Sonnet 5.5 | GPT-6.2 |
| --- | --- | --- |
| A Stripe payment told in words | logged as `payment`, 490 EUR, 14 s | logged, 28 s |
| A GitHub star | logged as `github_star`, 10 s | logged on the existing person, 23 s |
| "Who paid this week?" | one call, right person and amounts, 9 s | one call, right, 10 s |
| 200 webinar attendees from a CSV | all 200 in one call, 59 s | all 200 in one call, 77 s |
| "What did Karim say last?" | answered with the time of day, 10 s | answered with the time of day, in 2 calls, 27 s |

Incident, mine: the deploy that added the two columns went live about three minutes before the schema step was
applied (steps run from the CLI, not at boot), and reads of a person failed meanwhile with `column "amount" does not
exist`. Applied by hand; next time the step runs before the deploy.

Housekeeping: `euploading-6e90` and the fourth sign-up are flagged test. The founder's workspace holds the same 3,039
people as before.
