# supacrm

**The CRM that fills itself. Just ask your AI.**

Give your assistant a memory for people. supacrm is the first CRM built for AI assistants, not for you to fill:
Claude, ChatGPT, Cursor or any MCP client reads it and writes to it. You don't open a CRM. You ask.

- **"Brief me on Maya before my 3pm."** Who she is, what she said, what you promised. Every line says where it
  came from.
- **"I just met Tomás from Norte Labs. He wants the annual plan."** Remembered: dated, signed with your name, on
  the right person.
- **Every channel feeds it.** Anything with an MCP or a webhook plugs in: mail, chat, calls, bookings, forms,
  payments, support. Each event lands on the person it's about. Nobody types a thing.
- **One person stays one person.** Her work email, her WhatsApp number and her LinkedIn profile are one row. Matched
  on exact ids, never on a name alone. When it is not sure, it asks.
- **It remembers. It never sends.** A message leaves only from your own accounts, after your yes.
- **Free and open source.** The hosted app is free today. Self-hosting needs Node and one Postgres, and stays free.

It is for anyone whose AI should know the people they deal with: founders, sales, support, recruiters, agencies,
investors. The customer who just paid, the candidate who went quiet, the investor who asked for the deck.

![An assistant briefs you on one person, remembers a call, and names who else wrote this week](docs/img/demo.gif)

## Start in one line

Paste this in a new chat with your assistant:

```
set up supacrm - https://supacrm.ai/llms.txt
```

It adds supacrm, you sign in with Google or an email link, and your workspace is ready. Or sign in first at
**https://app.supacrm.ai**. It is free today; self-hosting stays free.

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

Paste this address in your assistant's connectors (Claude: Settings → Connectors → Add custom connector; ChatGPT:
on chatgpt.com, Settings → Apps & Connectors, Developer mode on, create a connector; Cursor, Claude Code and other clients: their MCP config) and sign in when asked (OAuth 2.1):

```
https://mcp.supacrm.ai/mcp            # or http://localhost:3405/mcp on your own machine
```

A local agent can use a personal key instead: `Authorization: Bearer bk_…` (`pnpm cli key <workspace> <member>`).
Two tools: `supacrm_ask` reads (one person and everything said with them, who wrote lately, a read-only SELECT);
`supacrm_log` appends about one person (`signal`, `facts`, `brief`, `done`, `correct`, `next` (a reminder you set),
`support`), signed and idempotent. Ask your assistant: *"who is Maya, and what did she say last?"* (A self-hosted
server still names them `gtmsync_ask` and `gtmsync_log` until the rename, `docs/rename.md`.)

Optional, on your own machine: the kit (`kit/README.md`, installed with `kit/install.sh`, `kit/INSTALL.md`) is an
example of what your assistant can do with the book. It collects your mailbox and WhatsApp locally and writes a brief
before you talk to someone, in your assistant's chat. A reply goes out from your own mailbox only when you say so.

## Self-host in five minutes

You need Node 24, pnpm 10 and Docker (or any Postgres 15+ of your own).

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
pnpm install
docker compose up -d                            # Postgres on localhost:5432 (or your own: `pnpm db:local`)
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

From a clean checkout with a fresh Postgres, install, migrate, workspace, demo and key take about a minute. Port
5432 already taken by another Postgres? Change the left side of `ports` in `docker-compose.yml` (`"5439:5432"`) and
the port in `.env`.

## Architecture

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
| `instances/example`, `instances/demo` | an invented workspace's files: owners, catalogue, sources, photos |

The design, the feed a product serves and every connector: `docs/architecture.md`.

### Deploy your own on Vercel

One deployment serves every workspace. Root `apps/app`; add a Postgres (Neon) and a Redis (Upstash) integration; set
the variables of `.env.example`. A production build applies the schema's new steps before the new code serves, so
there is no migration to run by hand. The crons in `apps/app/vercel.json` run a pass of every workspace every 15
minutes, a watch every 5 and the errors' letter each morning. `GET /health` says whether it can serve. Operating it:
`docs/runbook.md`.

## Roadmap

- Rename the code to supacrm.
- Sign-up to first brief with no help, for a brand-new team, on the hosted version.
- Listing in the MCP registries and assistant directories.

## Contributing, security, license

- Contributing: `CONTRIBUTING.md`. Conduct: `CODE_OF_CONDUCT.md`.
- Security, and how the assistant treats outside text: `SECURITY.md`.
- License: the server and packages are **AGPL-3.0** (`LICENSE`); `kit/` is **MIT** (`kit/LICENSE`). The name is
  covered by `TRADEMARK.md`.
- Talk to the maintainer: [cal.com/alexandre-sarfati/supacrm](https://cal.com/alexandre-sarfati/supacrm).
