# supacrm

[![Release](https://img.shields.io/github/v/release/alexandre-sarfati/supacrm)](https://github.com/alexandre-sarfati/supacrm/releases)
[![CI](https://github.com/alexandre-sarfati/supacrm/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandre-sarfati/supacrm/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](#license)

**The CRM your AI assistant fills in for you. Just tell it what happened.**

supacrm is an open-source CRM that your AI assistant reads and writes over MCP: one Postgres, one row per person, two
tools. It is for founders, freelancers and small teams who already work in an AI assistant. Ask who somebody is and what
you promised them. Every line of the answer says when it was said, and where.

![An assistant is told about a call; the person moves on the board and gets a reminder](docs/img/demo.gif)

*You say "I just called Sara, she wants a proposal, remind me today". One `supacrm_log` call, and Sara moves on the board.
Invented people.*

**Start, hosted and free,** with Claude, Claude Code, Codex or Cursor (ChatGPT: some plans only). The hosted CRM keeps
names, contact details and one dated line per exchange; it never sends a message; you can have it all deleted
([privacy](https://supacrm.ai/privacy)). Or [keep everything on your machine](docs/self-host.md).

Paste this in a new chat with your assistant. The link is a plain-text setup guide, so you can read it first:

```
set up supacrm - https://supacrm.ai/llms.txt
```

A coding agent (Claude Code, Codex, Cursor) adds it by itself. Claude and ChatGPT tell you the clicks only you can make.

Which ChatGPT plans can add it: OpenAI’s help page says Business, Enterprise and Edu only; its pricing page shows “Developer mode (beta)” on Plus and Pro, not on Free or Go (both read on 24 December 2026). We have not tried it on a Plus account.
Sources: [OpenAI help](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [ChatGPT plans](https://chatgpt.com/pricing/).

Then you sign in with Google or an email link (reading it on your phone? type the six digits it carries where you asked). Fair use: one workspace per team, up to 25 members.

<a href="apps/site/public/demo/first-sign-in.mp4"><img src="apps/site/public/demo/first-sign-in.jpg" width="300" alt="Forty seconds, no sound: from the sign-in page to an assistant that knows one person"></a>

*[Watch the first sign-in, 40 seconds, no sound](apps/site/public/demo/first-sign-in.mp4). Our own screens and the real tool answer; an invented person.*

**Or on your machine, with 37 invented people.** It needs Docker and nothing else, no account:

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
docker compose up -d --wait                                  # pulls the published image, Intel and ARM
docker compose exec supacrm pnpm -s cli key demo alexandre   # your key, shown once
```

Open http://localhost:3405/login and type the key. Then let your assistant in, here Claude Code:

```bash
claude mcp add --transport http supacrm http://localhost:3405/mcp
```

Type `/mcp`, pick supacrm, then Authenticate, and give the same key. Now say three things, with the board open beside:

1. *"Who is Sara, and what did she say last?"* Every line of the answer has its date and where it came from.
2. *"I just called Sara, she wants a proposal, remind me today."* Sara moves on the board by herself.
3. *"Who needs me today?"* She is on the list, with the others who wait for you.

[Your own workspace instead of the demo](docs/self-host.md) · [Every assistant](docs/connect.md) ·
[The docs](https://supacrm.ai/docs)

## Who makes it, and why

I already had a CRM for my own company, and it only knew what it had access to. My AI assistant knew much more about the
people I deal with. So I turned it around: the assistant does the work, and the CRM is what it reads and writes, whatever
tools you use.

I'm [Alexandre Sarfati](https://github.com/alexandre-sarfati). I build supacrm alone, and most of the code is written with AI
assistants. What I chose and what I refused is in [docs/decisions.md](docs/decisions.md), with the reasons.

If something breaks or confuses you, [open an issue](https://github.com/alexandre-sarfati/supacrm/issues): that is
what I fix first. Whoever reports or fixes something is thanked by name in the release notes. Two places to start:
[connect Chatwoot](https://github.com/alexandre-sarfati/supacrm/issues/3) and
[the local kit on Linux, with real accounts](https://github.com/alexandre-sarfati/supacrm/issues/4).

## What you can ask

- **"Brief me on Maya before my 3pm."** Who she is, what she said, what you promised.
- **"Who has written to me and is still waiting?"** The people, with what they last said.
- **"Who is Lena?"**, when she opens an issue eight months after her first commit:
  [the people of your git log, in one prompt](docs/git-log.md).

In Claude Code, the plugin adds `/supacrm:brief` (before you talk to somebody) and `/supacrm:remember` (after):

```bash
claude plugin marketplace add alexandre-sarfati/supacrm
claude plugin install supacrm@supacrm
```

## What it is, exactly

1. **One row per person.** Records that share an email, a LinkedIn address or a phone are one person, with every id
   kept on the row.
2. **Every channel lands on the right person.** Gmail, WhatsApp, LinkedIn, cold email, bookings and calls connect
   today; any tool that sends a webhook gets its own address and a mapping (`docs/channels/`), and your own
   product can serve a feed.
3. **Any assistant reads and writes it (MCP).** One tool reads: one person with everything said and every id, who
   wrote lately, a read-only query. One tool writes one dated, signed line about one person: what happened, a note,
   a reminder you set. It never sends a message, and no model decides anything about anybody.

## What it is not

- **Not a sales suite.** No email sequences, no dialer, no forecasts, no quotes. It remembers people; it does not
  work them for you.
- **Not a sender.** Nothing in the server can send a message. Your assistant drafts, you send from your own
  account, then it is logged.
- **Not an AI product with a model inside.** There is no model, no embedding and no prompt of ours in the server.
  Without an assistant connected it is a small CRM with a board.
- **Not a CRM you are meant to fill by hand.** The board is there to look and to correct. If nobody on your team
  uses an AI assistant, a classic CRM will suit you better.
- **Not better than a folder of files at everything.** We tested it: an assistant with fresh, tidy exports and a shell
  answered 33 questions of 33, supacrm 24 ([the test, every answer, and what we fixed](bench/namesake/README.md)).
- **Not proven.** It is weeks old, and one person builds it.
- **Not finished.** The code still says `gtmsync` in places (package names, some settings: `docs/rename.md`). The
  local kit that reads your mailbox and WhatsApp is used on a Mac: on Linux its
  scripts and tests run, no account was connected, and mail cannot be sent from it ([what differs](kit/INSTALL.md#on-linux)). The hosted app is one deployment in one
  region, run by one person. The demo above replays a real tool call on the demo workspace beside the real board.

## Roadmap

- A brand-new team gets its first brief on the hosted app with no help.
- The local mail and WhatsApp helper, tried with real accounts on Linux ([#4](https://github.com/alexandre-sarfati/supacrm/issues/4)).
- Chatwoot messages land on the right person ([#3](https://github.com/alexandre-sarfati/supacrm/issues/3)).
- Rename the old code name `gtmsync` to supacrm.

## More

- Run it yourself: [Docker, from source, Render, Railway, Vercel](docs/self-host.md), with
  [backup, restore and upgrade](docs/self-host.md#back-up-restore-upgrade). How it works:
  [architecture](docs/architecture.md).
- Two records of one person: [what a merge keeps, which side wins, whether it can be undone](docs/merge.md).
- Questions and ideas: [Discussions](https://github.com/alexandre-sarfati/supacrm/discussions). By mail:
  alexandre@docduo.com. By voice: [book a call](https://cal.com/alexandre-sarfati/supacrm).
- [Contributing](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security, and how outside text is treated](SECURITY.md) ·
  [Privacy of the hosted app](https://supacrm.ai/privacy)
- Same author, one command: [gh waiting](https://github.com/alexandre-sarfati/gh-waiting) lists who still waits for your
  answer on GitHub.
- No setup at all: [a mystery you solve by asking a CRM](https://supacrm.ai/case). Invented company, no account.

## License

- **The server and packages are AGPL-3.0** (`LICENSE`). You may run it, change it and use it at work, for free. If
  you let other people use a changed version over a network, you publish your changes under the same license.
  Running it unchanged, or changed for your own team only, asks nothing of you.
- **`kit/` and `plugin/` are MIT** (`kit/LICENSE`, `plugin/LICENSE`): the part that runs on your machine beside your assistant.
- **The name and logo** are not covered by either license (`TRADEMARK.md`): a fork takes another name.
- The hosted app runs this code. Analytics are off by default in a self-hosted copy (`docs/analytics.md`).
