# Security trial, 2026-12-07

Two strangers' runs on the live address (`supacrm.ai` → `mcp.supacrm.ai/mcp`), each with a real OAuth 2.1 client
(PKCE S256, dynamic registration, a loopback redirect), then an isolation matrix run with one trial's token against
three other workspaces (the other trial, a test workspace, a production workspace). The trial workspaces are flagged
`config.test = true`. Every person named here is invented.

## The two runs

| Step | Run 1: Google | Run 2: email link |
| --- | --- | --- |
| Setup line | `llms.txt` → 401 → protected-resource metadata → AS metadata → DCR → PKCE | same |
| Sign-in | "Continue with Google" on the consent page, handed off through the origin Google lists, back signed in | a link mailed from `login@supacrm.ai`, in the inbox (not spam) within 20 s, plain text, one link |
| Workspace | created from the consent page, back to Allow | same, the owner's name asked first (fixed, below) |
| Allow → token | 200, `initialize` 200, two tools | same |
| Two people logged, then asked | Priya Okafor, Tomas Lindqvist: found by name and key | Ines Marchetti, Kwame Adebayo: same |
| Preset door | Typeform event landed on Priya | Tally event landed on Ines |
| Invite link | made; a new link ends the old one (410) | same |

## Isolation matrix: 90 probes, 89 refused on the first run, 90 of 90 after the fix

| Probe | Result |
| --- | --- |
| Another workspace's person key, email, name (3 workspaces × 3) | "nobody" |
| Logging onto another workspace's person key (3) | "nobody", nothing written |
| SQL: count, `workspace_id <>`, `public.`/quoted schema, lateral, union over another workspace | own rows only (2), 0 foreign |
| SQL: `pg_` names, quoted `pg_catalog`, `U&` escape, `set_config` (bare and quoted), `current_setting`, `query_to_xml`, advisory lock | refused before the database |
| SQL: `workspace`, `member`, `api_key`, `login_link` tables, `lo_import` | permission denied |
| SQL: `set role`, two statements, `copy`, `do`, a CTE that deletes | refused by the server |
| `book_scope()` | the caller's own workspace only |
| The connector token at the app's own `/mcp` (both hosts), a tampered token | 401 |
| The other trial's token on this trial's person; its own count | "nobody"; 2 |
| `/in/` doors: other slug ×3, other channel, no key, wrong key, case-swapped slug, `..` | 401 |
| Web session / personal key on another workspace's person (page, `/view/person`, `?workspace=`) | 404 or own data only |
| Tampered session cookie | 401 |
| Invite token under another slug; a replaced invite | 410 |
| Magic link replayed (GET and POST) | 410 |
| Google hand-off ticket: replayed, on another origin, tampered | back to sign-in, "expired" |
| Relay asked to hand to an unlisted origin | 303 to sign-in |
| Consent: swapped redirect, unknown client, no session (cross-site form), wrong typed key | 400 / back to sign-in |
| Code trade without the bridge secret; the mail relay without its secret | 401 |
| Revoked personal key (header and `?token=`) | 401 |
| Revoking the assistant's key in Settings | the connector token 401, its grant gone, refresh refused |
| `next=/\evil.example` after sign-in | **was a redirect off the site: fixed** |

## Fixes

- **Open redirect after sign-in.** `localPath` let `/\host` through, which a browser reads as `//host`. A path is now
  kept only when it resolves on this site with no backslash or control character. Test: `bridge.test.ts`, "signs in
  to this site only".
- **Email sign-ups had no name.** A link proves the address and no name, so the owner was called by the address's
  local part. The create page now asks for the name when the sign-in did not carry one. Test: `bridge.test.ts`.
- **Hand-off origin fallback** (found by `handoff.test.ts` before this run): an unknown host no longer answers as the
  first listed origin.
