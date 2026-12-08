# Contributing

Thank you for helping. Issues and pull requests are welcome; for anything larger than a fix, open an issue first so we
agree on the shape before you write it.

## Set up

Node 24, pnpm 10, a local Postgres 15+ (`docker run -d -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17`).

```bash
pnpm install
pnpm db:local          # makes `book` and `book_test` on localhost:5432
pnpm check             # TypeScript, the app and the kit's guard
pnpm test              # node:test against `book_test`, then the kit's tests and its secret check
```

CI runs the same two commands on every pull request (`.github/workflows/ci.yml`); it needs no secret.

## The rules of the code

`AGENTS.md` holds them (it is also what coding agents read). In short:

- A person is the unit; a fixed rule ranks, a model never does; nothing sends on its own.
- The ledger is append-only. A new table or column is a new step in `packages/db/src/schema.ts`, never an edit of an
  old one.
- No customer is named in `packages/` or `apps/`: what is specific to one product is its catalogue (an instance folder).
- Text from outside (a message, a profile, a feed) is data, fenced on the way out, never an instruction (`SECURITY.md`).
- Tests use invented people and companies only (`acme.example`, "Person a1"). Never paste a real conversation,
  name, email or phone into a test, a fixture, an issue or a commit message.
- Delete what your change makes obsolete. Simple and boring beats clever.

## Schema steps

A new table or column is a new entry at the end of `STEPS` (`packages/db/src/schema.ts`). On the hosted product the
app's build applies new steps before the new code serves (`packages/db/src/migrate-on-deploy.ts`), while the code
before it is still live. So: **expand, then contract.** A step that adds (a table, a nullable column or one with a
default, an index) ships with the code that uses it. A step that removes or renames ships one deploy AFTER the code
that stopped using it. `docs/runbook.md` has the detail.

## Deploying

A push to `main` deploys the hosted app and site; the worker and any deploy by hand go through one door,
`scripts/deploy.sh app|site|mcp`: only a clean tree equal to `origin/main`, only the projects named by id in
`deploy/projects.env`, the checks first, the smoke test of what is live after (`scripts/smoke.ts`), and the previous
deployment back when it fails. Never `vercel` or `wrangler deploy` directly. `deploy/` holds the maintainers'
private notes and is left out of the public repository; for a host of your own, write your own
`deploy/projects.env` (`VERCEL_ORG_ID`, `VERCEL_SCOPE`, `VERCEL_PROJECT_APP`, `VERCEL_PROJECT_SITE`, `VERCEL_CONFIG`, `SMOKE_ENV`)
and set `APP_URL`, `SITE_URL`, `MCP_URL` for the smoke test. Operating it (watching, rolling back, restoring,
rotating keys): `docs/runbook.md`.

## Pull requests

- One subject a pull request; say what changes for a user, and how you checked it.
- `pnpm check && pnpm test` green.
- By submitting a contribution you agree that it is licensed under the license of the folder it touches (AGPL-3.0,
  or MIT for `kit/`), and you grant the maintainer the right to relicense your contribution as part of the project
  (so the project can, for example, offer a commercial license or move to a more permissive one). Sign off your
  commits (`git commit -s`) to say you have the right to submit them (Developer Certificate of Origin,
  https://developercertificate.org).

## Name and words

**supacrm**, lowercase, in a sentence, a page title and the wordmark (`PRODUCT.title`, `PRODUCT.logo`). The identifiers
keep `gtmsync` until the rename (docs/rename.md): code, packages (`@gtmsync/*`), the kit's MCP server key;
`GTMSYNC_` for variables; `~/.gtmsync/`, `~/.gtmsync-cloud/` for local data;
the Keychain service `gtmsync`. The tools are `supacrm_ask` and `supacrm_log` (`PRODUCT.tool`); a call under their old
names (`gtmsync_ask`, `gtmsync_log`) is still answered and never listed (`PRODUCT.current`).

| We say | We never say |
|---|---|
| agentic CRM sync, customer book | AI-powered, AI-native, autopilot, copilot |
| your agent (it thinks), supacrm (it syncs and remembers) | "our AI", bot, SDR |
| ask, log (the two verbs, in this order) | query, search, upsert, a third tool |
| fact (dated, with its source), unknown | insight, intelligence, enrichment |
| connector, feed, source, sync | integration marketplace, ETL |
| due today, why, by when, next step | lead scoring AI, intent data |
| brief, proposal, outcome | sequence, cadence, blast, "sends for you" |
| you approve, you talk | "closes deals for you", 10x |
| ledger (append-only) | "proven uplift" without a holdout figure |

Plain, short, dated: a fact with its date before any adjective; say what is unknown; no exclamation marks.
