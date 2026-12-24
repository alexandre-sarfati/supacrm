# Architecture

## The short version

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

## The whole of it

A CRM built for AI assistants. One hosted product anyone signs into: the book of everybody they deal with, read and written by their own AI
assistant through two tools, filled by any tool that sends a webhook, shown on one board. A team is a **workspace**; a company's product supplies a feed of
facts and a catalogue; everything else (Instantly, cal.com, calls) is a connector. The first
workspace runs a LinkedIn prospecting product. The product's name lives in `packages/rules/src/product.ts` only.

**Who owns what.** The book owns the people, every line of a conversation, the next steps, the scores and what a
brief is written from. A call tool owns the call itself: it places it, keeps its transcript, its report and its cost,
and keeps no next step; the book reads its finished calls through the `calls` source (its report line and page, never
follow-ups), and the kit reads them from the book, never from the call tool. The customer's product owns its usage and
billing state, read through its feed.

The free hosted version runs at **https://app.supacrm.ai** (Vercel, Postgres, Redis; its former address still answers: `docs/rename.md`, step 2), its MCP server at **https://mcp.supacrm.ai/mcp** (`apps/mcp`, a Cloudflare Worker in front of the app). Self-hosting and deploying:
`README.md`.

```
 Claude / ChatGPT / any MCP client ──/mcp (OAuth 2.1 + PKCE, or a personal key)──┐
 a customer's own admin ──/view/* (read key, server to server)───────────────────┤
 a founder's browser ──/pipeline, /support (Google or a key → session cookie)────┤
                                                                                 ▼
 Vercel Cron ─/jobs/sync─► (QStash) ─/jobs/sync/<workspace>─►  apps/app  (Next 16: one route → packages/core `handle`)
                                                                │  rules (pure)   connectors (ports, read only)
                                                                ▼
                                   packages/db: Store(workspace) ──► Neon Postgres     Upstash Redis (last good, rate)
```

## Layout

| Package | Holds |
|---|---|
| `packages/rules` | stage, fit, intent, score, priority, plays, short list, deals, board, invariants, brief, support; the feed's contract, the fence, the product's name. Pure, no I/O |
| `packages/db` | the one Postgres: `schema.ts` (numbered steps), `store.ts` (the book of ONE workspace, the only SQL over book tables), `accounts.ts` (workspaces, members, keys, files), `oauth.ts`, `secrets.ts` (AES-256-GCM), `pool.ts` (pool, migrate, the reader role) |
| `packages/core/src/connectors` | one outside system each, a port that pulls and writes nothing: `feed`, `instantly`; what a source pushes: `calls`, `linkedin` |
| `packages/core` | the two tools (`book/ask.ts`, `log.ts`), people and episodes, `sync`, the view models, the notifier, the MCP server, the pages' words (`web/page.ts`), and `http/app.ts`: the whole product as one `Request → Response`; `cli.ts` for the operator |
| `apps/app` | the Next 16 host: one catch-all route that calls `handle`, the two tabs as React pages (`src/app/pipeline`, `src/app/support`, Tailwind v4, `src/components`), `vercel.json` (region, cron) |
| `instances/<slug>/` | a workspace's reviewed files: owners, catalogue, sources, wording, photos; applied with `cli workspace <slug> --from` |
| `kit/` | the assistant's side: three skills over one set of scripts (`kit/skills/crm-listen`, `crm-brief`, `crm-next-action`), the launcher, the guard, the mailbox server, and `install.sh <workspace> <member>`, one member's install (his key in the Keychain, his settings in `~/.gtmsync/instance.json`, what is his own under `members.<member>` of `kit/instances/<workspace>.json`): `kit/README.md`, `kit/INSTALL.md` |

## Decisions

1. **Postgres on Neon, one database, every book row carries `workspace_id`.** One writer on one disk cannot be a
   product two teams sign into; there is no second store and no single-user mode. A laptop runs the same code on a
   local Postgres (`pnpm db:local`).
2. **Tenant isolation in ONE place, twice.** (a) `Store` is constructed for a workspace and is the only file that
   writes SQL over book tables: every statement names `this.workspace`; nothing else imports `pg` for them.
   (b) The assistant's own `SELECT` cannot be trusted to a `WHERE`, so it runs as another database role
   (`book_reader`: SELECT on ten tables, read-only, 5 s) under row-level security: the role sees the rows of the
   workspace named by a setting that is the id plus an HMAC-like hash with a secret only the owner reads (`door`).
   A statement may change the setting; it cannot sign another workspace's id. It runs as a cursor: one SELECT or nothing.
3. **Plain `pg` and SQL steps, not Prisma.** The store is hand-written SQL either way (`ON CONFLICT` idempotency,
   policies, a role, batch `unnest` writes). Cost: no typed client, no `migrate diff`; a schema change is a new entry
   in `STEPS`, applied once by `cli migrate` (on the hosted product, by the app's build, before the new code serves).
4. **Instants are ISO text in the C collation.** The rules compare dates as strings and to the millisecond.
   `timestamptz` would round-trip through a driver and a zone for no gain.
5. **Next is the host, not the framework of the logic.** One route hands the Request to `handle`; the tests call
   `handle` directly, so `/mcp`, OAuth and the views are tested without a server. The two tabs are server-rendered
   React pages over the view models (`screen()` in `http/app.ts`); filters are links.
6. **Sign-in.** Three ways in, one identity (a `member` of a `workspace`): an assistant by OAuth 2.1 (PKCE S256,
   dynamic registration: paste one URL), a local agent by a personal key `bk_…`, a customer's admin by the
   workspace's read key `br_…` (views only). A browser signs in with Google (a Google account is a member by its
   verified email, `member.emails`), by a one-use link mailed to a member's address (`/login/email`, sent through
   Resend with `RESEND_API_KEY` and `MAIL_FROM`, or POSTed to any sender of yours at `MAIL_URL`: `http/mail.ts`), or
   by typing a key once (`http/login.ts`, `google.ts`); each ends in a signed cookie (`session.ts`), and that session
   is who presses Allow on the consent page. A session made from a key, a ticket or a connected app carries which one,
   and ends when it is revoked or its member removed. Every line is signed with the caller's member key.
7. **Secrets per workspace, encrypted at rest**: `secret(workspace_id, name, cipher)`, AES-256-GCM under the
   deployment's `SECRETS_KEY`. A source names its token (`tokenEnv`); a pass reads the workspace's secrets as its
   environment. Nothing of a customer is a Vercel variable.
8. **The clock**: Vercel Cron calls `/jobs/sync` every 15 minutes; with `QSTASH_TOKEN` it publishes one message a
   workspace to `/jobs/sync/<id>` (own retries, own 300 s, a slow workspace holds nobody), without it the workspaces
   run in turn. One pass = every source, then the team's channel.
9. **Redis holds only what may be lost** (`http/redis.ts`, REST, no client library): the last good board per
   workspace and query (served while fresh for this revision of the book, recomputed after a write or a pass, served
   stale if computing fails), the last good detail of an account, and a caller's requests a minute.
   **Who may read a row inside one workspace** is decided in the database (`book_sees_*`, `schema.ts`): what a member
   marked personal is closed to the others (each member's mark is their own: nobody lifts another current member's), by the reader's row policies for the assistant's SELECT and by the same
   functions in `Store` for everything else. A `Store` carries its reader (`Store.as`); with none (a connector, a pass,
   a message to the team, a read key) nothing covered is shown. A removed member keeps their row (`removed_at`), so
   their lines keep their name; their sign-in, keys and connected apps stop. Settings then offers the owners, once, to
   change what the member may have copied (the workspace's read keys and the channel addresses) and says what to paste
   again; nothing changes until an owner says so.
10. **A customer's admin embeds the board unchanged**: `GET /view/board`, `/view/support`, `/view/person` with the read key, server to server.
11. **Where a workspace's own data lives**: `workspace.config` (JSON: timezone, sources, catalogue, `dailyCap` by member, `follow` (the members the team only follows, key → the name they are shown under: no cap, their people off every to-do, and a person's answer names who follows them under `followed`), notifier and its language), `member` (owners, in the board's order,
    emails, photo), `asset` (photos, served `/static/<slug>/…`: the owners' from the instance folder, and a person's
    own, a small copy an assistant logs with `facts.avatar`, kept under a random name), `secret`. `instances/<slug>/` stays the reviewed
    source. **Owners** are members; whose a card is stays derived from who signed the lines. **Corrections** are
    `fact` lines.

Copied nearly as is from an earlier product of ours: OAuth (clients, one-use codes, PKCE, rotation, revoke: `db/oauth.ts`,
`core/http/oauth.ts`), keys shown once with their SHA-256 kept (`db/accounts.ts`), the stateless MCP handler with the
RFC 9728 challenge (`http/app.ts` `mcp`), the assistant's SELECT as a role with no grants (`Store.query`), Google
sign-in; and the last good copy (`http/redis.ts`).

## Doctrine

1. **The unit is a person**, not an account. A person is every record that shares an email, a LinkedIn address or a
   phone number, across sources; a product account attaches to a person. Two accounts of one product stay two people.
   until a person says they are one human (`log` `merge`): both accounts then stay on one person, the rules read the
   one that pays, and the other row's key keeps answering.
2. **A fixed rule ranks; a model never does.** The score is points with named parts (`rules/score.ts`), the same
   input gives the same order, and every answer quotes the parts. The assistant reads, researches, writes the brief
   and drafts; a person sends. Refused: a model's score, a health grade, a forecast.
3. **The catalogue is data.** The rules know "a strong signal", "the core action", "a low-fit country"; the workspace's
   catalogue says which signals, which metric, which countries. A second customer changes no code.
4. **The ledger is append-only.** Signals, touches, briefs and facts are inserted, never updated or deleted. A
   correction (`correct`) is a new line that supersedes the old one; a new next action replaces the one before by
   being written later; a fact (`facts`) is a signed line that wins over the feed. Whose a card is = who planned the
   next action, else who did the last thing. A proposal is one `done` line; the open deal is derived from the lines.
5. **Idempotent.** A lead by (source, id), a signal by (source, external id), a thing done by `externalId` or by
   (channel, outcome, dated moment). A sweep that reads the same mailbox twice writes once.
6. **No holdout on the server.** The kit's measure of what a prepared next action adds is drawn and kept on the founder's
   machine (`<state>/arms.json`, one row a person a month, first draw standing) and read with `next.cjs --results`.
   The server stores none of it.
7. **Unknown is not zero**, and outside text is fenced (`⟦data⟧…⟦/data⟧`).

**Ties.** Rows that tie exactly are ordered by the person's key (`rules/pipeline.ts`, and the short list's cut in
`rules/focus.ts`), so every read gives one order. Two lines logged for the same instant stay in the order they were
written (`touch.seq`, `signal.seq`): newest-first lists show the later written on top.

## The feed

What a product hands the book: one JSON document about the people who have an account in it. The product computes
nothing about sales. It says who they are, what they did and where their money stands; the rules decide.
Types: `packages/rules/src/{feed,types,rulebook}.ts`. Served over HTTPS with a bearer token, or read from a file.

```jsonc
{
  "source": "acme",                    // the product's name: stable, it keys the accounts
  "readAt": "2026-12-03T16:08:55Z",
  "people": [{
    "id": "usr_123",                   // the account's stable id
    "key": "u:usr_123",                // optional: the key the book gives a person it did not know (keeps old links alive)
    "identity": { "name", "email", "emailKind", "country", "city", "language", "linkedinUrl", "role", "company", "companySite", "persona" },
    "flags": ["no_ai_at_work"],        // yes/no answers the catalogue's `fit.against` names
    "signedUpAt": "…", "everTrial": false, "everPaid": false, "paying": false, "inTrial": false,
    "usage": { "lastActiveAt": "…", "metrics": { "invitationsSent": 12, "invitationsSent30d": 4, "saved": 30 } },
    "money": { "plan", "topUps", "mrrEur", "wouldPayEur", "nextCharge", "freePeriod", "trialEndsAt", "cardFailedAt",
               "cancelAt", "cancelAskedAt", "stayOfferTakenAt", "trialCancelling" },
    "signals": [{ "kind": "checkout_started", "source": "acme", "at": "…", "count": 2, "detail": "Pro yearly" }],
    "extra": { "phone": "+33…", "door": "pricing" }      // shown, never read by a rule
  }]
}
```

- Every account the product wants worked, each time. An account missing from a read keeps its last record.
- Unknown is `null`. Never `0`, `""` or `false` for something not read.
- `signals` are the last 90 days, by the kinds of the catalogue (core kinds: `CORE_SIGNALS` in `rules/rulebook.ts`).
- Money is in euros a month where it is a rate (`mrrEur`, `wouldPayEur`, `nextCharge.amountEur`); a plan keeps its
  own currency in `plan`. Staff and test accounts are left out by the product.
- What an account paid is kept as it passes: each read writes the plan's `lastPaid` and every `topUps` entry of kind
  `paid`, of the last 31 days, as a `payment` signal on the person (amount and currency, once per moment). That is
  what `ask {lane: "payments"}` answers from; a workspace with no feed logs a payment or plugs its billing tool's channel.

**The catalogue**, what is specific to the product, as data. It is the workspace's own file (`instances/<slug>/rulebook.json`, applied with `cli workspace`; `instances/example/` holds a full one) and the one rulebook in force: a feed sends none.

| Key | Says |
|---|---|
| `signals.<kind>` | `strength` (strong, weak, never), `did` (three words for a score part), `line` (a reason), `spoke` (they wrote or spoke to us), `role` (paywall, purchase…), `play` (the play it opens) |
| `usage.ladder` | which metric at which count is how much of "real use", and its words |
| `usage.core` | the product's core action: the metric, its 30-day twin, when a customer is happy |
| `usage.stages` | the stages of a free account, by the metric that proves each |
| `fit` | low-fit countries and why, home and business countries, flags that count against |
| `plays` | each play's label, ask, channel, brief depth and stop rule; core plays are reworded, own plays added |
| `oldBase` | when a silent free account becomes a cold-style play |
| `churn` | what makes a customer a churn risk (`rules/support.ts`) |
| `board` | the board's words: `assistant` ("Claude"), `signals` (a kind's words on the timeline), `numbers` (usage metrics the panel shows), `links` (addresses in the customer's own tools, `{id}` the account's id; one written as a path opens on the host the feed is read from) |

**Detail (one person).** `GET <feed>/person/<id>` (same bearer token; 404 when the product holds nothing), or
`person/<id>.json` beside a feed read from a file: what only the product's tables hold about one account, read when
one person is asked (`readDetail`, `core/src/connectors/feed.ts`), never copied into the book.

```jsonc
{ "id": "usr_123", "readAt": "…",
  "blocks": {                       // any names: shown as given under `fromTheProduct` in the answer about the person
    "offers": [{ "name": "Stay offer: 50% off the next 3 months", "toldAt": "…", "validUntil": "…", "takenUp": "no", "stillOpen": "yes" }],
    "theirWords": [{ "what": "the customer they look for", "at": "2026-11-30", "text": { "theirs": "Founders of agencies…" } }],
    "billing": { "plan": "pro, active, next charge 2026-12-20", "events": ["renewal invoice paid: 2026-11-20"] } },
  "timeline": [{ "at": "…", "kind": "email", "title": "We emailed: Welcome", "marks": [{ "label": "clicked", "at": "…" }] },
               { "at": "…", "kind": "step", "title": "First search" }] }
```

- `blocks` are the product's own names and words: the book adds none and reads none. An offer always says whether
  it is still open; money is said as it was billed, by day.
- **What a person typed is never a bare string**: it is `{ "theirs": "…", "before"?: "…", "after"?: "…" }`, and the
  book fences `theirs`. The product never fences.
- A feed that does not answer is said in the answer (`fromTheProduct.detail: "not read: …"`): never read as "none".


## Connectors

A connector reads one outside system. It never ranks, never sends, never updates what it reads, and writes nothing
itself: it hands one pass back (`Connector` in `packages/core/src/connectors/types.ts`), and `pullAll`
(`core/src/book/pull.ts`) writes it in one transaction with its cursor through the doors the assistant uses:
accounts by `Store.saveFeed`, a lead by `saveLead` (a lead whose email, LinkedIn address or phone the book holds is
that person), a signal by `saveSignal` (once per external id), signed `connector:<name>`. A source that fails keeps what the book held
and its cursor; its error is in the pass's report and in `/health`. `sources` is written in the config or is a file
beside it; `instances/example/sources.json` is an example.

```jsonc
"sources": [
  { "type": "feed", "name": "acme", "location": "https://app.acme.example/api/crm/feed", "tokenEnv": "GTMSYNC_FEED_TOKEN" },
  { "type": "instantly", "tokenEnv": "INSTANTLY_API_KEY", "include": ["acme"], "exclude": ["partner"] },
  { "type": "calls", "name": "calls", "provider": "upmeet", "webhook": true, "tokenEnv": "CALLS_WEBHOOK_SECRET", "owner": "ben" },
  { "type": "calls", "name": "phone", "provider": "earline", "location": "https://calls.acme.example/api/calls/recorded", "tokenEnv": "CALLS_API_KEY", "owner": "alexandre" }
]
```

| Type | Reads | Writes | State |
|---|---|---|---|
| `feed` | the product's feed (file or https); one person's detail at ask time | accounts | live |
| `instantly` | `GET /api/v2/campaigns`, `POST /api/v2/leads/list` | leads, `cold_email_clicked`, `cold_email_replied`, `cold_interested`; with `lists: true`, every campaign and everybody in it as a list | live |
| `calls`, `webhook: true` | pushed to `POST /in/<workspace>/<name>`, the secret named by `tokenEnv` as the bearer: `{ calls: [{ id, at, durationS, answered, title, summary, transcript, recording, by, participants }] }`, or with `provider: "upmeet"` one meeting read back (`{ meeting, attendees, speakers, transcript }`); `owner`, the member whose recorder it is | the call whole in `call` (its evidence: transcript, recording); a line `call talked` (the summary's gist and the length) or `call no_answer` on each participant the book holds by an exact email or phone, never by a name or a title; a call matching nobody (a stranger, the team alone, a founder's private call), a failed recording or a group call is not kept at all | live |
| `calls`, `provider: "earline"` | each pass, `GET <location>?since=<cursor>` with a key that reads calls (`calls:read`) as `tokenEnv`: Earline's finished calls (`{ calls: [{ id, at, number, answered, summary, by, contactName, durationSec, page }] }`), the calls to the account's own numbers left out; the cursor is the last call's end | as a pushed call, the one it was with being the number dialled (never the name typed); `call:<id>` is Earline's call id, so a call already logged by hand is one line | built; live once deployed with the secret set |
| `calcom`, `webhook: true` | pushed to `POST /in/<workspace>/<name>` by the account's webhook (booking created, cancelled, rescheduled), signed with the secret named by `tokenEnv` (`X-Cal-Signature-256`, hex HMAC-SHA256 of the body); `owner`, whose cal.com it is; `exclude`, words of an event type or title left out | on the outside guest, by that exact address (a booking lets in a guest the book does not hold): `meeting booked` "Booked: …" and `call_booked` (`calcom:<uid>`); a cancellation `meeting replied` "Cancelled: the meeting of …" (`calcom:<uid>:cancelled`; one that arrives before its booking lets nobody in and is written when the booking comes); a move both, the old one "Rescheduled: …". The same ids and words as the kit's own read, so either writes the line once; every line `collected`, so a plan stands | live |
| `instantly`, `webhook: true` | pushed to `POST /in/<workspace>/<name>` by Instantly's webhooks (`reply_received`, `lead_interested`), the secret named by `tokenEnv` as the bearer; `include`, `exclude` as the read; `ownerByMailbox` (member key → a pattern of his campaign mailboxes: a reply through one is a line of his) | on the lead the book holds by that exact address, for a campaign of ours only: `email replied` (subject, their first words, our mailbox; `instantly:<email id>`, the kit's id for the same mail) and `cold_interested` | live |
| any tool, no `sources` entry | pushed to `POST /in/<workspace>/any/<channel>` with the channel's key (derived from one secret of the workspace); a saved mapping per channel (`channel` table; ready ones in `connectors/presets.ts`) reads the person's keys, the moment, the kind and the first words (`connectors/any.ts`, pure; `book/any.ts`) | on the one person the book holds by an exact key: a `collected` line (`<channel>:<event id>`) and the signal the mapping names; the event's other keys as `likely` contact points, the tool's own id as an alias. Nobody is created: a stranger, or a key two people hold, waits in `inbox` (not a book table; the last 5 payloads per channel) and is listed by `ask {lane: "channels"}`. `docs/channels/` | live |

Not built: **stripe** (the feed carries money as the billing system bills it; a second read would be a
second truth), **mixpanel**, **gmail** (no push without Google's Pub/Sub: the kit reads the mailbox every five minutes,
behind its guard) and **whatsapp** (it lives on the founder's Mac: the kit reads it).

**Lists.** Who is written to is held beside the book, in `list` (a campaign with its emails, or a list the user
gave with `log` `{people, list}`) and `list_row` (one human on it, and where they are: `ready`, `sending`, `finished`,
`replied`, `interested`, `no`, `bounced`, `unsubscribed`, `skipped`). They are not people of the book: no board, no
short list, no line of what was done, so a list of 50,000 costs the board nothing. A row whose email or LinkedIn
address the book holds is linked to that person (`Store.settleLists`, after every pass). Somebody on a list who
answers through a push enters the book with what the list knew of them, in conversation. Results by list, persona and
email are at `/people/lists` (`view/lists.ts`): a signup, a meeting or a payment counts only when it came after the
list wrote. Nothing here sends.

**instantly.** `include`, `exclude` (words of a campaign's name, any case; excluded wins; a campaign with no name is
never read), `maxPages` (pages of 100 leads a pass, 30). Only an act after the last finished walk is a signal; an open
is no act; not interested, bounced, unsubscribed and out-of-office write nothing.

Every connector: read-only on the outside system; one external id per event; outside text stored as given and fenced
on the way out; no `next`, `brief` or `facts`. A new connector is one file, one line in `CONNECTORS`, one test over a
recorded response.

## Notifications and health

Each pass runs `notify` (`core/src/notify/`): it reads the book and posts to the team's webhook (`config.notify`:
`webhookEnv`, `alertsWebhookEnv`, `morningHour` 8, `eveningHour` 18, in `config.timezone`; `enabled: false` posts
nothing, alerts included). Discord's body, or Slack's for a
`slack.com` address. It pings the team, never a customer. The words are `NOTIFY_WORDS` in `posts.ts` (`en`, `fr`).

| Post | When |
|---|---|
| strong signal | a hand raised (strength `strong`, not a billing state, not our own act), under 48 h old, from any source |
| thing done | a `done` line under 48 h old that is news: replied, booked, a meeting held, proposed, declined; never the note |
| morning | working days at `morningHour`: open proposals first, then due and overdue actions and the new on the short list, then the board's counts |
| evening | working days at `eveningHour`: who was worked today and what came back; nothing done, no post |
| customer in support | a verified customer's request |
| alert | `POST /health {"text"}`, and a source not read well within `staleAfterMinutes`: once per identical text per six hours |

Once: an event is claimed in the book before it is posted (`meta told:<event>:<person>:<day>`); a reply logged as a
signal and as a `done` line is one post; a refused post gives its claim back; a book just installed tells nothing
older than itself.

`GET /health` with a key (`notify/health.ts`): version, commit, every source with its last good read, last error and
`stale`, which channels have a webhook, how many invariants of the to-do are broken. Without a key:
`{ status: "up", version, at }`.

## The views and the pages

The product computes; a page renders. The same view models (`core/src/view/`: `board.ts`, `support.ts`, `person.ts`,
`words.ts`, over `rules/board.ts`) feed the product's own tabs and a customer's admin. Every word a card shows is in
the model; a page words only the days ("2 days ago", "in 3 days (8 Dec)") in its viewer's zone (`web/page.ts`).

| | |
|---|---|
| `GET /view/board?e=&owner=&next=&moved=&risk=churn&repair=&q=` | `BoardView` |
| `GET /view/support` | `SupportView`: the customers with an open request, who are on no column |
| `GET /view/person?p=<key>` or `/view/person/<key>` | `PersonView`; `404 {"error":"nobody"}` |
| `GET /pipeline` (and `/`), `/support` | the product's two tabs; `?p=<key>` opens the side panel on either |

A read key reads the views and the tabs and is refused the tools (`403 read_only`); the owner makes and revokes read
keys in Settings. Only a read key in an address (`/open?token=br_…`) opens a session; a member's key there opens
nothing. A link to another workspace than the one signed in asks first. A browser's session cookie is only read on
`GET`. A channel's sender is answered that each event was `received` (or `unmapped`), never about whom. An offer is
approved by the owner alone, signed in with Google, and only as it was shown (`/approve`). `GET /health` (only "up") and `GET /static/<slug>/<path>` (the photos) need no key, so a
customer's admin on another origin loads them. The owners' photos are the team's own and named as the instance
folder names them. A person's photo is a public profile photo of somebody the team sells to: its file is
`people/<32 random hex digits>.<type>`, an address nobody can guess and no route lists, so who is in a book cannot be
read from `/static`; only a page already allowed to read the person (the views, with a key) is handed it. A new photo
or `none` deletes the file before it. The server fetches no image: an assistant makes the small copy (128 px, 48 kB
at most; jpeg, png or webp, checked by its first bytes) and logs it, since a LinkedIn image address expires.

```ts
BoardView = { at,
  strip: { column, title, rule, count }[],                            // the seven, left to right; `rule` is the tooltip
  columns: { id, title, count, shown: Card[], rest: Line[] }[],       // the five open ones, in order
  queue: Line[], won: End, lost: End,
  counts: { everybody, dueToday, overdue, noNext, moved, churnRisk, toRepair },  // of the whole board, whatever the filters
  entrances: { id: "signup" | "customer" | "cold", title, count }[],
  owners: Owner[],                                                    // in the config's order
  broken: { invariant, title, key, who, detail }[] | null,            // only with repair=1
  found: { key, name, detail }[] | null }                             // only with q: anybody in the book, 20 at most
Card  = { key, name, sub, avatar: string | null, score, amount: string | null, proposal: boolean, why, last: Done | null,
          next: Next | null, owner: Owner | null, moved: boolean, churnRisk: string[] | null,
          stage, top: string | null, later: boolean }                 // later: due after today, or past its owner's daily cap
Done  = { words, at, theirs }                                         // "Email: sent, waiting"; `theirs`: they spoke last
Next  = { channel, channelWords, at, note, first, late }             // `note` the whole line, never cut; `first` its first sentence
Owner = { key, name, avatar: string | null }
Line  = { key, name, score }
End   = { title, count, shown: { key, name, stage, last, amount }[], rest: Line[] }

PersonView = { key, at, timezone,
  header: { name, avatar: string | null, sub, about: string[], phone, country, email, linkedinUrl, site },
  proposal: { amount, scope, reference, sentAt, lines: { at, title }[] } | null,
  next: (Next & { owner }) | null, brief: { writtenAt, by, say: Block[], rest: Block[] } | null,
  score: { total, max: 100, why, deadline: { at, late } | null, parts: { label, points }[] },
  timeline: TimelineLine[], money: { label, value }[], usage: { label, value }[], links: { label, href }[],
  product: "read" | "kept" | "unread" | "none",                       // how the feed's lines came (below)
  support: { request, inLane, verified, proofs, lines, churnRisk } | null }

SupportView = { at, timezone, waitingOnUs, waitingOnThem,
  list: SupportLine[],                                                // verified customers: who waits on us first, longest wait on top
  unverified: SupportLine[] }                                         // an open request, a proof of a customer missing
SupportLine = { key, name, company, asked, channel, channelWords, severity: "blocked" | "degraded" | "question",
  money, since, waitingOn: "us" | "them", hoursWaiting, waited, late, churnRisk, missing, owner,
  next: { due, what, first } | null }
```

Filters are the query parameters and the model comes back filtered; `q` is at most 100 characters (name, company,
email). `p` is any key the person ever had: the book's own, `<source>:<id>`, an email, the old admin's `u:<id>` and
`l:<id>`. The panel reads the feed's detail in parallel with the book, 1.2 s at most (`DETAIL_MS`); the book's own
blocks never wait on it: `product` is `read`, `kept` (late: the last detail, kept 7 days), `unread` (late, nothing
kept: the page says the lines are missing) or `none`.

**Support is not sales** (`rules/support.ts`). The board carries no support at all. Anybody with an open request
(`log` `support`, or a next action with `reason: "support"`) is on the Support tab and on no column, count or filter
of the board, however long it has waited. A verified customer needs two proofs: billing says they pay now, and the
product says they are on a paid offer or hold credit not spent (`creditsLeft`); one missing puts the request under
"Customer unverified". A `done` with outcome `resolved` closes it (`settled: true` once what was owed is paid). While
open, a line carries `churnRisk` (waited more than five working days on us, a cancel or refund ask, a debt of ours);
once closed with a signal left, the customer is a card again with the "Churn risk" tag. `ask {lane: "repair"}`
(`counts.toRepair`) catches `misfiled`, `inbound_unanswered`, `request_no_owner`, `both_lanes`, `debt_unsettled`.

## Known gaps

- Money fields are in euros (`mrrEur`, `amountEur`). Language is not derived from country.
- The kit's skill text was edited in the move and is not re-benched (`kit/quality.json`).
