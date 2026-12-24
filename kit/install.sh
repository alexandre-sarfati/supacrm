#!/bin/bash
# One member's install of the kit, on his own Mac user. Run it again at any time: it changes nothing that is right.
#   install.sh <workspace> <member> [--omp-profile <profile>] [--book <url>] [--key-file <file>] [--dry] [--no-doctor]
#   install.sh --uninstall [--purge] [--dry]
# <workspace>: the instance file <workspace>.json in ~/.gtmsync/instances (KIT_INSTANCES), else in instances/ beside this script. <member>: one of its `members`, as the
# book names its owners. What it does, in order:
#   1. checks node (24 or more), pnpm and python3
#   2. the book: its address (--book, else what the last install kept, else the instance file's `book`, else asked) and
#      the member's own key (--key-file, else the one already in the Keychain, else asked), stored in the Keychain
#      (service: the product's name, account KIT_BOOK_KEY). The key is never written to a file
#   3. writes ~/.gtmsync/instance.json (KIT_LOCAL elsewhere): who, which workspace, where the book is. No secret
#   4. gives the assistant the three skills: a folder each in its skill folder, holding two links (SKILL.md, from
#      skills/crm-*, and `kit`, this folder; the checkout itself holds no link, so nothing in it loops): omp
#      (~/.omp/[profiles/<profile>/]agent/skills) when --omp-profile is given or ~/.omp exists, else Claude Code
#      (~/.claude/skills); on omp, the book, gmail and calcom servers are added to its MCP config when absent
#   5. writes the two launchd jobs (the collector, the hourly run), off until `run.sh enable`
#   6. runs `run.sh doctor`: what is left to connect, one line each
# --dry: a test. Nothing is stored in the Keychain (the key is read from the environment, KIT_BOOK_KEY, and the doctor
#   flags it TEST ONLY) and launchd is not told. With a temporary HOME it touches nothing of a real install.
# --uninstall: takes away what this script made (links, MCP entries, jobs, the Keychain key, the local file's entries).
#   The state folder and the OAuth tokens stay unless --purge.
set -eu
# launchd and cron start with a bare PATH: the usual places are added. In front on macOS; on Linux behind, so that the
# caller's node stands before an old one of the system's.
USUAL="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if [ "$(uname)" = Darwin ]; then export PATH="$USUAL:$PATH"; else export PATH="$PATH:$USUAL"; fi
KIT="$(cd "$(dirname "$0")" && pwd -P)"
SKILLS="crm-listen crm-brief crm-next-action"

WORKSPACE=""; MEMBER=""; PROFILE=""; PROFILE_SET=""; BOOK=""; KEY_FILE=""; DRY=""; UNINSTALL=""; PURGE=""; DOCTOR=yes
while [ $# -gt 0 ]; do case "$1" in
  --omp-profile) PROFILE="${2:?--omp-profile needs a name}"; PROFILE_SET=yes; shift 2 ;;
  --book) BOOK="${2:?--book needs a url}"; shift 2 ;;
  --key-file) KEY_FILE="${2:?--key-file needs a file}"; shift 2 ;;
  --dry) DRY=yes; shift ;;
  --no-doctor) DOCTOR=""; shift ;;
  --uninstall) UNINSTALL=yes; shift ;;
  --purge) PURGE=yes; shift ;;
  -h|--help) sed -n 2,22p "$0"; exit 0 ;;
  -*) echo "unknown option $1 (install.sh --help)"; exit 2 ;;
  *) if [ -z "$WORKSPACE" ]; then WORKSPACE="$1"; elif [ -z "$MEMBER" ]; then MEMBER="$1"; else echo "one workspace and one member: $1 is a third word"; exit 2; fi; shift ;;
esac; done

say() { echo "  $*"; }
step() { echo; echo "$*"; }
die() { echo "STOPPED: $*" >&2; exit 1; }

# An empty folder and its empty parents, up to HOME.
prune() { local d="$1"; while [ -n "$d" ] && [ "$d" != "$HOME" ] && [ "$d" != / ] && [ "$d" != . ] && rmdir "$d" 2>/dev/null; do d="$(dirname "$d")"; done; return 0; }
LOCAL="${KIT_LOCAL:-$HOME/.gtmsync/instance.json}"
ACCOUNT="KIT_BOOK_KEY"
MAC=""; [ "$(uname)" != Darwin ] || MAC=yes
# One value of the local file, by dotted path; nothing when absent.
local_get() { [ -f "$LOCAL" ] || return 0; node -e 'const v = process.argv[2].split(".").reduce((o, k) => o?.[k], JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))); if (v != null) console.log(Array.isArray(v) ? v.join("\n") : v)' "$LOCAL" "$1"; }

command -v node >/dev/null || die "node is not installed: install Node 24 (https://nodejs.org), then run this again"

# ---- uninstall: only what an install recorded in the local file
if [ -n "$UNINSTALL" ]; then
  [ -f "$LOCAL" ] || { echo "nothing installed here: no $LOCAL"; exit 0; }
  eval "$(node "$KIT/names.cjs")"
  step "Uninstall${DRY:+ (dry: the Keychain and launchd are not touched)}"
  CLABEL="${KIT_LABEL/.hourly/.collect}"
  for label in "$KIT_LABEL" "$CLABEL"; do
    [ -n "$DRY" ] || launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
    rm -f "$HOME/Library/LaunchAgents/$label.plist" && say "job $label: removed"
  done
  PRUNE="$(local_get installed.skills | sed 's|/[^/]*$||' | sort -u) $(dirname "$(local_get installed.mcpJson)")"
  local_get installed.skills | while IFS= read -r link; do
    if [ -L "$link" ]; then case "$(readlink "$link")" in "$KIT"/skills/*) rm "$link"; say "skill removed: $link" ;; esac   # an install from before the folders
    elif [ "$(readlink "$link/kit" 2>/dev/null)" = "$KIT" ]; then rm "$link/kit" "$link/SKILL.md"; rmdir "$link" 2>/dev/null; say "skill removed: $link"; fi
  done
  MCP="$(local_get installed.mcpJson)"
  if [ -n "$MCP" ] && [ -f "$MCP" ]; then
    node -e 'const fs = require("fs"), [file, ...gone] = process.argv.slice(1); const j = JSON.parse(fs.readFileSync(file, "utf8")); for (const g of gone) delete j.mcpServers?.[g];
      if (Object.keys(j).length === 1 && !Object.keys(j.mcpServers ?? { x: 1 }).length) fs.rmSync(file); else fs.writeFileSync(file, JSON.stringify(j, null, 2) + "\n");' "$MCP" $(local_get installed.mcp)
    say "MCP servers removed from $MCP: $(local_get installed.mcp | tr '\n' ' ')"
  fi
  TOKENS="$(local_get tokens)"
  if [ -z "$DRY" ] && [ -n "$MAC" ]; then security delete-generic-password -s "$KIT_NAME" -a "$ACCOUNT" >/dev/null 2>&1 && say "the book's key: removed from the Keychain" || true
  elif [ -z "$DRY" ] && [ -f "$TOKENS/$ACCOUNT.key" ]; then rm "$TOKENS/$ACCOUNT.key"; say "the book's key: its file is removed"; fi
  if [ -n "$PURGE" ]; then
    rm -rf "$KIT_STATE"; say "state folder removed: $KIT_STATE"
    [ -n "$TOKENS" ] && [ "$(local_get installed.tokens)" = yes ] && { rm -rf "$TOKENS"; say "tokens removed: $TOKENS"; }
  else say "kept (remove with --purge): the state folder $KIT_STATE${TOKENS:+, the tokens $TOKENS}"; fi
  # The local file loses what the install wrote; what the member added himself (a call tool, WhatsApp) stays.
  node -e 'const fs = require("fs"), f = process.argv[1], j = JSON.parse(fs.readFileSync(f, "utf8")); for (const k of j.installed?.keys ?? []) delete j[k]; delete j.installed;
    if (Object.keys(j).length) { fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); console.log(`  ${f}: what the install wrote is removed; yours kept (${Object.keys(j).join(", ")})`); } else { fs.rmSync(f); console.log(`  ${f}: removed`); }' "$LOCAL"
  # Folders the install made are removed when nothing else lives in them.
  for d in $PRUNE "$(dirname "$LOCAL")" "$HOME/Library/LaunchAgents" "$(dirname "$KIT_STATE")"; do prune "$d"; done
  echo; echo "Uninstalled. The kit folder itself ($KIT) is yours to delete."
  exit 0
fi

# ---- 1. the tools
[ -n "$WORKSPACE" ] && [ -n "$MEMBER" ] || { sed -n 2,4p "$0"; exit 2; }
step "1. Tools"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 24 ] || die "node $(node -v) is too old: the kit needs Node 24 or more"
say "node $(node -v)"
command -v pnpm >/dev/null || die "pnpm is not installed: npm install -g pnpm, then run this again"
say "pnpm: $(command -v pnpm)"
command -v python3 >/dev/null || die "python3 is not installed (the sign-ins and the run ledger need it): ${MAC:+xcode-select --install}${MAC:-install python3 with your package manager}"
# Without the time zone files every zone reads as UTC, silently: the hourly window would move.
[ -n "$MAC" ] || [ -e /usr/share/zoneinfo/Europe/Paris ] || die "the time zone files are missing: install the tzdata package"
say "python3 $(python3 -c 'import platform; print(platform.python_version())')"

# A team's own instance file lives outside the checkout (KIT_INSTANCES, default ~/.gtmsync/instances); the kit's
# instances/ holds only the example. Start yours: cp kit/instances/example.json ~/.gtmsync/instances/<workspace>.json
INSTANCES="${KIT_INSTANCES:-$HOME/.gtmsync/instances}"
INSTANCE="$INSTANCES/$WORKSPACE.json"; [ -f "$INSTANCE" ] || INSTANCE="$KIT/instances/$WORKSPACE.json"
if [ ! -f "$INSTANCE" ]; then
  # A new team: its own file, copied from the example with this member as its one member, to fill later (INSTALL.md).
  [ -n "$BOOK" ] || die "no workspace \"$WORKSPACE\" on this Mac: give --book <the book's address> and a file is made for it from $KIT/instances/example.json"
  INSTANCE="$INSTANCES/$WORKSPACE.json"; mkdir -p "$INSTANCES"
  node -e 'const fs = require("fs"), [from, to, member, book] = process.argv.slice(1); const i = JSON.parse(fs.readFileSync(from, "utf8"));
const first = Object.values(i.members ?? {})[0] ?? {};
fs.writeFileSync(to, JSON.stringify({ ...i, book, caps: { [member]: 5 }, members: { [member]: first } }, null, 1) + "\n")' "$KIT/instances/example.json" "$INSTANCE" "$MEMBER" "$BOOK"
  say "instance: made $INSTANCE from the example; fill it with your product and your name (INSTALL.md)"
fi
MEMBERS="$(node -p 'Object.keys(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).members ?? {}).join(", ")' "$INSTANCE")"
node -e 'process.exit(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).members?.[process.argv[2]] ? 0 : 1)' "$INSTANCE" "$MEMBER" \
  || die "workspace \"$WORKSPACE\" holds no member \"$MEMBER\" (it holds: ${MEMBERS:-none}). Add him under \`members\` in $INSTANCE"
SERVER="$(node -p 'require(process.argv[1]).server' "$KIT/names.cjs" 2>/dev/null)"
PRODUCT="$(node -p 'require(process.argv[1]).name' "$KIT/names.cjs" 2>/dev/null)" || die "the kit is not inside its checkout (packages/rules/src/product.ts is missing beside it)"

# ---- 2. the book: its address, and the member's key in the Keychain
step "2. The book"
[ -n "$BOOK" ] || BOOK="$(local_get book)"
[ -n "$BOOK" ] || BOOK="$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).book ?? ""' "$INSTANCE")"
if [ -z "$BOOK" ]; then [ -t 0 ] || die "the book's address is not known: give --book <url>"; read -r -p "  The book's address (https://...): " BOOK; fi
BOOK="${BOOK%/}"; BOOK="${BOOK%/mcp}"
case "$BOOK" in https://*|http://localhost*|http://127.0.0.1*) ;; *) die "the book's address must start with https://: $BOOK" ;; esac
say "address: $BOOK"
if [ -n "$DRY" ]; then
  [ -n "${KIT_BOOK_KEY:-}" ] && say "key: TEST ONLY, read from the environment (KIT_BOOK_KEY); nothing stored in the Keychain" \
    || say "key: TEST ONLY, none given: export KIT_BOOK_KEY=<the member's key> before run.sh doctor"
else
  KEY=""
  # Where there is no Keychain, a file beside the sign-in tokens, readable by its owner alone (names.cjs, `secret`).
  STORED="$(local_get tokens)"; STORED="${STORED:-$(dirname "$LOCAL")/tokens}/$ACCOUNT.key"
  if [ -n "$KEY_FILE" ]; then KEY="$(tr -d '[:space:]' < "$KEY_FILE")"; [ -n "$KEY" ] || die "$KEY_FILE is empty"
  elif [ -n "$MAC" ] && security find-generic-password -s "$PRODUCT" -a "$ACCOUNT" -w >/dev/null 2>&1; then say "key: already in the Keychain, kept"
  elif [ -z "$MAC" ] && [ -s "$STORED" ]; then say "key: already in $STORED, kept"
  else [ -t 0 ] || die "no key of the book stored: give --key-file <file holding your key>"
    read -r -s -p "  Your own key of the book (bk_..., asked from whoever runs the workspace; not shown): " KEY; echo; [ -n "$KEY" ] || die "no key given"; fi
  if [ -z "$KEY" ]; then :
  elif [ -n "$MAC" ]; then security add-generic-password -U -s "$PRODUCT" -a "$ACCOUNT" -w "$KEY"; say "key: stored in the Keychain (service $PRODUCT, account $ACCOUNT)"
  else mkdir -p "$(dirname "$STORED")"; chmod 700 "$(dirname "$STORED")"; (umask 077; printf '%s\n' "$KEY" > "$STORED"); chmod 600 "$STORED"; say "key: stored in $STORED (mode 600: no Keychain on this system)"; fi
fi

# ---- 3 and 4. where the assistant keeps its skills, the local file, the links
if [ -n "$PROFILE_SET" ] || [ -d "$HOME/.omp" ]; then
  ASSISTANT=omp; BASE="$HOME/.omp/${PROFILE:+profiles/$PROFILE/}agent"; SKILL_DIR="$BASE/skills"; MCP="$BASE/mcp.json"
elif [ -d "$HOME/.claude" ] || command -v claude >/dev/null; then
  ASSISTANT=claude; SKILL_DIR="$HOME/.claude/skills"; MCP=""
else die "no assistant found: neither ~/.omp nor ~/.claude. Install omp or Claude Code, or give --omp-profile <profile>"; fi

step "3. Your settings: $LOCAL"
mkdir -p "$(dirname "$LOCAL")" "$SKILL_DIR"
TOKENS="$(local_get tokens)"; MADE_TOKENS="$(local_get installed.tokens)"
[ -n "$TOKENS" ] || { TOKENS="$(dirname "$LOCAL")/tokens"; MADE_TOKENS=yes; }
mkdir -p "$TOKENS"; chmod 700 "$TOKENS"
LINKS=""; for s in $SKILLS; do LINKS="$LINKS$SKILL_DIR/$s"$'\n'; done
node - "$LOCAL" "$WORKSPACE" "$MEMBER" "$BOOK" "$INSTANCE" "$TOKENS" "$ASSISTANT" "$PROFILE" "$KIT" "$LINKS" "$MADE_TOKENS" "$DRY" <<'JS'
const fs = require("fs"), [file, workspace, member, book, instance, tokens, assistant, profile, kit, links, madeTokens, dry] = process.argv.slice(2);
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
const set = { workspace, member, book, instance, tokens, assistant, ...(profile ? { profile } : {}) };
// cal.com is read by the kit's scripts with their own token (mcp/oauth.py), whatever the assistant is.
const servers = { ...old.servers, calcom: old.servers?.calcom ?? { url: "https://mcp.cal.com/mcp", headers: { Authorization: `!python3 '${kit}/mcp/oauth.py' header calcom` } } };
// What this install wrote, so an uninstall takes away that and nothing the member added himself.
const keys = [...new Set([...(old.installed?.keys ?? []), ...Object.keys(set).filter(k => !(k in old)), ...(old.servers ? [] : ["servers"])])];
const installed = { ...old.installed, at: new Date().toISOString(), keys, skills: links.trim().split("\n"), ...(madeTokens ? { tokens: "yes" } : {}) };
if (dry) installed.test = true; else delete installed.test;
fs.writeFileSync(file, JSON.stringify({ ...old, ...set, servers, installed }, null, 2) + "\n", { mode: 0o600 });
JS
say "member $MEMBER of $WORKSPACE; tokens in $TOKENS; no secret in this file"

step "4. The three skills, for $ASSISTANT: $SKILL_DIR"
for s in $SKILLS; do
  link="$SKILL_DIR/$s"
  if [ -L "$link" ]; then rm "$link"; fi   # an install from before the folders: one link into the checkout
  if [ -e "$link" ] && [ "$(readlink "$link/kit" 2>/dev/null)" != "$KIT" ]; then die "$link exists and is not this kit's: move it away, then run this again"; fi
  mkdir -p "$link"; ln -sfn "$KIT/skills/$s/SKILL.md" "$link/SKILL.md"; ln -sfn "$KIT" "$link/kit"; say "$s -> $KIT/skills/$s"
done
if [ "$ASSISTANT" = omp ]; then
  ADDED="$(node - "$MCP" "$LOCAL" "$KIT" "$SERVER" "$BOOK" "$TOKENS" <<'JS'
const fs = require("fs"), [file, local, kit, product, book, tokens] = process.argv.slice(2);
const j = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
j.mcpServers ??= {};
const ours = {
	[product]: { type: "http", url: `${book}/mcp`, headers: { Authorization: `!node '${kit}/names.cjs' bearer` } },
	gmail: { type: "stdio", command: "node", args: [`${kit}/mcp/gmail.cjs`] },
	calcom: { type: "http", url: "https://mcp.cal.com/mcp", headers: { Authorization: `!KIT_TOKENS='${tokens}' python3 '${kit}/mcp/oauth.py' header calcom` } },
};
const added = Object.keys(ours).filter(k => !j.mcpServers[k]);
for (const k of added) j.mcpServers[k] = ours[k];
if (added.length) fs.writeFileSync(file, JSON.stringify(j, null, 2) + "\n", { mode: 0o600 });
const l = JSON.parse(fs.readFileSync(local, "utf8"));
l.installed.mcpJson = file; l.installed.mcp = [...new Set([...(l.installed.mcp ?? []), ...added])];
fs.writeFileSync(local, JSON.stringify(l, null, 2) + "\n");
console.log(added.join(", "));
JS
)"
  say "MCP servers in $MCP: ${ADDED:-none added (already there)}; the key is read at each start, never written there"
else
  say "Claude Code: add the book once, then sign in with your key when it asks:"
  say "  claude mcp add -s user --transport http $SERVER $BOOK/mcp"
  say "  claude mcp add -s user gmail -- node $KIT/mcp/gmail.cjs"
  say "  claude mcp add -s user --transport http calcom https://mcp.cal.com/mcp"
fi

# ---- 5. the two jobs, written and off
step "5. The collector and the hourly run"
if [ "$(uname)" = Darwin ]; then
  KIT_NO_LAUNCHD="$DRY" "$KIT/run.sh" install | sed 's/^/  /'
  [ -z "$DRY" ] || say "TEST ONLY: launchd was not told"
  say "they start only when you say so: $KIT/run.sh enable"
else say "no launchd on this system: $KIT/run.sh enable prints the two lines for your crontab"; fi

# ---- 6. the doctor
if [ -n "$DOCTOR" ]; then
  step "6. The doctor: what is left to connect"
  "$KIT/run.sh" doctor | sed 's/^/  /' || true
fi
echo; echo "Installed. Next: INSTALL.md, step 3 (connect Gmail, WhatsApp, cal.com), then: $KIT/run.sh doctor"
