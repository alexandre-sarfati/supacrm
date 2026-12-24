#!/usr/bin/env bash
# From an empty folder to a running copy, as a stranger does it (no .env), then what must hold: the start is quick, the
# README's first commands answer, a forged session and a call without a key are refused, a backup restores every row
# (with the guide's own commands), and an upgrade from the previous release keeps the stored secrets.
#
#   scripts/try-empty.sh                     # tries ghcr.io/alexandre-sarfati/supacrm:latest
#   IMAGE=<ref> PREVIOUS=0.2.7 PORT=3999 scripts/try-empty.sh
#
# The files tried are this checkout's tracked files. Needs Docker, git, curl, openssl. It removes its own containers and volumes.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO=https://github.com/alexandre-sarfati/supacrm
IMAGE="${IMAGE:-ghcr.io/alexandre-sarfati/supacrm:latest}"
export PORT="${PORT:-3405}"
BASE="http://localhost:$PORT"
# A stranger has none of these, whatever this shell holds.
unset SECRETS_KEY OWNER_KEY PG_PORT TEAM_NAME OWNER_NAME OWNER_EMAIL SYNC_MINUTES COMPOSE_FILE

WORK="$(mktemp -d)"
ID="try$$"
FIRST="$ID-first" SECOND="$ID-second" OLD="$ID-old"

die() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "ok: $*"; }
# `in_project <name> <command…>`: docker compose in that project's folder, as somebody standing in it would type it.
in_project() { local name="$1"; shift; (cd "$WORK/$name" && COMPOSE_PROJECT_NAME="$name" "$@"); }

cleanup() {
  local status=$? name
  for name in "$FIRST" "$SECOND" "$OLD"; do
    [ -f "$WORK/$name/docker-compose.yml" ] || continue
    [ "$status" = 0 ] || { echo "--- $name"; in_project "$name" docker compose logs --tail 20 supacrm || true; }
    in_project "$name" docker compose down -v --remove-orphans >/dev/null 2>&1 || true
  done
  rm -rf "$WORK"
}
trap cleanup EXIT

# The tracked files alone, so no .env: what a stranger clones.
checkout() { mkdir "$1"; (cd "$ROOT" && git ls-files -z | tar --null -T - -cf -) | tar -xf - -C "$1"; }
# The compose file of a checkout, on the image to try and never building in its place.
pin() { sed -i.bak -e "s|image: ghcr.io/alexandre-sarfati/supacrm:.*|image: $2|" -e '/^    build: \.$/d' "$1/docker-compose.yml"; rm "$1/docker-compose.yml.bak"; grep -qF "image: $2" "$1/docker-compose.yml" || die "no image line to pin in docker-compose.yml"; }
# The first fenced block of a kind (`bash`, or none) after a line that holds `mark`.
block() { awk -v mark="$2" -v fence="\`\`\`$3" 'index($0, mark) { seen = 1 } seen && !inside && $0 == fence { inside = 1; next } inside && $0 == "```" { exit } inside' "$1"; }

# The status of a GET of the whole book with a session cookie signed under `key`, for the purpose the image signs its
# sessions for (`session3`…: it changes when every open session has to end).
with_cookie() {
  local body sig
  body="$(printf '{"w":"demo","m":"alexandre","x":%s000}' "$(($(date +%s) + 600))" | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
  sig="$(printf %s "$body" | openssl dgst -sha256 -hmac "$purpose:$1" -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
  curl -s -o /dev/null -w '%{http_code}' -H "cookie: gtmsync_session=$body.$sig" "$BASE/view/people.csv"
}

# Every table with its number of rows and a fingerprint of them.
rows() {
  in_project "$1" docker compose exec -T postgres psql -U postgres -d book -At -v ON_ERROR_STOP=1 <<'SQL'
SELECT format('SELECT %L, count(*), md5(coalesce(string_agg(t::text, chr(10) ORDER BY t::text), %L)) FROM %I t;', tablename, '', tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename \gexec
SQL
}
# The demo's stored secrets, opened by the app's own code with the key that copy runs with.
opened_secrets() {
  in_project "$1" docker compose exec -T supacrm sh -c 'cd packages/core && node --input-type=module -e "
    await import(\"./src/dotenv.ts\");
    const { openDb, secrets, workspace } = await import(\"@gtmsync/db\");
    const d = openDb(process.env.DATABASE_URL, 1);
    console.log(JSON.stringify(await secrets(d, (await workspace(d, \"demo\")).id)));
    process.exit(0);
  "'
}
store_secret() { in_project "$1" docker compose exec -T -e TRY_TOKEN="$2" supacrm pnpm -s cli secret demo TRY_TOKEN >/dev/null; }

# ---- the first start, and the README's first commands
checkout "$WORK/$FIRST"
[ ! -e "$WORK/$FIRST/.env" ] || die "the checkout carries a .env"
pin "$WORK/$FIRST" "$IMAGE"
readme="$WORK/$FIRST/README.md"

prompt_url="$(block "$readme" '' '' | grep -o 'https://[^ ]*' | head -1)"
[ -n "$prompt_url" ] || die "no address in the README's first block"
page="$(curl -fsSL --max-time 30 "$prompt_url")" && grep -qi supacrm <<<"$page" || die "the README's first command points at $prompt_url, which answers nothing"
ok "$prompt_url answers"

commands="$(block "$readme" '' bash | grep -v '^git clone ')"
up="$(grep '^docker compose up' <<<"$commands")" || die "the README no longer starts with docker compose up"
start=$SECONDS
in_project "$FIRST" bash -ec "$up" || die "the start failed: $up"
took=$((SECONDS - start))
[ "$took" -le 90 ] || die "the start took $took s (limit 90)"
ok "started in $took s"

said="$(in_project "$FIRST" bash -ec "$(grep -v '^docker compose up' <<<"$commands")")"
key="$(grep -o 'bk_[0-9a-f]\{40\}' <<<"$said" | head -1)" || die "the README's key command printed no key"
call='{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"supacrm_ask","arguments":{}}}'
mcp() { curl -s --max-time 30 "$BASE/mcp" -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d "$call" "$@"; }
answer="$(mcp -H "authorization: Bearer $key")"
grep -q 'todo' <<<"$answer" || die "supacrm_ask with the new key answered nothing: ${answer:0:300}"
ok "the README's key opens /mcp and supacrm_ask answers"

# ---- what a stranger is refused
status="$(mcp -o /dev/null -w '%{http_code}')"
[ "$status" = 401 ] || die "/mcp without a key answered $status, not 401"
ok "/mcp without a key: 401"

real="$(in_project "$FIRST" docker compose exec -T supacrm cat /app/data/secrets_key)" || die "no key file in the volume"
purpose="$(in_project "$FIRST" docker compose exec -T supacrm grep -o 'signed("session[0-9]*"' packages/core/src/http/session.ts | grep -o 'session[0-9]*')" || die "the image's session.ts no longer says what it signs a session for: this script has to follow it"
status="$(with_cookie "$real")"
[ "$status" = 200 ] || die "control: a cookie signed with the volume's key answered $status, not 200: the forged one below would prove nothing"
for public in only-for-a-local-try change-me-openssl-rand-hex-32 your-own-key; do
  status="$(with_cookie "$public")"
  [ "$status" = 401 ] || die "a cookie signed with \"$public\", printed in the repository, answered $status, not 401"
done
ok "session cookie: 200 under the volume's key, 401 under each key printed in the repository"

# ---- backup here, restore on a second install, with the guide's commands
store_secret "$FIRST" "kept-$(openssl rand -hex 8)"
secrets_before="$(opened_secrets "$FIRST")"
rows_before="$(rows "$FIRST")"
guide="$WORK/$FIRST/docs/self-host.md"
backup="$(block "$guide" '**Back up**' bash)"
restore="$(block "$guide" '**Restore**' bash)"
[ -n "$backup" ] && [ -n "$restore" ] || die "the guide's backup or restore commands were not found"
in_project "$FIRST" bash -ec "$backup" || die "the guide's backup failed"
in_project "$FIRST" docker compose stop >/dev/null 2>&1
checkout "$WORK/$SECOND"
pin "$WORK/$SECOND" "$IMAGE"
cp "$WORK/$FIRST/supacrm.dump" "$WORK/$FIRST/supacrm.env" "$WORK/$SECOND/"
in_project "$SECOND" bash -ec "$restore" || die "the guide's restore failed"
rows_after="$(rows "$SECOND")"
[ "$rows_before" = "$rows_after" ] || die "the restore differs (table|rows|fingerprint):
$(diff <(echo "$rows_before") <(echo "$rows_after") || true)"
[ "$(opened_secrets "$SECOND")" = "$secrets_before" ] || die "the stored secrets do not open the same after the restore"
ok "backup and restore: $(wc -l <<<"$rows_before" | tr -d ' ') tables, the same rows; the secrets open"
in_project "$SECOND" docker compose down -v >/dev/null 2>&1

# ---- an upgrade from the previous release
if [ -z "${PREVIOUS:-}" ]; then
  # The highest version tag that is not the commit being tried.
  here="$(git -C "$ROOT" rev-parse HEAD)"
  PREVIOUS="$(git ls-remote --tags "$REPO" 'v*' | awk -v here="$here" '{ tag = $2; sub("refs/tags/v", "", tag); if (sub("\\^\\{\\}$", "", tag)) commit[tag] = $1; else if (!(tag in commit)) commit[tag] = $1 } END { for (t in commit) if (commit[t] != here) print t }' | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)"
  [ -n "$PREVIOUS" ] || die "no previous release found at $REPO"
fi
git clone -q --depth 1 --branch "v$PREVIOUS" "$REPO" "$WORK/$OLD" 2>/dev/null || die "no release v$PREVIOUS at $REPO"
pin "$WORK/$OLD" "ghcr.io/alexandre-sarfati/supacrm:$PREVIOUS"
in_project "$OLD" docker compose up -d --wait >/dev/null 2>&1 || die "v$PREVIOUS did not start"
store_secret "$OLD" "kept-$(openssl rand -hex 8)"
secrets_before="$(opened_secrets "$OLD")"
grep -q TRY_TOKEN <<<"$secrets_before" || die "v$PREVIOUS stored no secret"
# What `git pull` brings: the new compose file and what it mounts.
cp "$WORK/$FIRST/docker-compose.yml" "$WORK/$OLD/"
cp "$WORK/$FIRST/scripts/pg-init.sql" "$WORK/$OLD/scripts/"
in_project "$OLD" docker compose up -d --wait >/dev/null 2>&1 || die "the upgrade from v$PREVIOUS did not start"
[ "$(opened_secrets "$OLD")" = "$secrets_before" ] || die "the upgrade from v$PREVIOUS lost the stored secrets"
ok "upgrade from v$PREVIOUS: the stored secrets open"
