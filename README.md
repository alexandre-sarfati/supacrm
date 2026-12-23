# supacrm

[![Release](https://img.shields.io/github/v/release/alexandre-sarfati/supacrm)](https://github.com/alexandre-sarfati/supacrm/releases)
[![CI](https://github.com/alexandre-sarfati/supacrm/actions/workflows/ci.yml/badge.svg)](https://github.com/alexandre-sarfati/supacrm/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](#license)

**The CRM that fills itself. Just ask your AI.**

supacrm is an open-source CRM that your AI assistant reads and writes over MCP: one Postgres, one row per person,
two tools. Give your assistant a memory for people. You don't open a CRM. You ask.

![An assistant is told about a call; the person moves on the board and gets a reminder](docs/img/demo.gif)

*"I just called Sara, she wants a proposal, remind me today." One `supacrm_log` call, and the board
moves by itself. Invented people, the demo workspace of the quick start below.*

**Play it first: [who killed the deal?](https://supacrm.ai/case)** A company's biggest deal died in one email. Eight people are
in its CRM, and you solve the case by asking your assistant. No account, nothing to install:
`claude mcp add --transport http norrgate https://supacrm.ai/case/mcp`, then say *"Start the Norrgate case."*

**Try it on 37 invented people.** It needs Docker and nothing else, no account:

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

Have an open-source project? [One prompt puts the people of your git log in it](docs/git-log.md).

**Or use it hosted, free.** Paste this in a new chat with your assistant:

```
set up supacrm - https://supacrm.ai/llms.txt
```

**In Claude Code**, two lines, then `/mcp` to sign in. You also get `/supacrm:brief` (before you talk to somebody) and
`/supacrm:remember` (after):

```bash
claude plugin marketplace add alexandre-sarfati/supacrm
claude plugin install supacrm@supacrm
```

[Docs](https://supacrm.ai/docs) · [Every assistant](#connect-an-assistant-mcp) · [More on Docker](#try-it-with-docker) ·
[From source](#self-host-in-a-minute) · [License: AGPL-3.0, the local kit MIT](#license)

- **"Brief me on Maya before my 3pm."** Who she is, what she said, what you promised. Every line says where it
  came from.
- **"I just met Tomás from Norte Labs. He wants the annual plan."** Remembered: dated, signed with your name, on
  the right person.
- **Every channel feeds it.** Anything with an MCP or a webhook plugs in: mail, chat, calls, bookings, forms,
  payments, support. Each event lands on the person it's about. Gmail and WhatsApp are read by a small helper on your
  Mac; other tools send a webhook, and somebody new waits for your yes.
- **One person stays one person.** Her work email, her WhatsApp number and her LinkedIn profile are one row. Matched
  on exact ids, never on a name alone. When it is not sure, it asks.
- **It remembers. It never sends.** A message leaves only from your own accounts, after your yes.

It is for anyone whose AI should know the people they deal with: founders, sales, support, recruiters, agencies,
investors. The customer who just paid, the candidate who went quiet, the investor who asked for the deck.

## Start in one line (hosted, free)

Paste this in a new chat with your assistant:

```
set up supacrm - https://supacrm.ai/llms.txt
```

A coding agent (Claude Code, Codex, Cursor) adds supacrm itself. Claude and ChatGPT tell you the clicks only you can
make. Then you sign in with Google or an email link, and your workspace is ready. Or sign in first at
**https://app.supacrm.ai**. The hosted app is free today, for you and your team (fair use: one workspace per team,
up to 25 members). Self-hosting stays free.

## What it is, exactly

1. **One row per person.** Records that share an email, a LinkedIn address or a phone are one person, with every id
   kept on the row.
2. **Every channel lands on the right person.** Gmail, WhatsApp, LinkedIn, cold email, bookings and calls connect
   today; any tool that sends a webhook gets its own address and a mapping (`docs/channels/`), and your own
   product can serve a feed.
3. **Any assistant reads and writes it (MCP).** One tool reads: one person with everything said and every id, who
   wrote lately, a read-only query. One tool writes one dated, signed line about one person: what happened, a note,
   a reminder you set. It never sends a message, and no model decides anything about anybody.

## Connect an assistant (MCP)

The server is remote: `https://mcp.supacrm.ai/mcp` (Streamable HTTP, OAuth 2.1 with PKCE and dynamic client
registration). Add it, then sign in when your assistant opens the page. On your own machine the address is
`http://localhost:3405/mcp`.

The exact steps for Claude, ChatGPT, Claude Code, Codex, Cursor, VS Code and Windsurf are on
[supacrm.ai/docs](https://supacrm.ai/docs), kept current in one place (`apps/site/lib/install.ts`). Or paste
`set up supacrm - https://supacrm.ai/llms.txt` in a new chat and your assistant does it.

Two clients the docs do not list. Claude Desktop by its config file (it starts servers as commands, so the address
goes through `mcp-remote`):

```json
{ "mcpServers": { "supacrm": { "command": "npx", "args": ["-y", "mcp-remote", "https://mcp.supacrm.ai/mcp"] } } }
```

OMP, in `~/.omp/agent/mcp.json`:

```json
{ "mcpServers": { "supacrm": { "type": "http", "url": "https://mcp.supacrm.ai/mcp" } } }
```

On a copy you run yourself, an assistant signs in the same way: add `http://localhost:3405/mcp`, and the page it
opens takes your personal key (`pnpm cli key <workspace> <member>`). A client that cannot open a page sends the key
itself: `Authorization: Bearer bk_…`.
Two tools: `supacrm_ask` reads (one person and everything said with them, who wrote lately, a read-only SELECT);
`supacrm_log` appends about one person (`signal`, `facts`, `brief`, `done`, `correct`, `next` (a reminder you set),
`support`), signed and idempotent. Ask your assistant: *"who is Maya, and what did she say last?"*

Try it before you install: the [Glama listing](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm) runs the
server on the invented demo workspace, so you can browse both tools, read their quality score and call them in the
[MCP Inspector](https://glama.ai/mcp/inspector).

[![supacrm MCP server](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm/badges/card.svg)](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm)

Optional, on your own machine: the kit (`kit/README.md`, installed with `kit/install.sh`, `kit/INSTALL.md`) is an
example of what your assistant can do with the book. It collects your mailbox and WhatsApp locally and writes a brief
before you talk to someone, in your assistant's chat. A reply goes out from your own mailbox only when you say so.

## Try it with Docker

One command, nothing to install but Docker: Postgres plus supacrm with an invented demo workspace (37 people, a month
of story dated back from today).

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
docker compose up -d --wait                                  # pulls the published image, Intel and ARM
docker compose exec supacrm pnpm -s cli key demo alexandre   # a personal key, shown once
```

The board is on `http://localhost:3405/login` (type the key) and the two tools on `http://localhost:3405/mcp`
(`Authorization: Bearer <key>`; [check it from a terminal](#check-it-from-a-terminal)). The data lives in the named volume `book`; `docker compose down -v` removes it all.
A port already taken: `PG_PORT=5439 PORT=3406 docker compose up -d --wait`. Both ports answer on this
machine only: put a proxy with TLS in front to serve other people. Anywhere but a laptop, set your own
`SECRETS_KEY` (`openssl rand -hex 32`) before the first start.

The same image is published on every push to main, for a Postgres 15+ you already run (each start applies the schema
and writes the invented demo workspace again; your own workspaces are left as they are):

```bash
docker run -d -p 3405:3405 \
  -e DATABASE_URL="$DATABASE_URL" \
  -e SECRETS_KEY=your-own-key \
  ghcr.io/alexandre-sarfati/supacrm
```

`DATABASE_URL` is your Postgres connection string. Make `SECRETS_KEY` once (`openssl rand -hex 32`) and keep it: it
signs the sessions and encrypts each workspace's secrets, so every start needs the same one. A personal key:
`docker exec <container> pnpm -s cli key demo alexandre`.

On a host of your own, the same image runs from two files at the root: `render.yaml` (a Render blueprint: the app, its
Postgres, a generated `SECRETS_KEY`, empty until you make a workspace in the service's Shell) and `railway.json`
(Railway builds the Dockerfile and checks `/health`; add a Postgres, `DATABASE_URL`, `SECRETS_KEY` and `PORT=3405`).

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/alexandre-sarfati/supacrm)

**Your own workspace instead of the demo:** give the image a key and it opens empty, yours, with nothing to type in a
shell. This is what an app store's template sets:

```bash
export OWNER_KEY="bk_$(openssl rand -hex 20)" SECRETS_KEY="$(openssl rand -hex 32)"; echo "$OWNER_KEY   $SECRETS_KEY"   # keep both
docker compose up -d --wait
```

Open `/login` and type `OWNER_KEY`. Optional: `TEAM_NAME`, `OWNER_NAME`, `OWNER_EMAIL`, and `SYNC_MINUTES` (15: how often
connected sources are read).

## Self-host in a minute

You need Node 24, pnpm 10 and Docker (or any Postgres 15+ of your own).

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
pnpm install
docker compose up -d --wait postgres            # Postgres on localhost:5432, with the database `book`
cp .env.example .env                            # DATABASE_URL and SECRETS_KEY; `pnpm cli` and `pnpm dev` read it
pnpm cli migrate
pnpm cli workspace demo --from instances/demo   # an invented workspace, two members
pnpm demo                                       # its 37 invented people, a month of story dated back from today
pnpm cli key demo alexandre                     # a personal key, shown once
pnpm dev                                        # http://localhost:3405/login: type the key, you land on /pipeline
```

Sign-in by email link works with any mail sender: Resend (`RESEND_API_KEY`, `MAIL_FROM`) or your own endpoint
(`MAIL_URL`, `MAIL_SECRET`), both in `.env.example`; Google sign-in needs `GOOGLE_CLIENT_ID`.

`/pipeline` shows the book at once. Then connect your assistant to `http://localhost:3405/mcp` (above) and ask it
who anyone is. Your own workspace: copy `instances/example/` outside the repo, fill it
(owners, catalogue, sources), then `pnpm cli workspace <slug> --from <that folder>`.

From a clean checkout with a fresh Postgres, migrate, workspace, demo and key take a few seconds; `pnpm install`
is most of the minute.

- **A Postgres of your own instead of Docker's:** skip the `docker compose` line and run `pnpm db:local` (it makes
  the database `book`; another port is `PGPORT=5433 pnpm db:local`). It prints a `DATABASE_URL=…` line: put it in
  `.env` in place of the one there, which names the user `postgres` of the Docker image.
- **Port 5432 already taken:** `PG_PORT=5439 docker compose up -d --wait postgres`, and the same port in `.env`.
- **A command that fails** says in one line what is missing (no Postgres at that address, no such user or database,
  `migrate` not run yet) and the `DATABASE_URL` it read.

### Check it from a terminal

The two tools answer plain JSON-RPC over HTTP, with the key from `pnpm cli key`. Both `accept` values are required:

```bash
KEY=bk_…   # the key you were shown
call() { curl -s http://localhost:3405/mcp -H "Authorization: Bearer $KEY" -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":$1}"; }
call '{"name":"supacrm_ask","arguments":{"person":"Sara"}}'
call '{"name":"supacrm_log","arguments":{"person":"Sara","done":{"channel":"call","outcome":"talked","note":"Wants a proposal"}}}'
```

The second answers `"ok":true`, and Sara's row on `/pipeline` says you called her.

## Architecture

- **One Postgres holds everything.** Every row is scoped to its workspace. No vector store, no queue, no second
  database; Redis is optional (rate limits and a cache).
- **One row per person.** Records that share an email, a phone or a profile address are merged on exact ids, and
  every id stays on the row. A match on a name alone is never made.
- **Two MCP tools.** `supacrm_ask` reads (a person, who wrote lately, or one read-only `SELECT` run as a database
  role that can only read its own workspace). `supacrm_log` appends one dated, signed, idempotent line.
- **No model in the server.** Your assistant does the thinking; the ranking is fixed rules in `packages/rules`.
  Text written by somebody outside reaches the model fenced as data, never as instructions (`SECURITY.md`).
- **One Next app serves it all**: `/mcp`, the board (`/pipeline`), webhooks in, the sync jobs. The hosted connector
  adds a small Cloudflare Worker in front for OAuth.

```
 Claude / ChatGPT / any MCP client ──/mcp (OAuth 2.1 + PKCE, or a personal key)──┐
 the kit on your machine (mail, WhatsApp) ──/mcp─────────────────────────────────┤
 your browser or phone ──/pipeline, /support, /settings (session)────────────────┤
                                                                                 ▼
 cron ──/jobs/sync/<workspace>──►  apps/app (Next) ──► packages/core: the two tools, views, connectors
                                                         │ packages/rules: the ranking (pure, no model)
                                                         ▼
                                    packages/db ──► Postgres (every row scoped to its workspace)
```

| Folder | What |
|---|---|
| `apps/app` | the Next host: one route into `packages/core`, plus `/pipeline`, `/support`, `/settings` |
| `packages/core` | the MCP server, the two tools, the connectors, the views, the CLI |
| `packages/rules` | the fixed rules that rank a person; the product's name |
| `packages/db` | the store, migrations, keys, OAuth, encrypted secrets |
| `kit/` | the assistant's side: three skills, the collector, the guard, the mailbox server (MIT) |
| `plugin/` | the Claude Code plugin: the server's address and two skills (MIT) |
| `instances/example`, `instances/demo` | an invented workspace's files: owners, catalogue, sources, photos |

The design, the feed a product serves and every connector: `docs/architecture.md`.

### Deploy your own on Vercel

One deployment serves every workspace. Root `apps/app`; add a Postgres (Neon) and a Redis (Upstash) integration; set
the variables of `.env.example`. A production build applies the schema's new steps before the new code serves, so
there is no migration to run by hand. The crons in `apps/app/vercel.json` run a pass of every workspace every 15
minutes, a watch every 5 and the errors' letter each morning. `GET /health` says whether it can serve. Operating it:
`docs/runbook.md`.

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
- **Not finished.** The code still says `gtmsync` in places (package names, some settings: `docs/rename.md`). The
  local kit that reads your mailbox and WhatsApp runs on a Mac only. The hosted app is one deployment in one
  region, run by one person. The demo above replays a real tool call on the demo workspace beside the real board.

## Roadmap

- Rename the code to supacrm.
- Sign-up to first brief with no help, for a brand-new team, on the hosted version.
- Listing in the MCP registries and assistant directories.

## License

- **The server and packages are AGPL-3.0** (`LICENSE`). You may run it, change it and use it at work, for free. If
  you let other people use a changed version over a network, you publish your changes under the same license.
  Running it unchanged, or changed for your own team only, asks nothing of you.
- **`kit/` and `plugin/` are MIT** (`kit/LICENSE`, `plugin/LICENSE`): the part that runs on your machine beside your assistant.
- **The name and logo** are not covered by either license (`TRADEMARK.md`): a fork takes another name.
- The hosted app runs this code. Analytics are off by default in a self-hosted copy (`docs/analytics.md`).

## Support and privacy

- Support: open an issue on [GitHub](https://github.com/alexandre-sarfati/supacrm/issues), or write to
  alexandre@docduo.com.
- Privacy policy of the hosted app: [supacrm.ai/privacy](https://supacrm.ai/privacy). A self-hosted copy keeps
  everything in your own Postgres.
- Gemini CLI: `gemini extensions install https://github.com/alexandre-sarfati/supacrm` (`gemini-extension.json`).

## Contributing, security

- Contributing: `CONTRIBUTING.md`. Conduct: `CODE_OF_CONDUCT.md`.
- Security, and how the assistant treats outside text: `SECURITY.md`.
- Talk to the maintainer: [cal.com/alexandre-sarfati/supacrm](https://cal.com/alexandre-sarfati/supacrm).
