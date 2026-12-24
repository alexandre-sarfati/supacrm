#!/bin/bash
# The unattended run (agents.md): scripts, and one headless omp session when judgment is needed, started by launchd each hour.
#   run.sh dry       one run in observe mode: reads only, report written, nothing saved anywhere else
#   run.sh live      one run now that writes briefs, next actions and the cards of today.md (nothing is ever sent by a run)
#   run.sh dry|live "<person>"   the same for one person now (name, email or key), whatever the queue says
#   KIT_NOTE="..." run.sh dry  one sentence added to that run's orders (never widens what the guard lets through)
#   run.sh tick      what launchd calls: a live run, only Mon-Sat 08:00-19:00 in the instance's timezone
#   run.sh collect-on    the collector under launchd: collect.cjs every 5 minutes, no model (what is new on every
#                        channel, written to the book as facts)      run.sh collect-off   stop it
#   run.sh install   write both launchd jobs (the hourly run, the collector), off
#   run.sh enable    turn the hourly schedule and the collector on      run.sh disable   turn both off
#   run.sh status    schedule state, the collector and its last pass, today's runs, the last report
#   run.sh doctor    every link of the chain, one line each: OK, or the exact fix (also the first step of every run)
#   run.sh review    REVIEW alone, read only: reality against the pipeline, findings.json and its summary
#   run.sh digest    the last 7 days in 5 lines, from the run ledger (runs.jsonl)
# Every run, in order, each a script but one: doctor (red = stop before any write) -> the market map and the personas
# (map.cjs, persona.cjs, and avatars.cjs beside them, the day's first run) -> REVIEW (review.cjs) -> the rules on what the collector wrote (next.cjs --plan) -> the briefs
# (brief.cjs) -> the session, ONLY when something needs judgment (hourly.md: a finding no rule settles, a reply to
# read, the day's sweep) -> the cards (next.cjs --due, kept in today.md) -> REVIEW again -> the digest (runs.py report).
# The lines of what happened are the collector's. A quiet hour runs no model session at all.
# The report is a digest of 6 short lines at most: new, prepared, broken. What waits for the founder is in today.md
# only (his cards, his questions, the read-only lines), which his assistant reads to him in chat: no other file asks him anything.
# A run is bounded by its length and by the people it prepares, never by what the model costs.
set -u
# launchd and cron start with a bare PATH: the usual places are added. In front on macOS; on Linux behind, so that the
# caller's node stands before an old one of the system's.
USUAL="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
if [ "$(uname)" = Darwin ]; then export PATH="$USUAL:$PATH"; else export PATH="$PATH:$USUAL"; fi
KIT="$(cd "$(dirname "$0")" && pwd)"
# Every name (the product's, its server and two tools, the state folder, the launchd label, the timezone, the title)
# comes from names.cjs: environment first (KIT_SERVER, KIT_ASK, KIT_LOG, KIT_STATE, KIT_TZ), else the product's name
# and the instance file. KIT_PROFILE: the founder's omp profile (none: the default one); a second founder has his own.
# KIT_PROFILE, KIT_INSTANCE and KIT_TOKENS unset are read from the founder's local file (names.cjs: profile, instance, tokens).
# What the founder set himself is what the schedule keeps; the rest is derived again at each run (a rename follows).
KEPT=""; for v in KIT_NAME KIT_PROFILE KIT_STATE KIT_SERVER KIT_ASK KIT_LOG KIT_TOKENS KIT_INSTANCE KIT_LOCAL KIT_MCP_JSON KIT_TZ; do [ -n "${!v:-}" ] && KEPT="$KEPT $v"; done
names="$(node "$KIT/names.cjs")" || { echo "names.cjs failed: $names"; exit 2; }
eval "$names"
STATE="$KIT_STATE"; LABEL="$KIT_LABEL"; PROFILE="${KIT_PROFILE:-}"
# Keep headless transcripts out of the desktop's shared session index.
SESSIONS="$STATE/omp-sessions"
# The instance in words (ICP, offers, rules of this customer): beside the instance json, same name, .md.
INSTANCE_MD="${KIT_INSTANCE%.json}.md"
export KIT_PROFILE KIT_INSTANCE KIT_STATE KIT_NAME KIT_SERVER KIT_ASK KIT_LOG KIT_TOKENS KIT_TZ
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
CLABEL="${LABEL/.hourly/.collect}"; CPLIST="$HOME/Library/LaunchAgents/$CLABEL.plist"
DOMAIN="gui/$(id -u)"
RUN_TIME="${KIT_RUN_TIME:-25m}"
LEAD_MODEL="${KIT_LEAD_MODEL:-anthropic/claude-sonnet-5-5}"   # the session of hourly.md; its subagents use the profile's task model
mkdir -p "$STATE/logs" "$STATE/reports"

today() { TZ="$KIT_TZ" date +%F; }
RUNS="$KIT/runs.py"

write_plist() { local kit="${KIT//&/&amp;}"; cat > "$PLIST" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- $KIT_TITLE: the assistant kit's hourly run (agents.md). Fires at minute 0 of every hour; run.sh tick
     itself keeps only Mon-Sat 08:00-19:00 $KIT_TZ. On: run.sh enable. Off: run.sh disable. -->
<plist version="1.0"><dict>
<key>Label</key><string>$LABEL</string>
<key>ProgramArguments</key><array><string>/bin/bash</string><string>$kit/run.sh</string><string>tick</string></array>
<key>EnvironmentVariables</key><dict>$(for v in $KEPT; do printf '<key>%s</key><string>%s</string>' "$v" "${!v//&/&amp;}"; done)</dict>
<key>StartCalendarInterval</key><dict><key>Minute</key><integer>0</integer></dict>
<key>StandardOutPath</key><string>$STATE/logs/launchd.log</string>
<key>StandardErrorPath</key><string>$STATE/logs/launchd.log</string>
<key>ProcessType</key><string>Background</string>
</dict></plist>
P
}

LOCK="$STATE/lock"
run() { # $1 = dry | live, $2 = optional person (name, email or key): prepare that one, whatever the queue says
  local mode="$1" who="${2:-}" ts day lock="$LOCK" log rc=0 t0 session=none
  [ -e "$STATE/STOP" ] && { echo "STOP file present ($STATE/STOP): no run"; return 0; }
  day="$(today)"
  if ! mkdir "$lock" 2>/dev/null; then
    if [ -n "$(find "$lock" -maxdepth 0 -mmin +45)" ]; then rmdir "$lock"; mkdir "$lock"; else
      echo "$(date -u +%FT%TZ) a run is still going: no second run" | tee -a "$STATE/logs/skipped.log"; return 0; fi
  fi
  trap 'rmdir "$LOCK" 2>/dev/null' EXIT
  ts="$(TZ="$KIT_TZ" date +%FT%H%M)"; log="$STATE/logs/$ts-$mode"; t0="$(date +%s)"
  export KIT_RUN_MODE="$mode"
  # The day's first live run that got past the doctor: the one that reads the market map and sweeps (sweep.md).
  local first=no
  grep -q "\"day\": \"$day\".*\"mode\": \"live\".*\"exit\": 0" "$STATE/runs.jsonl" 2>/dev/null || first=yes
  # The day's sweep is owed on that first run, and again on the next run while the one before left inbound.json
  # unwritten (its ledger row says `"sweep": "missed"`): three tries a day, then it waits for the founder (the issue).
  local sweep="$first" missed
  missed="$(grep -c "\"day\": \"$day\".*\"mode\": \"live\".*\"sweep\": \"missed\"" "$STATE/runs.jsonl" 2>/dev/null)"
  if [ "${missed:-0}" -gt 0 ] && [ "${missed:-0}" -lt 3 ] && ! grep -q "\"day\": \"$day\".*\"mode\": \"live\".*\"sweep\": \"done\"" "$STATE/runs.jsonl" 2>/dev/null; then sweep=yes; fi
  unset KIT_SWEEP
  rm -f "$STATE/report-latest.txt"
  # A connection that drops for a minute at the full hour must not cost the hour: a live run asks the doctor three
  # times, a minute apart, before it stops.
  local try healthy=no
  for try in 1 2 3; do
    node "$KIT/doctor.cjs" > "$log.doctor" 2>&1 && { healthy=yes; break; }
    [ "$mode" = live ] && [ "$try" -lt 3 ] || break
    sleep "${KIT_DOCTOR_WAIT:-60}"
  done
  if [ "$healthy" = no ]; then
    { echo "DOCTOR RED: the run stopped before reading or writing anything. Fix, then: run.sh doctor"; grep -A1 '^RED' "$log.doctor"; } > "$STATE/reports/$ts-$mode.txt"
    python3 "$RUNS" record "$STATE/runs.jsonl" "$day" "$ts" "$mode" 3 "$STATE/reports/$ts-$mode.txt" "$STATE"
    cat "$STATE/reports/$ts-$mode.txt"; return 3
  fi
  if [ -n "$who" ]; then
    # One person, asked for by the founder: their brief, then their card. No session.
    node "$KIT/brief.cjs" "$who" > "$log.brief" 2>&1
    node "$KIT/next.cjs" "$who" > "$log.next" 2>&1 || echo "next.cjs: not prepared" >> "$log.next"
  else
    # 1. The market map, once a day: its new cold leads are on the to-do this run reads.
    [ "$first" = yes ] && { node "$KIT/map.cjs" > "$log.map" 2>&1 || echo "map.cjs failed: $(tail -1 "$log.map")" >> "$log.map"; }
    # 1b. Once a day too: a persona for whoever the book holds without one (persona.cjs: rules, then a model on the rest).
    [ "$first" = yes ] && { node "$KIT/persona.cjs" > "$log.persona" 2>&1 || echo "persona.cjs failed: $(tail -1 "$log.persona")" >> "$log.persona"; }
    # 1c. Once a day too, beside the run and never holding it: a photo for whoever has a LinkedIn address and none (avatars.cjs, capped).
    [ "$first" = yes ] && { node "$KIT/avatars.cjs" > "$log.avatars" 2>&1 & }
    # 2. REVIEW: reality against the book.
    node "$KIT/review.cjs" review > "$log.review" 2>&1 || echo "REVIEW failed: $(tail -1 "$log.review")" >> "$log.review"
    cp "$STATE/findings.json" "$STATE/findings-before.json" 2>/dev/null
    # 3. By rule: what each new collected line calls for (a meeting's call, the check of a message sent by hand).
    node "$KIT/next.cjs" --plan > "$log.plan" 2>&1 || echo "next.cjs --plan failed" >> "$log.plan"
    # 4. The briefs: whoever is on the short list without one, whoever a new line is about, then whoever is due today or
    #    late and the open deals, so the brief read before acting holds the newest line (brief.cjs skips an unchanged one
    #    without a model call). Three at a time.
    { node -e 'for (const f of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).findings ?? []) if (f.kind === "no_brief") console.log(f.person)' "$STATE/findings.json" 2>/dev/null
      grep -v '^FOLLOWED ' "$log.plan" | sed -n 's/^.*\[\([^] ]*\)\]: .*$/\1/p'
      node -e 'require(process.argv[1]).ask().then(r => { for (const t of r.todo ?? []) if (t.status !== "later") console.log(t.key); for (const d of r.openDeals ?? []) console.log(d.key); process.exit(0); }, () => process.exit(0))' "$KIT/mcp/book.cjs"; } | awk 'NF && !seen[$0]++' | head -30 > "$log.brief-keys"
    if [ -s "$log.brief-keys" ]; then
      xargs -P 3 -I{} sh -c 'node "$0/brief.cjs" "$1" 2>&1 | tail -1 | sed "s|^|$1: |"' "$KIT" {} < "$log.brief-keys" > "$log.brief"
      # What the rules and the briefs settled is no finding any more: the session reads what is left.
      node "$KIT/review.cjs" review > "$log.review" 2>&1 || echo "REVIEW failed: $(tail -1 "$log.review")" >> "$log.review"
    fi
    # 5. The session, only for what needs judgment (hourly.md): a finding a rule cannot settle, a reply to read, the
    #    day's sweep. Nothing of the three: no session. It loads the run's own MCP servers only (names.cjs, sessionServers):
    #    every other server of the founder's config adds tool schemas a model's provider may refuse, and nothing a run may call.
    local judge replied
    judge="$(node -e 'const f = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).findings ?? []; console.log(f.filter(x => x.fixBy === "steward" && x.kind !== "no_brief").length)' "$STATE/findings.json" 2>/dev/null || echo 0)"
    replied="$(grep -c '^REPLIED ' "$log.plan" 2>/dev/null)"
    if [ "${judge:-0}" -gt 0 ] || [ "${replied:-0}" -gt 0 ] || [ "$sweep" = yes ]; then
      session=ran
      touch "$log.session-start"
      KIT_SESSION_START="$(date +%s)"
      # omp goes on without a hook that fails to load, and the session would run with no guard: prove it refuses first.
      if node -e 'import(process.argv[1]).then(m => process.exit(m.decide("eval", {}, "live") ? 0 : 1))' "$KIT/guard.ts" 2> "$log.err"; then
        omp launch ${PROFILE:+--profile "$PROFILE"} --cwd "$STATE" --session-dir "$SESSIONS" --mode json -p --wait-async --no-title --only-mcp "$KIT_SESSION_MCP" \
        --model "$LEAD_MODEL" --hook "$KIT/guard.ts" --max-time "$RUN_TIME" \
        "Unattended run, mode: $mode. Local time ($KIT_TZ): $(TZ="$KIT_TZ" date '+%A %F %H:%M'). First run of the day: $sweep.${KIT_NOTE:+ Note for this run only: $KIT_NOTE} State folder: $STATE. The book's tools: 'ask' is $KIT_ASK and 'log' is $KIT_LOG, on the MCP server $KIT_SERVER.${KIT_CALL_SERVER:+ The call tool: 'prep' is $KIT_CALL_PREP, on the MCP server $KIT_CALL_SERVER; its calls are read from the book.} The instance file (who the founder sells to, his offers and signatures): '$INSTANCE_MD'. Your limits: this session is stopped at $RUN_TIME (omp --max-time), finished or not; five people at most and three questions to the founder at most this run; what is left waits for the next hour. Read '$KIT/SKILL.md' and '$KIT/hourly.md' in full, then do exactly what hourly.md says for this mode, and nothing else. Yours this hour: $judge finding(s) of $STATE/findings.json with fixBy steward (its summary: $log.review); $replied repl(ies), the lines starting REPLIED in $log.plan; the day's sweep: $sweep. Write no report and no file for the founder: a question for him is 'node $KIT/next.cjs --ask', a fact he should know is 'node $KIT/next.cjs --info', a broken setup is 'node $KIT/next.cjs --issue'." \
        > "$log.jsonl" 2>> "$log.err"
        rc=$?
      else
        rc=2
        echo "guard.ts does not load: no session without it" >> "$log.err"
      fi
      session="$(( $(date +%s) - KIT_SESSION_START ))"
      # The sweep's proof is its watermark (sweep.md, section 0): a live sweep that did not write inbound.json is
      # reported (runs.py: the Broken line, an issue) and swept again by the next run.
      if [ "$sweep" = yes ] && [ "$mode" = live ]; then
        if [ "$STATE/inbound.json" -nt "$log.session-start" ]; then export KIT_SWEEP=done; else export KIT_SWEEP=missed; fi
      fi
    fi
    # 6. The cards: each founder's due list, kept in today.md, the one place that asks him anything.
    node "$KIT/next.cjs" --due --owner all > "$log.next" 2>&1 || echo "next.cjs: not everybody was prepared (above)" >> "$log.next"
    node "$KIT/review.cjs" review > "$log.review-after" 2>&1
  fi
  # 7. The digest: what is new, what was prepared, what is broken, in 6 short lines at most. The detail is in today.md.
  python3 "$RUNS" report "$STATE" "$log" "$mode" "$rc" "$session" "$(( $(date +%s) - t0 ))" "$SESSIONS" "$(TZ="$KIT_TZ" date '+%A %-d %B, %H:%M')" > "$STATE/reports/$ts-$mode.txt"
  cp "$STATE/reports/$ts-$mode.txt" "$STATE/report-latest.txt"
  python3 "$RUNS" record "$STATE/runs.jsonl" "$day" "$ts" "$mode" "$rc" "$STATE/reports/$ts-$mode.txt" "$STATE"
  # Told once on the desktop when a live run put something new in today.md.
  if [ "$mode" = live ] && grep -q '^[1-9][0-9]* card(s) for' "$log.next" 2>/dev/null && [ -n "$(find "$STATE/today.md" -newer "$log.doctor" 2>/dev/null)" ]; then
    osascript -e "display notification \"$(sed -n 3p "$STATE/report-latest.txt" | tr -d '\\"' | cut -c1-180)\" with title \"$KIT_TITLE\"" 2>/dev/null; fi
  echo "run $ts $mode: exit $rc, report $STATE/reports/$ts-$mode.txt"
  cat "$STATE/reports/$ts-$mode.txt"
  return $rc
}

collect_on() {
  node "$KIT/collect.cjs" --plist > "$CPLIST" || exit 2
  launchctl bootout "$DOMAIN/$CLABEL" 2>/dev/null; launchctl enable "$DOMAIN/$CLABEL"
  launchctl bootstrap "$DOMAIN" "$CPLIST" && echo "on: collect.cjs every 5 minutes ($CPLIST); log: $STATE/logs/collect.log"
}

# No launchd outside macOS: the two jobs are lines of your own crontab, which the kit never edits.
if [ "$(uname)" != Darwin ]; then
  quoted() { printf "'%s'" "${1//\'/\'\\\'\'}"; }
  env_of_cron="PATH=$(quoted "$(dirname "$(command -v node)"):/usr/bin:/bin")"
  for v in $KEPT; do env_of_cron="$env_of_cron $v=$(quoted "${!v}")"; done
  hourly="0 * * * * $env_of_cron /bin/bash $(quoted "$KIT/run.sh") tick >> $(quoted "$STATE/logs/cron.log") 2>&1"
  collect="*/5 * * * * $env_of_cron node $(quoted "$KIT/collect.cjs") >> $(quoted "$STATE/logs/collect.log") 2>&1"
  case "${1:-status}" in
    install|enable|collect-on)
      echo "No launchd on this system, and your crontab is not edited for you. Add with: crontab -e"
      [ "${1:-}" = collect-on ] || echo "$hourly"
      echo "$collect"; exit 0 ;;
    disable|collect-off) echo "No launchd on this system: take the kit's lines out with: crontab -e"; exit 0 ;;
  esac
fi
# A job is on: loaded in launchd, or, where there is none, named by a line of the crontab.
job_on() { if [ "$(uname)" = Darwin ]; then launchctl print "$DOMAIN/$1" >/dev/null 2>&1; else crontab -l 2>/dev/null | grep -v '^#' | grep -qF "$KIT/$2"; fi; }

case "${1:-status}" in
  dry)  run dry "${2:-}" ;;
  live) run live "${2:-}" ;;
  tick) dow="$(TZ="$KIT_TZ" date +%u)"; hour="$(TZ="$KIT_TZ" date +%H)"
        if [ "$dow" -le 6 ] && [ "$hour" -ge 8 ] && [ "$hour" -le 19 ]; then run live; fi ;;
  install) mkdir -p "$(dirname "$PLIST")"; write_plist; node "$KIT/collect.cjs" --plist > "$CPLIST" || exit 2
           # KIT_NO_LAUNCHD=1 (install.sh --dry): the two files only, launchd is not told.
           [ -n "${KIT_NO_LAUNCHD:-}" ] || { launchctl disable "$DOMAIN/$LABEL"; launchctl disable "$DOMAIN/$CLABEL"; }
           echo "both jobs written, off until run.sh enable: $PLIST, $CPLIST" ;;
  enable)  [ -f "$PLIST" ] || write_plist
           launchctl enable "$DOMAIN/$LABEL"; launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null
           launchctl bootstrap "$DOMAIN" "$PLIST" && echo "on: a live run at each hour, Mon-Sat 08:00-19:00 $KIT_TZ"
           collect_on ;;
  disable) launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null; launchctl disable "$DOMAIN/$LABEL"; echo "off"
           # The collector's file stays when install wrote both (the next enable starts it again).
           launchctl bootout "$DOMAIN/$CLABEL" 2>/dev/null; launchctl disable "$DOMAIN/$CLABEL"; echo "collector: off" ;;
  collect-on)  collect_on ;;
  collect-off) launchctl bootout "$DOMAIN/$CLABEL" 2>/dev/null; rm -f "$CPLIST"; echo "off" ;;
  status)  if job_on "$LABEL" run.sh; then echo "schedule: on"; else echo "schedule: off"; fi
           if job_on "$CLABEL" collect.cjs; then echo "collector: on, every 5 minutes"; else echo "collector: off (run.sh collect-on)"; fi
           [ -f "$STATE/history/collect-last.json" ] && node -e 'const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(`collector, last pass: ${l.at} (${Math.round((Date.now() - Date.parse(l.at)) / 60000)} min ago), ${l.lines.written} line(s) written, ${l.strangers.new} new stranger(s)${l.notRead ? `; not read: ${l.notRead.join("; ")}` : ""}`)' "$STATE/history/collect-last.json"
           echo "today: $(grep -c "\"day\": \"$(today)\"" "$STATE/runs.jsonl" 2>/dev/null || true) runs"
           [ -e "$STATE/STOP" ] && echo "STOP file present"
           ls -t "$STATE/reports" 2>/dev/null | head -1 | while read -r f; do echo "last report ($f):"; cat "$STATE/reports/$f"; done ;;
  doctor)  node "$KIT/doctor.cjs" ;;
  review)  node "$KIT/review.cjs" review ;;
  digest)  python3 "$RUNS" digest "$STATE" ;;
  *) sed -n 2,16p "$0" ;;
esac
