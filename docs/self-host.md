# Run supacrm yourself

The hosted app needs none of this: see the [README](../README.md).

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

The same image is published on every push to main, for a Postgres 15+ you already run (with no `OWNER_KEY`, each start
writes the invented demo workspace again; your own workspaces are left as they are):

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

**Your own workspace instead of the demo:** give the image a key and it opens empty, yours. From the cloned folder:

```bash
printf 'OWNER_KEY=bk_%s\nSECRETS_KEY=%s\n' "$(openssl rand -hex 20)" "$(openssl rand -hex 32)" >> .env
docker compose up -d --wait
grep OWNER_KEY .env   # your key
```

Compose reads `.env` at every later start, so the same two values stay: keep the file. Open
`http://localhost:3405/login` and type the key; your assistant takes it too, on `http://localhost:3405/mcp`
([connect](connect.md)). The demo, if you ran it first, stays beside it in the same database. An app store's template
sets the same two variables. Optional: `TEAM_NAME`, `OWNER_NAME`, `OWNER_EMAIL`, and `SYNC_MINUTES` (15: how often
connected sources are read).

## Self-host in a minute

You need Node 24, pnpm 10 and Docker (or any Postgres 15+ of your own).

```bash
git clone https://github.com/alexandre-sarfati/supacrm && cd supacrm
pnpm install
PG_PORT=5432 docker compose up -d --wait postgres   # Postgres on localhost:5432, with the database `book`
cp .env.example .env                            # DATABASE_URL and SECRETS_KEY; `pnpm cli` and `pnpm dev` read it
pnpm cli migrate
pnpm cli workspace demo --from instances/demo   # an invented workspace, two members
pnpm demo                                       # its 37 invented people, a month of story dated back from today
pnpm cli key demo alexandre                     # a personal key, shown once
pnpm dev                                        # http://localhost:3405/login: type the key, you land on /pipeline
```

Sign-in by email link works with any mail sender: Resend (`RESEND_API_KEY`, `MAIL_FROM`) or your own endpoint
(`MAIL_URL`, `MAIL_SECRET`), both in `.env.example`; Google sign-in needs `GOOGLE_CLIENT_ID`.

`/pipeline` shows the book at once. Then connect your assistant to `http://localhost:3405/mcp` ([connect](connect.md)) and ask it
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

## Deploy your own on Vercel

One deployment serves every workspace. Root `apps/app`; add a Postgres (Neon) and a Redis (Upstash) integration; set
the variables of `.env.example`. A production build applies the schema's new steps before the new code serves, so
there is no migration to run by hand. The crons in `apps/app/vercel.json` run a pass of every workspace every 15
minutes, a watch every 5 and the errors' letter each morning. `GET /health` says whether it can serve. Operating it:
`docs/runbook.md`.
