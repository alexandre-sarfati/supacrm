#!/bin/bash
# Sends one commit of this repo to the public repository, as ONE new commit on top of what is already public.
# Append-only: nothing public is ever rewritten and nothing is forced, so a push somebody else made meanwhile makes
# this stop instead of erasing it (run it again). The files are built by scripts/public-export.sh, the only builder:
# private paths left out, every scanner run, and nothing is sent unless it ends with 0 findings.
#   scripts/public-sync.sh [ref] [message]     ref: a commit (default HEAD); message: the public commit's subject
#   PUBLIC_REMOTE=<url> scripts/public-sync.sh  another address for the public repo (an SSH host alias, a fork)
#   PRIVATE_TERMS=<file> scripts/public-sync.sh  passed on to the export
# The public repo is empty: the export's single initial commit is pushed as it is. Otherwise the public tree is
# replaced by the export's and committed; identical trees send nothing.
set -euo pipefail
REF="${1:-HEAD}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
REMOTE="${PUBLIC_REMOTE:-git@github.com:alexandre-sarfati/supacrm.git}"
SHA="$(git -C "$SRC" rev-parse --verify "$REF^{commit}")"
MSG="${2:-Update $(git -C "$SRC" show -s --format=%cs "$SHA")}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

"$SRC/scripts/public-export.sh" "$TMP/export" "$SHA"

rc=0; git ls-remote --exit-code --heads "$REMOTE" main >/dev/null || rc=$?
case "$rc" in
  0) ;;
  2) git -C "$TMP/export" push "$REMOTE" main:main
     echo "public repo was empty: pushed the initial commit from ${SHA:0:7}"; exit 0 ;;
  *) echo "cannot read $REMOTE (does the repo exist, is the key allowed?)" >&2; exit 1 ;;
esac

git clone -q --branch main "$REMOTE" "$TMP/public"
cd "$TMP/public"
git rm -rq --ignore-unmatch . >/dev/null
git -C "$TMP/export" archive HEAD | tar -x -C "$TMP/public"
git add -A
if git diff --cached --quiet; then echo "public repo already holds ${SHA:0:7}: nothing to send"; exit 0; fi
export GIT_AUTHOR_NAME="Alexandre Sarfati" GIT_AUTHOR_EMAIL="56165819+alexandre-sarfati@users.noreply.github.com"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
git -c commit.gpgsign=false -c core.hooksPath=/dev/null commit -q -m "$MSG"
git push origin main            # never --force: a refusal means the public repo moved, run this again
echo "public repo: $(git rev-parse --short HEAD) \"$MSG\" from ${SHA:0:7} ($(git diff --shortstat HEAD~1 HEAD | sed 's/^ //'))"
