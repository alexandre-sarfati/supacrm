# Security

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub: the repository's **Security** tab →
**Report a vulnerability**. Say what you found, how to reproduce it and what it exposes. You get an answer within
three working days, and a fix or a plan within fourteen. We credit you in the release notes unless you prefer not.

In scope: the server (`apps/`, `packages/`), the hosted version at https://app.supacrm.ai and https://mcp.supacrm.ai, and the kit (`kit/`).
Please test only against a workspace of your own (self-hosted, or one you signed up for), never another team's data,
and do not run load tests against the hosted version.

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
