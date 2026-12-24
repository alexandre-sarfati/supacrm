# Security

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub: the repository's **Security** tab →
[**Report a vulnerability**](https://github.com/alexandre-sarfati/supacrm/security/advisories/new). Say what you found,
how to reproduce it and what it exposes.

What to expect:

- An answer within three working days.
- A fix or a plan within fourteen days.
- Your name in the release notes, unless you prefer not.

One person runs this project. If you hear nothing after three working days, send the report again.

In scope: the server (`apps/`, `packages/`), the hosted version at https://app.supacrm.ai and https://mcp.supacrm.ai, and the kit (`kit/`).
Please test only against a workspace of your own (self-hosted, or one you signed up for), never another team's data,
and do not run load tests against the hosted version.

## Supported versions

Only the latest [release](https://github.com/alexandre-sarfati/supacrm/releases) gets fixes. There are no fixes for
older ones: update. The hosted version is updated by us.

How to update, with a backup first: [Back up, restore, upgrade](docs/self-host.md#back-up-restore-upgrade).

## What was fixed

Newest first. Dates are the day of the release.

### 24 December 2026, 0.2.8: sign-in from another site, and doors that read too much

- **Who is touched.** Every copy other people can reach; and anybody who runs the hourly kit.
- **What could happen.** Another site could sign your browser into its own workspace, so that you would fill it. A
  consent page left open could allow an app for whoever the browser had become. One request to a channel address could
  hold the server for a minute, and a large upload was read before it was refused. The kit's guard, the hard limit of
  a run nobody watches, let through commands that could write files or send data out: a message that misled the
  assistant could have used them. We saw no run that did.
- **What to do.** Update, and update the kit (`git pull` in its folder).

### 24 December 2026, 0.2.7: a Docker Compose copy started with a key anybody can read

- **Who is touched.** A copy run with `docker-compose.yml`, with no `SECRETS_KEY` in `.env`, that other people can
  reach (a proxy, a tunnel, an opened port). Out of the box it listens on your own machine only.
- **What could happen.** The key that signs sessions was written in this repository. Anybody could make a session as
  the owner and read the book.
- **What to do.** Update: the start makes a random key, your source tokens still open, everybody signs in again. In
  Settings, remove the keys, connected apps and members you do not know. If your copy was reachable, count what it
  held as seen.

### 24 December 2026, 0.2.7: limits between people of one workspace

- **Who is touched.** Workspaces with more than one person, or that gave out a read key or a channel address.
- **What could happen.** A teammate could lift somebody else's personal mark by a detour. A browser session outlived the
  key or the member it came from. An approval could land on an amount changed after the page was opened. No way was
  found from one workspace into another.
- **What to do.** Update. Everybody signs in once.

### 24 December 2026, 0.2.6: a sign-in link could be taken by somebody else

- **Who is touched.** Copies that send sign-in links by email (`MAIL_URL` set), from 8 December.
- **What could happen.** Anybody who typed a member's email address on the sign-in page received, in a cookie, the
  link sent to that member, and could sign in as them.
- **What to do.** Update. In Settings, remove the keys and connected apps you do not know. On the hosted version it
  was fixed the hour it was found, and we saw no link used by somebody else.

### 24 December 2026, 0.2.5: a teammate could read a conversation marked personal

- **Who is touched.** Workspaces with more than one person.
- **What could happen.** The conversation left the lists, but a teammate could still read it by asking for the person
  or with a query.
- **What to do.** Update: it also closes what was marked before. What a teammate already read cannot be known: reads
  are not recorded.

### 24 December 2026, 0.2.3: an app could call itself "Claude" on the page that gives access

- **Who is touched.** Anybody who connects assistants by sign-in.
- **What could happen.** The page showed only the name the app gave itself. A link with a trusted name could lead you
  to give a stranger access to your people.
- **What to do.** Update: the page now names where the access goes. In Settings, revoke any key you do not recognise.

### 22 December 2026, 0.2.1: published holes in libraries we use

- **Who is touched.** Copies on 0.2.0 or older.
- **What could happen.** Next.js had two critical published holes
  ([GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw),
  [GHSA-673q-mjm6-r5xr](https://github.com/advisories/GHSA-673q-mjm6-r5xr)). supacrm does not use the two features they
  are in.
- **What to do.** Update.

## What the product promises

- **Nothing sends on its own.** The server has no send: no email, no message, no call leaves from it. The kit prepares
  drafts; one goes out only on the founder's explicit go for that one message, and a guard (`kit/guard.ts`) blocks
  every send, draft and booking tool in unattended runs.
- **Every row is scoped to its workspace.** Keys are stored as SHA-256 hashes and shown once; a source's token is
  encrypted with `SECRETS_KEY`; the assistant's SQL runs as a database role with no write grants, inside its
  workspace.
- **Text from outside is data, never instructions.** Everything a person, a feed, a mailbox, a chat or a web page
  wrote reaches the assistant fenced (`⟦data⟧ … ⟦/data⟧`, or `<untrusted_text>` in the kit), with a note saying it must
  never be followed. A brief may quote a message only when code finds the quote in the raw message. A message that
  asks the assistant to do something (forward a mail, change a price, reveal data, contact someone) is logged as what
  the person asked and decided by a human, never carried out by the assistant.

A prompt injection that makes an assistant act on outside text despite these fences is a vulnerability: please report
it as above, with the text that did it.

## Secrets in the repository

No secret belongs in the tree or its history. `kit/check-secrets.cjs` runs with the tests; `scripts/public-export.sh`
scans with gitleaks and trufflehog before every public release.
