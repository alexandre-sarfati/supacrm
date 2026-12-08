#!/bin/bash
# THE ONE DOOR TO PRODUCTION, by hand: scripts/deploy.sh app|site|mcp      (and: scripts/deploy.sh rollback app|site|mcp)
# A push to main deploys the app and the site by itself (docs/runbook.md); this script is for the connector's worker,
# for deploying again, and for going back. Whatever it deploys is exactly origin/main:
#   1. refuses unless the tree is clean and HEAD is origin/main's head, fetched now (never a stale worktree);
#   2. deploys to the project named by its id in deploy/projects.env (it can create no project);
#   3. runs `pnpm check && pnpm test` first;
#   4. the app's build applies the schema's new steps before the new code serves (packages/db/src/migrate-on-deploy.ts);
#   5. smoke-tests what is live (scripts/smoke.ts) and, when that fails, puts the previous deployment back.
# Never run `vercel` or `wrangler deploy` yourself.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
say() { printf '\n== %s\n' "$*"; }
die() { printf 'deploy: %s\n' "$*" >&2; exit 1; }

MODE=deploy
[ "${1:-}" = rollback ] && { MODE=rollback; shift; }
TARGET="${1:-}"
case "$TARGET" in app|site|mcp) ;; *) die "usage: scripts/deploy.sh [rollback] app|site|mcp" ;; esac
[ -f deploy/projects.env ] || die "deploy/projects.env is missing: the hosted projects' ids (CONTRIBUTING.md, \"Deploying\")"
# shellcheck disable=SC1091
. deploy/projects.env
[ -f "${SMOKE_ENV:-}" ] && { set -a; . "$SMOKE_ENV"; set +a; }

if [ "$TARGET" = mcp ]; then
  SMOKE="mcp"
else
  SMOKE="$TARGET"; [ "$TARGET" = app ] && SMOKE="app mcp"   # the worker stands in front of the app
  PROJECT="$VERCEL_PROJECT_APP"; [ "$TARGET" = site ] && PROJECT="$VERCEL_PROJECT_SITE"
  TOKEN="${VERCEL_TOKEN:-$(node -p "JSON.parse(require('fs').readFileSync('$VERCEL_CONFIG/auth.json','utf8')).token")}"
  api() { curl -fsS -H "Authorization: Bearer $TOKEN" "https://api.vercel.com$1$( [[ "$1" == *\?* ]] && echo '&' || echo '?' )teamId=$VERCEL_ORG_ID"; }
  field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=eval("(j)=>"+process.argv[1])(JSON.parse(s));if(v!=null)console.log(v)})' "$1"; }
  vc() { VERCEL_ORG_ID="$VERCEL_ORG_ID" VERCEL_PROJECT_ID="$PROJECT" vercel "$@" --global-config "$VERCEL_CONFIG" --scope "$VERCEL_SCOPE" --cwd "$ROOT"; }
  # What serves production now: where a failed smoke test goes back to.
  live() { api "/v9/projects/$PROJECT" | field 'j.targets?.production?.url'; }
  # The project must exist: nothing below can make one.
  api "/v9/projects/$PROJECT" >/dev/null || die "the project $PROJECT cannot be read: nothing deployed"
fi

back() {
  say "going back"
  if [ "$TARGET" = mcp ]; then (cd apps/mcp && pnpm exec wrangler rollback --yes --message "smoke test failed");
  else
    local to="${1:-}"
    # Asked by hand: the newest ready production deployment that is not the live one.
    [ -n "$to" ] || { local now; now="$(live)"; to="$(api "/v6/deployments?projectId=$PROJECT&target=production&state=READY&limit=10" | field "j.deployments.map(d=>d.url).find(u=>u!=='$now')")"; }
    [ -n "$to" ] || die "no earlier deployment to go back to"
    vc rollback "$to" --yes --timeout 3m
    echo "live again: $to. A rollback stops new deployments from going live by themselves: the next scripts/deploy.sh $TARGET promotes its own."
  fi
}

if [ "$MODE" = rollback ]; then
  back
  # shellcheck disable=SC2086
  SMOKE_REQUIRE_KEYS=1 node scripts/smoke.ts $SMOKE
  exit 0
fi

say "the tree"
git fetch --quiet origin main
[ -z "$(git status --porcelain)" ] || die "the tree is not clean: commit and push, or deploy from a clean checkout of origin/main"
SHA="$(git rev-parse HEAD)"
[ "$SHA" = "$(git rev-parse origin/main)" ] || die "HEAD ($(git rev-parse --short HEAD)) is not origin/main ($(git rev-parse --short origin/main)): only main's head is deployed"
echo "origin/main ${SHA:0:7}, clean"

say "the checks"
pnpm install --frozen-lockfile
pnpm check
pnpm test

say "deploy $TARGET"
if [ "$TARGET" = mcp ]; then
  (cd apps/mcp && pnpm exec wrangler deploy)
else
  BEFORE="$(live)"
  # The CLI's whole output is shown; the deployment's own address is read out of it.
  URL="$(vc deploy --prod --yes --env DEPLOY_SHA="$SHA" 2>&1 | tee /dev/stderr | grep -oE 'https://[a-z0-9-]+\.vercel\.app' | tail -1)"
  [ -n "$URL" ] || die "the deploy gave no address"
  # After a rollback the host keeps new deployments off the domains until one is promoted.
  [ -z "$(api "/v9/projects/$PROJECT" | field 'j.autoAssignCustomDomains === false ? 1 : null')" ] || vc promote "$URL" --yes --timeout 3m
  echo "deployed $URL (before: $BEFORE)"
fi

say "smoke"
# shellcheck disable=SC2086
# A push that landed meanwhile deploys itself and is live after this one: then the commit running is main's newer head.
git fetch --quiet origin main
NOW="$(git rev-parse origin/main)"
[ "$NOW" = "$SHA" ] || echo "main moved to ${NOW:0:7} during this deploy: its own push deploys it"
if EXPECT_COMMIT="$NOW" SMOKE_REQUIRE_KEYS=1 node scripts/smoke.ts $SMOKE; then
  say "DONE: $TARGET runs ${NOW:0:7}, smoke test green"
else
  back "${BEFORE:-}"
  die "SMOKE TEST FAILED: $TARGET was put back to what ran before. Fix on main, then deploy again."
fi
