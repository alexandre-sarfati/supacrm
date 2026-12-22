# supacrm against a folder of files

We wanted to show that an assistant with plain exports mixes up two people of the same name, and that supacrm stops it. **The test says no.** The folder of files won, and no assistant took one person for another, in either setup.

240 invented people, 1,645 events (mails, chats, meetings, calls, payments), 33 questions. The same assistant is asked twice: once with the exported files and a shell, once with supacrm only. One run of each, on 22 December 2026.

| Right answers | Files and a shell | supacrm, first run | supacrm, after two fixes |
| --- | --- | --- | --- |
| Claude Sonnet 5.6 | **33 of 33** | 22 | 24 |
| Claude Haiku 5.5 | **29 of 33** | 22 | 24 |

| Kind of question (Sonnet) | Files | supacrm, after |
| --- | --- | --- |
| Two people of the same name, the company is said | 5/5 | 5/5 |
| Two people of the same name, nothing else is said | 5/5 | 5/5 |
| One person who writes from two addresses | 5/5 | 5/5 |
| The last call, when the call list has only a number | 5/5 | 5/5 |
| The total somebody paid | 4/4 | 4/4 (2/4 before) |
| A call from a number two colleagues share | 4/4 | **0/4** |
| A detail at the end of a long message | 5/5 | **0/5** |

| Per question (Sonnet) | Files | supacrm, after |
| --- | --- | --- |
| Tokens read | 20,758 | 8,987 |
| Time | 5.9 s | 3.7 s |

## What it found in supacrm

- **A wrong total, said with confidence.** supacrm showed the payments of the last 90 days and did not say older ones existed, so the assistant added up what it saw: €1,338 for somebody who had paid €2,107. Fixed: the answer now carries `paid`, every payment added up.
- **"Nobody has this number", when two people had it.** Fixed: the answer is now both of them.
- **Half open: a call from a shared number is written on nobody.** supacrm does not guess whose it is, which is right, but the answer about either colleague says that no call is logged, which is not. Fixed since for what a tool sends to a channel: the answer about each of them now lists it as `maybeTheirs`, with who else it may be. This test writes its calls by hand, where supacrm refuses and asks who is meant, so its 0 of 4 stands.
- **By choice: a long message keeps its first twelve words.** That is what supacrm's webhook channels do, so what comes after is not in the book. Ask the mailbox for it.

## When the files are enough

If your exports are fresh, tidy, in one folder, and your assistant has a shell: use the files. Ours were perfect, made by a script on the same morning. This test does not measure what happens when they are a month old, when each tool names its columns its own way, when you ask from a phone, or when somebody has to write down what was said. Those are the reasons we built supacrm, and we have not tested them here.

## Run it

You need Docker, Node 24 or later, and any model endpoint that speaks the chat completions format.

```sh
docker compose up -d --wait
cd bench/namesake
docker compose cp workspace supacrm:/tmp/bench
docker compose exec supacrm pnpm -s cli workspace bench --from /tmp/bench
docker compose exec supacrm pnpm -s cli key bench alex     # prints KEY, once

node make.mjs                                              # the same people every time
export KEY=… LLM_URL=https://…/v1 LLM_KEY=… MODEL=… EFFORT=medium
node load.mjs
node run.mjs
node show.mjs
```

- `questions.json` holds every question and what a right answer must contain. `mark.mjs` marks by code: no model judges another.
- `results/` holds every answer as it was given, the first run included.
- The rules, the questions and the marking were written before the first run and did not change after it. An answer is "right" when it holds the expected number or names, so a right number inside a clumsy sentence passes.
- One run, 33 questions: a difference of two or three answers means little. A difference of nine does.

Found a mistake in the test, or a setup that should be in it? [Open an issue](https://github.com/alexandre-sarfati/supacrm/issues).
