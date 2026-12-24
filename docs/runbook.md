# Runbook: the hosted product

For whoever operates app.supacrm.ai, supacrm.ai and mcp.supacrm.ai. Which projects, by id, and where the operator's
keys live: `deploy/projects.env` (private, never in the public export). The operator's CLI on the hosted database is
`~/.gtmsync-cloud/cli.sh <command>` (the same commands as `pnpm cli`).

## How a change reaches production

1. `pnpm check && pnpm test`, rebase on `origin/main`, push to `main`. Never force.
2. **The push deploys.** The app and the site are connected to the repository: each push to `main` builds both, and
   only `main` (no preview deployments: a preview would share the production database).
3. **The app's build applies the schema first** (`packages/db/src/migrate-on-deploy.ts`): the new steps of
   `packages/db/src/schema.ts` run, once, under a lock, before the new code serves. A build from a tree older than the
   database is refused.
4. **The smoke test** (`.github/workflows/smoke.yml`, `scripts/smoke.ts`) reads what is live after each deployment.
   A red run: go back (below), then fix on main.
5. The connector's worker is not deployed by a push: `scripts/deploy.sh mcp`.
6. After a push that changed the site's words: `node scripts/site-indexnow.ts` tells the IndexNow engines which pages
   changed (the sitemap's last two days).

By hand, the one door is `scripts/deploy.sh app|site|mcp`: it refuses a tree that is not clean or not exactly
`origin/main`, deploys only to the projects named by id, runs the checks, smoke-tests with the test workspace's keys
(`smoke`, flagged `test`), and puts the previous deployment back when the smoke test fails. Never run `vercel` or
`wrangler deploy` directly: that is how a stale worktree went live and how stray projects were made.

## Schema steps: expand, then contract

The schema changes before the code does, and during the build the old code still serves on the new schema. So a step
must leave the code before it working:

- **Expand** (any deploy): a new table, a new nullable column or one with a default, a new index. Ship it with the code
  that uses it; the build applies it first.
- **Contract** (one deploy LATER): dropping or renaming a column or a table, a new `NOT NULL` without a default, a
  narrower type. First deploy the code that no longer reads or writes it; once that is live, push the step that
  removes it. A rename is: add the new, write both, backfill, read the new, then drop the old.
- A step is never edited after it ran anywhere; a correction is a new step. A long backfill is not a step: run it
  with the CLI.

## Watching

- `GET https://app.supacrm.ai/health`: `up` or `down` (503) with `checks`: `db`, `schema` (the database ran every step
  this code knows), `redis`, `mail`, and the `commit` it runs.
- Every 5 minutes the worker reads that address and the site (`apps/mcp`, cron; `ALERT_TO`, `WATCH_URLS` in
  `wrangler.jsonc`), and the app reads the worker (`/jobs/watch`, `WATCH_URLS` on the app). A failure seen twice in a
  row is one letter to hello@supacrm.ai, said again each hour while it lasts, and one letter when it is back. The two
  mail by different roads (the worker by Cloudflare, the app by its own mail service), so one being down does not
  silence the news of it.
- Errors: every failure is a JSON line in the host's log (`level: "error"`, `where`, `message`, `stack`: Vercel →
  the app's project → Logs, filter `error`) and a count per day in Redis. `/jobs/digest` mails yesterday's counts at
  06:00 UTC; a day without errors sends nothing.
- A workspace's own sources (stale feed, broken invariant): `GET /health` with one of its keys.

## Roll back

- **The app or the site**: `scripts/deploy.sh rollback app` (or `site`). It promotes the newest earlier production
  deployment, in seconds, without a build, and smoke-tests it. After a rollback the host keeps new deployments off
  the domains, a push's included: once main is fixed, `scripts/deploy.sh app` deploys and promotes it, and pushes
  deploy by themselves again.
- **The worker**: `scripts/deploy.sh rollback mcp`.
- **The schema is never rolled back.** Steps only expand, so the previous code runs on the newer schema. If a step
  itself is wrong, push a new step that corrects it.
- **Data**: see the next section.

## Restore the database

The database is a Neon project (plan Launch) with point-in-time restore, called instant restore: any second within
the history window. The window is 1 day by default on this plan and can be set up to 7 days (Neon console → the
project → Settings → Postgres, "history window"; storage of the history is billed by size). Check it reads 7 days.

Restore without losing what is live:

1. Stop the writers: in Vercel, the app's project → Settings → Cron Jobs → disable, so no pass writes meanwhile.
2. Neon console → the project → Branches → `main` → **Restore** → pick the instant (UTC), just before the damage.
   Neon keeps the state before the restore as a branch `main_old_<time>`: nothing is lost by restoring, and the
   connection strings do not change, so nothing is redeployed.
3. For one workspace or a few rows instead of everything: do not restore. Create a branch at the instant (Branches →
   New branch → "from a past time"), connect to it with its own address, and copy what is needed back with SQL.
4. `curl https://app.supacrm.ai/health` (`schema: true`: if the restore went back before a schema step, deploy main
   again, the build applies the steps again), then `scripts/smoke.ts app`, then enable the cron.
5. Redis only holds what may be lost (the last good board, counters): nothing to restore. A stale board clears
   itself at the next write, or delete its keys `good:<workspace>:*`.

What no restore brings back: `SECRETS_KEY`. Every workspace's tokens are encrypted with it; it lives in the app's
environment and in the operator's Keychain. Keep both.

## Rotate a key

| What | How | What breaks meanwhile |
|---|---|---|
| What a removed member may have copied (read keys, channel addresses) | an owner: Settings → Team, the offer after the removal. It does not change a source's own secret (`tokenEnv`): rotate that as below | the admin page that reads with the read key, and every tool sending to a channel, until each is pasted again |
| A member's personal key, a read key | the member: Settings → Keys → revoke, make a new one. The operator: `cli.sh keys <slug>`, `cli.sh revoke <slug> --label <label>`, `cli.sh key <slug> <member\|read>` | whoever held the old key, at once |
| A door's (webhook) key | all of a workspace's doors follow one secret: delete the workspace's secret `CHANNELS_SECRET` (`DELETE FROM secret WHERE workspace_id = … AND name = 'CHANNELS_SECRET'`), open its Channels page (a new one is made), paste the new addresses in each tool | every tool of that workspace until its address is replaced |
| A source's token | `NAME=<new> cli.sh secret <slug> NAME` | nothing: the next pass reads it |
| `CRON_SECRET` | new value in the app's environment (Production), deploy again | nothing (Vercel sends the new one) |
| `MCP_BRIDGE_SECRET`, `MAIL_SECRET` | new value on the app AND on the worker (`wrangler secret put BRIDGE_SECRET` / `MAIL_SECRET` in `apps/mcp`), then deploy the app again | sign-ins through the connector for the minute the two differ |
| `RESEND_API_KEY`, Redis and database passwords | rotate at the provider; the integration updates the app's environment (or set it by hand); deploy again | the service concerned, until the deploy |
| The smoke test's keys | revoke label `smoke test` in workspace `smoke`, make new ones, write them to the file `SMOKE_ENV` names | the next deploy's smoke test, if forgotten |
| `SECRETS_KEY` | never rotated in place: every stored secret is encrypted with it. To change it, re-save every workspace's secrets under the new key in one maintenance pass | everything, if done wrong |

An environment change on the host takes effect at the next deploy: `scripts/deploy.sh app`.

## Revoke a workspace

A workspace that must stop now (abuse, a leaked key, a request to leave):

1. Its keys: `cli.sh keys <slug>` then `cli.sh revoke <slug> --label <label>` for each. Every call with them is a
   401 from then on.
2. Its assistants' sign-ins and its doors, as the operator on the direct database address:
   `UPDATE oauth_token SET revoked_at = now()::text WHERE workspace_id = (SELECT id FROM workspace WHERE slug = '<slug>') AND revoked_at IS NULL;`
   `DELETE FROM secret WHERE workspace_id = (SELECT id FROM workspace WHERE slug = '<slug>');` (the doors' secret and
   every source token: its webhooks answer 401 and its passes read nothing).
3. Its members can still sign in with Google or an email link and make a key. To close that too:
   `UPDATE member SET emails = '{}' WHERE workspace_id = (SELECT id FROM workspace WHERE slug = '<slug>');`
4. Its data stays (the ledger is append-only) until deleted on request: every book table carries `workspace_id`.
