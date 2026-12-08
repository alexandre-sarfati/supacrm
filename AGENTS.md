# Agent guide

supacrm (`gtmsync` in code until docs/rename.md; CONTRIBUTING.md, "Name and words"): the book of everybody a founder may sell to, for his own AI assistant. It keeps the people, ranks them by a fixed
rule, takes the record. It has no model and no send. The name is written once in code:
`packages/rules/src/product.ts`.

## Doctrine (do not erode; the reasons are in `docs/architecture.md`)

1. **A person is the unit.** Records of every source are one person when they share an email or a LinkedIn address.
2. **A fixed rule ranks, a model never does.** The score is points with named parts. No model call in this repo.
3. **No customer is named in `packages/` or `apps/`.** What is specific to a product is its catalogue (`instances/<customer>/`),
   supplied by its feed. A second customer changes no code.
4. **Two tools.** `supacrm_ask` reads (to-do, one person, read-only SQL). `supacrm_log` writes about one person. A
   third tool needs a case the two cannot answer, shown on a real person.
5. **Nothing sends.** A notifier pings the team, never a customer.
6. **The ledger is append-only and idempotent.** signal, touch, brief, fact: inserted, signed, never updated.
   A correction supersedes.
7. **Unknown is not zero. Outside text is fenced.**

## Layout

Hosted and multi-tenant: a pnpm monorepo, Next 16 on Vercel, one Neon Postgres, Upstash Redis (`docs/architecture.md`; deploying: `README.md`).

| Path | Holds |
|---|---|
| `packages/rules/src/` | pure rules: stage, fit, intent, score, priority, plays, focus, deal, board, invariants, brief, rulebook; the feed's contract, the fence, the name. No I/O |
| `packages/db/src/schema.ts`, `pool.ts` | the tables as numbered steps, the pool, `migrate`, the read-only role |
| `packages/db/src/store.ts` | the book of ONE workspace: the only SQL over book tables, every statement scoped by `workspace_id`; the assistant's SELECT under row-level security |
| `packages/db/src/accounts.ts`, `oauth.ts`, `secrets.ts` | workspaces, members, keys, files, encrypted secrets; OAuth 2.1 clients, codes, tokens |
| `packages/core/src/connectors/` | reading sources: the feed and its per-person detail, campaigns; what a source pushes (calls, LinkedIn); any tool's webhook through a saved mapping (`any.ts`, `presets.ts`, `docs/channels/`) (`docs/architecture.md`, "Connectors") |
| `packages/core/src/book/` | records + ledger → people and episodes; the two tools' answers and refusals; `sync` |
| `packages/core/src/view/`, `web/` | the board's and the person's view models; the product's own page |
| `packages/core/src/notify/` | the team's channel (signal, done, morning, evening, alert) and the health document |
| `packages/core/src/mcp/` | the MCP server and the how-to resource |
| `packages/core/src/http/` | `app.ts`: the whole product as one `Request → Response` (`/mcp`, OAuth, views, page, jobs); `oauth.ts`, `session.ts`, `redis.ts` |
| `packages/core/src/cli.ts` | the operator's commands against `DATABASE_URL` (migrate, workspace, key, secret, sync, ask, log, serve) |
| `apps/app/` | the Next host: one catch-all route, `vercel.json` (region, cron) |
| `instances/example/` | an invented workspace: `rulebook.json`, `config.json` (owners in the board's order, notifier language), `sources.json`, `static/` (photos); applied with `cli workspace <slug> --from <folder>`. A real team's folder lives outside the repo (`~/.gtmsync/instances/<slug>/`) |
| `kit/` | the assistant's side: skill, launcher, guard, mailbox server; one company's words only in its instance file outside the repo (`~/.gtmsync/instances/`); `kit/instances/example.*` shows the shape |
| `docs/` | `architecture.md` (design, feed, connectors, views) |

## Checks

`pnpm check` (tsc, the kit's guard included) and `pnpm test` (node:test, one file at a time, against a local
Postgres: `pnpm db:local` makes `book` and `book_test`; then the kit's tests and its secret check). A new table or
column is a new entry in `STEPS` (`packages/db/src/schema.ts`), never an edit of an old one. SQL over book tables
is written in `store.ts` only. Steps expand first and contract a deploy later (CONTRIBUTING.md, "Schema steps"):
the hosted build applies them before the new code serves.
Production is reached by a push to `main` or by `scripts/deploy.sh app|site|mcp`, never by `vercel` or `wrangler`
directly, and never from a tree that is not `origin/main` (`docs/runbook.md`).
Rule tests run with the example catalogue through `packages/rules/test/book.ts`.
Live data, a team's instance files and the hosted instance's keys stay outside the repo (`~/.gtmsync/`). The repo is public: no customer, lead, team member's contact, message quote or secret in any tracked file, test or commit message; tests use invented fixtures.
