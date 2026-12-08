#!/bin/bash
# The public repository, built fresh, and the ONLY way to build it: the files of one commit of this repo (HEAD by
# default, never the working tree) written into a new folder, private paths left out, then one initial commit. The
# private history never leaves: the public repo starts here. Nothing is pushed; the owner creates the public repo
# and pushes the result himself. Reproducible: the same source commit gives the same files and the same public sha
# (fixed public author, the source commit's date), so a lost folder is rebuilt by running this again.
#   scripts/public-export.sh <new folder> [ref]      build, scan, commit (ref: a commit, default HEAD)
#   PRIVATE_TERMS=<file> scripts/public-export.sh …  also fail on any line of that file (names, emails, companies of
#                                                     the team's customers, one per line, kept outside the repo)
# It stops, and commits nothing, when a private path is present or when a scanner finds anything:
# gitleaks and trufflehog (secrets) when installed, the forbidden words below (files and commit identity), and
# PRIVATE_TERMS.
set -euo pipefail
OUT="${1:?usage: scripts/public-export.sh <new folder> [ref]}"
REF="${2:-HEAD}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
[ -e "$OUT" ] && { echo "$OUT exists: give a new folder" >&2; exit 2; }
SHA="$(git -C "$SRC" rev-parse --verify "$REF^{commit}")"
# The public commit's identity: the maintainer's GitHub no-reply address, never a private mailbox.
export GIT_AUTHOR_NAME="Alexandre Sarfati" GIT_AUTHOR_EMAIL="56165819+alexandre-sarfati@users.noreply.github.com"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
export GIT_AUTHOR_DATE="$(git -C "$SRC" show -s --format=%cI "$SHA")" GIT_COMMITTER_DATE="$(git -C "$SRC" show -s --format=%cI "$SHA")"

# Paths that never go public, whatever the commit holds: a team's instance, private notes, live data, proofs, the
# launch kit (posts and listings to submit by hand; server.json at the root is the public part), the founder's market map
# reader (kit/map.cjs reads a private product of his).
PRIVATE='^(instances/(?!example/|demo/)|kit/map(\.test)?\.cjs|kit/instances/(?!example\.)|trials/|proof/|deploy/|launch/|docs/qa-|docs/status\.md|\.env($|\.)(?!example)|\.vercel/)'
# Words that mean private data leaked into a public file (the first team's names, hosts, domains and workspaces, the
# founder's private products). BeReach itself is public: a channel with its own preset and guide (bereach.ai, its API and
# its webhook), so only its private side is forbidden: its team's domain and admin, its internal notes, the team's own
# supacrm workspace.
FORBIDDEN='bereach-durable|/in/bereach[/"?]|folow|berea\.ch|sarfati@|sarfati\.|33 ?6 ?75 ?04|benoudis|docduo|admin\.bereach|soreach|alesarfati|pimms|neon\.tech|upstash\.io/[a-z]|bk_[A-Za-z0-9]{20}'
# Files allowed to name the first team's public API (the LinkedIn connector reads it) or the owner as maintainer
# (apps/site/lib/site.ts holds the address of his own public site, which the landing links to).
ALLOW='^(apps/site/test/site\.test\.ts|apps/site/lib/site\.ts|kit/linkedin\.cjs|scripts/public-(export|sync)\.sh|SECURITY\.md|CODE_OF_CONDUCT\.md|README\.md|TRADEMARK\.md)$'

mkdir -p "$OUT"
cd "$SRC"
export PRIVATE ALLOW GIT_LITERAL_PATHSPECS=1 OUT
git ls-tree -r -z --name-only "$SHA" | perl -0ne 'print unless /$ENV{PRIVATE}/' |
  xargs -0 sh -c 'git archive --format=tar "$0" -- "$@" | tar -x -C "$OUT"' "$SHA"

cd "$OUT"
# the market map's reader is left out above: its test leaves the test script with it
perl -0pi -e 's# kit/map\.test\.cjs##' package.json
fail=0
left="$(find . -type f -not -path './.git/*' | sed 's#^\./##' | perl -ne 'print if /$ENV{PRIVATE}/' || true)"
[ -z "$left" ] || { echo "PRIVATE PATHS: $left" >&2; fail=1; }
hits="$(grep -rIniE "$FORBIDDEN" . --exclude-dir=.git --exclude-dir=node_modules -l | sed 's#^\./##' | perl -ne 'print unless /$ENV{ALLOW}/' || true)"
[ -z "$hits" ] || { echo "FORBIDDEN WORDS in:" >&2; for h in $hits; do grep -niE "$FORBIDDEN" "$h" | head -3 | sed "s#^#  $h:#" >&2; done; fail=1; }
if [ -n "${PRIVATE_TERMS:-}" ]; then
  terms="$(grep -rIniwF -f "$PRIVATE_TERMS" . --exclude-dir=.git -l | grep -v '^./pnpm-lock.yaml$' || true)"
  [ -z "$terms" ] || { echo "PRIVATE TERMS in: $terms" >&2; fail=1; }
fi
who="$GIT_AUTHOR_NAME <$GIT_AUTHOR_EMAIL> $GIT_COMMITTER_NAME <$GIT_COMMITTER_EMAIL>"
! printf '%s\n' "$who" | sed 's/56165819+alexandre-sarfati@users\.noreply\.github\.com//g' | grep -qiE "$FORBIDDEN" ||
  { echo "FORBIDDEN WORDS in the commit identity: $who" >&2; fail=1; }

git init -q -b main
git add -A
if command -v gitleaks >/dev/null; then gitleaks dir . --no-banner --redact -l warn >/dev/null || { echo "gitleaks: findings (gitleaks dir $OUT)" >&2; fail=1; }; else echo "gitleaks not installed: secrets not scanned by it" >&2; fi
if command -v trufflehog >/dev/null; then n="$(trufflehog filesystem . --no-update --results=verified,unknown --json 2>/dev/null | wc -l | tr -d ' ')"; [ "$n" = 0 ] || { echo "trufflehog: $n findings" >&2; fail=1; }; fi
[ "$fail" = 0 ] || { echo "NOT COMMITTED: fix the findings above in $SRC, delete $OUT, run again" >&2; exit 1; }

git -c commit.gpgsign=false -c core.hooksPath=/dev/null commit -q -m "Initial public release"
echo "$OUT: $(git ls-files | wc -l | tr -d ' ') files from ${SHA:0:7}, one commit ($(git rev-parse --short HEAD)), 0 findings. Next: create github.com/alexandre-sarfati/supacrm (empty), git remote add origin git@github.com:alexandre-sarfati/supacrm.git, git push -u origin main"
