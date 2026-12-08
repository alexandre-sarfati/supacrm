# The identifier rename: gtmsync → supacrm (planned, not done)

What a person reads already says supacrm: page titles, the wordmark and its mark, the sign-in and consent pages,
`/welcome`, the MCP server's own name and its how-to, the privacy page, the README and the docs
(`PRODUCT.title`, `PRODUCT.logo` in `packages/rules/src/product.ts`). The identifiers below still say `gtmsync`,
because live installs (the hosted workspaces, each member's assistant config, each Mac running the kit) depend on
them. Renaming one without a bridge breaks those installs; this file is the order to do it in.

## What is still named gtmsync, and who depends on it

| Identifier | Where it comes from | Who breaks if it changes alone |
|---|---|---|
| tools `gtmsync_ask`, `gtmsync_log` | `PRODUCT.tool` (from `PRODUCT.name`) | every assistant's permissions and prompts (`mcp__gtmsync__gtmsync_ask`), the kit (`KIT_ASK`, `KIT_LOG`), skills that name them |
| resource `gtmsync://how-to` | `PRODUCT.howTo` | assistants that read it by address |
| env `GTMSYNC_SIGNUP`, `GTMSYNC_FEED_TOKEN` | `PRODUCT.envValue`, `sources.json` `tokenEnv` | the hosted deploy's environment, each workspace's stored source config |
| cookies `gtmsync_session`, `gtmsync_google` | `http/session.ts`, `http/google.ts` | every signed-in browser (signed out once) |
| OAuth realm `gtmsync` | `http/oauth.ts` `challenge` | nothing known; renamed with the cookies |
| reserved workspace slug `gtmsync` | `http/login.ts` `RESERVED` | nothing; `supacrm` is reserved beside it |
| CLI usage `gtmsync migrate …` | `cli.ts` | nobody; text only |
| packages `gtmsync`, `@gtmsync/core`, `@gtmsync/db`, `@gtmsync/rules` | `package.json` files, every import, `next.config.ts` `transpilePackages` | nothing outside the repo (none is published) |
| MCP server key `gtmsync` in clients | `claude mcp add … gtmsync`, `mcpServers.gtmsync`, `KIT_SERVER` | each member's assistant config and the kit's launcher |
| Keychain service `gtmsync` | `kit/names.cjs` `name`, `install.sh` `$PRODUCT` | every Mac's stored keys (`KIT_BOOK_KEY`, `INSTANTLY_API_KEY`, `KIT_LINKEDIN_KEY`) |
| folders `~/.gtmsync/`, `~/.gtmsync-kit`, `~/.gtmsync-cloud/`, `~/.local/state/gtmsync/` | `kit/names.cjs`, `install.sh`, the docs | every Mac's local file, instance files, tokens, state, STOP switch |
| launchd label `ai.gtmsync.hourly[-<profile>]` | `kit/run.sh` | the jobs already loaded (two would run) |
| skill `gtmsync-daily` | `kit/SKILL.md` `name`, `kit/quality.json` | the linked skill folders in omp and Claude Code |
| app address `gtmsync.vercel.app` | the Vercel project, `apps/site/lib/site.ts` `APP_URL` | every MCP URL in every client, OAuth redirect and resource, Google sign-in's authorized origin |
| repo `alexandre-sarfati/gtmsync` | GitHub | the kit's clones (`git pull` follows GitHub's redirect) |

What a person no longer reads: the consent page, `/welcome` and Settings name no tool (they say what the assistant
may do: read the book, write to it), and every install line they show names the server `supacrm` in the client (the
key is the client's own label: installs made under `gtmsync` keep working). A person still reads `gtmsync`
in the kit's install command on `/welcome` (`~/.gtmsync-kit`, folded as optional), and in their
assistant's own tool list (`gtmsync_ask`, `gtmsync_log`).

The database is named `book` (`DATABASE_URL`): nothing to rename there.

## The order

Each step ships alone, keeps every old name answering, and is followed by `pnpm test && pnpm check`, `run.sh doctor`
green on a live Mac, and `gtmsync_ask` (or its new name) answering for a known person.

1. **Packages.** `@gtmsync/*` → `@supacrm/*`, root `gtmsync` → `supacrm`: one commit, imports and `transpilePackages`
   with it. Nothing outside the repo sees it.
2. **The app's address.** Done (7 Dec). The app answers at `app.supacrm.ai` beside `gtmsync.vercel.app` (both in
   `PUBLIC_URL`, each its own OAuth resource and issuer, so existing MCP URLs keep working), and the MCP server at
   `mcp.supacrm.ai/mcp` (`apps/mcp`: a Cloudflare Worker that is its own OAuth server, signs the person in on the app
   and forwards to it, its tools named `supacrm_*`). Until the Google OAuth client lists `https://app.supacrm.ai` as an
   authorized origin, its Google press signs in on `gtmsync.vercel.app` and is handed back (`GOOGLE_ORIGIN`); it stops
   by itself once the origin is listed.
3. **Tool and resource aliases.** Register `supacrm_ask`, `supacrm_log` and `supacrm://how-to` beside the old ones
   (same handlers). Kit, skills and docs move to the new names; `KIT_ASK`/`KIT_LOG` defaults follow. Keep the old
   names for at least one full release after every live Mac's doctor shows the new ones.
4. **Environment.** `envValue` reads `SUPACRM_<key>`, else `GTMSYNC_<key>`. Set the new ones on Vercel, then change
   `tokenEnv` in the stored source configs, then drop the fallback.
5. **Cookies and realm.** Read `supacrm_session` else `gtmsync_session`, write the new one; same for the Google nonce.
   Drop the old reader after thirty days (the session's life).
6. **The kit on each Mac.** `install.sh` migrates once: copy Keychain items from service `gtmsync` to `supacrm`
   (`security find-generic-password` → `add-generic-password`), move `~/.gtmsync/` to `~/.supacrm/` leaving a symlink,
   move the state folder (keeping a `STOP` file where it lies), unload `ai.gtmsync.hourly*` and load
   `ai.supacrm.hourly*` only if the old one was loaded, relink the skill as `supacrm-daily`, re-add the MCP server
   under the key `supacrm`. `names.cjs` reads the new places first and the old ones as fallback until every Mac is
   migrated. `KIT_NAME` stays the override.
7. **`PRODUCT.name` → `supacrm`.** Only now, when every caller above already speaks both names; then remove the
   aliases and fallbacks one by one, each after its own check.
8. **The repo.** Rename it on GitHub last (the owner); GitHub redirects old clones. Update `REPO_URL`, `SECURITY.md`,
   the kit's install command.

## Done when

`rg -i gtmsync` finds only this file and the migration code that reads the old names, and the
last of that is removed after one release with no old name seen in the logs.
