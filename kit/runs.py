#!/usr/bin/env python3
"""The run ledger of run.sh (runs.jsonl) and the digest of a run, from its files. No model cost is counted anywhere.
  runs.py report <state folder> <log prefix> <mode> <exit> <session: none | its seconds> <run seconds> <omp --session-dir> <local time>
      the run's report: a digest of 6 short lines at most (new, prepared, broken), whether or not a session ran; the
      detail is in today.md. Broken names each MCP server that failed the session. A session that died: in live mode each person whose subagent did not finish is one attempt
      (attempts.json) and a `failed` ledger line
  runs.py record <runs.jsonl> <day> <at> <mode> <exit> <report file> [<state folder>]
      one line of the run ledger; with the state folder it also holds the doctor's result, the findings REVIEW had
      before the run and has after it, what was fixed, what waits in today.md, the broken invariants
  runs.py digest <state folder>                            the last 7 days in 5 lines
"""
import datetime
import glob, json, os, re, sys


def lines(path):
    for line in open(path, errors="ignore") if os.path.exists(path) else []:
        try:
            yield json.loads(line)
        except Exception:
            continue


def read(path):
    try:
        return open(path, errors="ignore").read()
    except Exception:
        return ""


def lost(stream, sessions, state, day, mode):
    """A session that died: who its subagents had not finished; in live mode one attempt each and a `failed` ledger line."""
    sid = next((e.get("id") for e in lines(stream) if e.get("type") == "session"), None)
    findings = load(os.path.join(state, "findings-before.json"), {}).get("findings", [])
    out = []
    for f in sorted(glob.glob(os.path.join(sessions, "*_" + sid, "*.jsonl"))) if sid else []:
        msgs = [e["message"] for e in lines(f) if e.get("type") == "message"]
        if msgs and msgs[-1].get("role") == "assistant" and msgs[-1].get("stopReason") == "stop":
            continue
        order = json.dumps(next((m.get("content") for m in msgs if m.get("role") == "user"), ""), ensure_ascii=False)
        out.append((os.path.basename(f)[:-6], [x for x in findings if x["id"] in order]))
    if mode == "live" and out:
        attempts = load(os.path.join(state, "attempts.json"), {})
        now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with open(os.path.join(state, "ledger.jsonl"), "a") as ledger:
            for _, mine in out:
                for x in mine:
                    attempts[x["id"]] = attempts.get(x["id"], 0) + 1
                    ledger.write(json.dumps({"day": day, "at": now, "key": x.get("person", "none"), "finding": x["id"], "result": "failed",
                                             "why": "the session stopped before it finished"}, ensure_ascii=False) + "\n")
        json.dump(attempts, open(os.path.join(state, "attempts.json"), "w"), indent=1)
    return [n for n, _ in out]


def few(items, n=4):
    items = list(items)
    return "; ".join(items[:n]) + (f"; and {len(items) - n} more" if len(items) > n else "")


def report(state, log, mode, rc, session, secs, sessions, when):
    """The digest: at most 6 short lines. New, prepared, broken; the detail is in today.md."""
    rc = int(rc)
    out = []
    # 1. The run, and whether judgment was needed.
    if session == "none":
        ran = "no session needed"
    else:
        steps = sum(1 for e in lines(log + ".jsonl") if e.get("type") == "tool_execution_start")
        ran = f"session {session} s, {steps} steps" + ("" if rc == 0 else f", STOPPED (exit {rc})")
    out.append(f"{when}, {mode} run, {secs} s; {ran}." + (" Dry: nothing was written." if mode == "dry" else ""))
    # 2. New: what the collector wrote since the last run, the day's map.
    plan = [l for l in read(log + ".plan").splitlines() if "]: " in l]
    new = [re.sub(r" \[[^\]]*\]:", ":", re.sub(r"; (would plan|planned|NOT planned).*$", "", re.sub(r"^(REPLIED|FOLLOWED) ", "", l))) for l in plan]
    if os.path.exists(log + ".map"):
        m = load(os.path.join(state, "map-last.json"), {})
        new.append("map: " + (f"{m.get('newLeads', 0)} new leads, {m.get('signals', 0)} signals" if m else read(log + ".map").strip().splitlines()[-1][:120]))
    out.append("New: " + (few(new) if new else "nothing") + ".")
    # 3. Prepared: the rules' plans, the briefs, each owner's cards and questions.
    made = []
    planned = sum(1 for l in plan if "; planned: " in l or "; would plan: " in l)
    if planned:
        made.append(f"{planned} next action{'s' if planned > 1 else ''} by rule")
    briefs = read(log + ".brief").splitlines()
    wrote = sum(1 for l in briefs if "written to the book" in l or "dry: nothing written" in l)
    if wrote:
        made.append(f"{wrote} brief{'s' if wrote > 1 else ''}")
    nxt = read(log + ".next")
    failed = 0
    for sec in re.split(r"\n(?=## )", "\n" + nxt):
        h = re.match(r"\n?## (\S+), \d{4}-\d\d-\d\d: (\d+) of (\d+) due", sec)
        if not h:
            continue
        rows = re.findall(r"^\d+\. .*$", sec.split("\n\n")[1] if "\n\n" in sec else "", re.M)
        q = sum(1 for r in rows if ": QUESTION," in r)
        failed += sum(1 for r in rows if ": not prepared (" in r)
        info = len(re.findall(r"^- ", (re.search(r"For information[^\n]*\n((?:- .*\n?)+)", sec) or [None, ""])[1], re.M))
        made.append(f"{h.group(1)}: {len(rows) - q} card{'s' if len(rows) - q != 1 else ''}" + (f", {q} question{'s' if q > 1 else ''}" if q else "") + (f", {info} to know" if info else ""))
    out.append("Prepared: " + ("; ".join(made) + ". All in today.md" if made else "nothing") + ".")
    # 4. What the session said it settled, in its own last line.
    notes = []
    if session != "none":
        said = ""
        for e in lines(log + ".jsonl"):
            if e.get("type") == "message_end" and (e.get("message") or {}).get("role") == "assistant":
                text = " ".join(c.get("text", "") for c in e["message"].get("content", []) if c.get("type") == "text").strip()
                said = text or said
        refused = refusal(log)
        if refused and refused["setup"]:
            # The provider refused the session itself (a login, a key, a model name): the founder's to fix, so it is an issue.
            notes += issue(state, {"what": f"The hourly session was refused by the model's provider: {refused['short']}", "tool": "omp launch (the session's model login)", "error": refused["text"][:400]})
        if rc != 0 or refused:
            err = [l.strip() for l in read(log + ".err").splitlines() if l.strip() and not l.startswith("Warning: MCP server")]
            unfinished = lost(log + ".jsonl", sessions, state, datetime.date.today().isoformat(), mode) if rc != 0 else []
            why = refused["short"] if refused else err[-1] if err else "nothing on stderr and no error in the stream"
            said = f"stopped: {why[:160]}" + (f"; not finished: {', '.join(unfinished)}" if unfinished else "")
        if said:
            out.append("Session: " + said.splitlines()[-1][:220])
    # 5. Broken: the doctor, what REVIEW still finds, what a script could not do.
    bad = []
    doctor = load(os.path.join(state, "doctor-latest.json"), {})
    if doctor.get("warn") or doctor.get("red"):
        bad.append("doctor " + ", ".join(doctor.get("red", []) + doctor.get("warn", [])))
    after = load(os.path.join(state, "findings.json"), {})
    kinds = {}
    for f in after.get("findings", []):
        kinds[f["kind"]] = kinds.get(f["kind"], 0) + 1
    if kinds:
        bad.append(f"{sum(kinds.values())} finding{'s' if sum(kinds.values()) > 1 else ''} open (" + ", ".join(f"{k.replace('_', ' ')}{' x' + str(n) if n > 1 else ''}" for k, n in sorted(kinds.items())) + ")")
    inv = after.get("invariants") or {}
    if inv.get("broken"):
        bad.append(f"invariants broken {inv['broken']} (" + ", ".join(f"{k} {v['broken']}" for k, v in inv.items() if isinstance(v, dict) and v.get("broken")) + ")")
    refused = [l.split(":")[0] for l in briefs if "the gate failed" in l]
    if refused:
        bad.append(f"brief refused by its check: {', '.join(refused)}")
    if failed:
        bad.append(f"{failed} card{'s' if failed > 1 else ''} not prepared")
    for name in (".plan", ".next", ".review", ".map"):
        for l in read(log + name).splitlines():
            if not re.search(r"failed|did not reach|NOT planned|stopped after", ZERO_FAILED.sub("", l)) or "not prepared (" in l:
                continue
            # A script's own JSON line (the map's): its count, not the line cut at 140 characters.
            n = re.search(r'"failed"\s*:\s*(\d+)', l)
            bad.append(f"{name[1:]}: {n.group(1)} failed" if l.lstrip().startswith("{") and n else l.strip()[:140])
            break
    # The day's sweep (run.sh, KIT_SWEEP): a live session that was to sweep and did not write inbound.json.
    if os.environ.get("KIT_SWEEP") == "missed":
        notes += issue(state, {"what": "The day's sweep ended without writing inbound.json: what customers sent since the last watermark may be unread; the next run sweeps again.", "tool": "sweep.md, section 0 (inbound.json)"})
    conn = connectors(log)
    if conn:
        bad.insert(0, "connectors failed in the session: " + "; ".join(f"{k} ({v})" for k, v in conn.items()))
    bad[0:0] = notes
    issues = open_issues(state)
    if issues:
        bad.insert(0, f"setup issue{'s' if len(issues) > 1 else ''} open, at the top of today.md: " + few(i["what"][:100] + (f" [{i['tool']}]" if i.get("tool") else "") for i in issues))
    out.append("Broken: " + ("; ".join(bad) if bad else "nothing") + ".")
    return "\n".join(out[:6])


# A count of zero is no failure: `"failed":0`, `failed: 0`, `0 failed`.
ZERO_FAILED = re.compile(r'"?failed"?\s*[:=]\s*0\b|\b0 failed\b')


def refusal(log):
    """The provider's refusal that ended the session, from the stream (omp writes it there, not on stderr): its last
    assistant message stopped on an error. None when the session ended on its own words."""
    last = None
    for e in lines(log + ".jsonl"):
        m = e.get("message") or {}
        if e.get("type") == "message_end" and m.get("role") == "assistant":
            last = m
    if not last or last.get("stopReason") != "error":
        return None
    text = re.sub(r"\s+", " ", str(last.get("errorMessage") or "no error message")).strip()
    status = re.match(r"(\d{3})\b", text)
    said = re.search(r'"message"\s*:\s*"([^"]*)"', text)
    code = re.search(r'"error_code"\s*:\s*"([^"]*)"', text)
    short = " ".join(x for x in (status and status.group(1), code and code.group(1), said and said.group(1)) if x) or text
    setup = bool(status and status.group(1) in ("401", "402", "403", "404")) or bool(re.search(r"authenticat|permission|oauth|api[ _-]?key|credential|billing|not_found", text, re.I))
    return {"short": short[:200], "text": text, "setup": setup}


def issue(state, what):
    """A setup issue the launcher reports itself, through next.cjs --issue (one id scheme, today.md kept): None when it
    was written (the open issues name it on the Broken line), else the words for that line. Answers a list."""
    import subprocess
    try:
        subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "next.cjs"), "--issue", json.dumps(what, ensure_ascii=False)],
                       env={**os.environ, "KIT_STATE": state}, check=True, capture_output=True, text=True, timeout=60)
        return []
    except Exception as e:
        return [f"{what['what'][:140]} (and the issue was not written: {str(getattr(e, 'stderr', '') or e).strip()[:80]})"]


def open_issues(state):
    """What a run reported broken in its setup (next.cjs --issue, issues.jsonl) and the founder has not closed, oldest first."""
    out = {}
    for e in lines(os.path.join(state, "issues.jsonl")):
        if not e.get("id"):
            continue
        if e.get("closed"):
            out.pop(e["id"], None)
            continue
        was = out.get(e["id"])
        out[e["id"]] = {**e, "first": was["first"] if was else e["at"]}
    return list(out.values())


def connectors(log):
    """The MCP servers that failed the session, by name: one omp could not connect (its stderr), one that broke on a call (the stream)."""
    out = {}
    for m in re.finditer(r'^Warning: MCP server "([^"]+)" failed to connect: ([^;\n]*)', read(log + ".err"), re.M):
        out[m.group(1)] = "did not connect: " + m.group(2).strip()[:80]
    for e in lines(log + ".jsonl"):
        if e.get("type") == "tool_execution_end" and e.get("isError"):
            text = " ".join(c.get("text", "") for c in (e.get("result") or {}).get("content", []) if c.get("type") == "text")
            m = re.match(r"MCP failure\nserver: (\S+)(?:.*?\nmessage: ([^\n]*))?", text, re.S)
            if m:
                out.setdefault(m.group(1), "broke on a call: " + (m.group(2) or "no message")[:80])
    return out


def main(a):
    if a[0] == "report":
        print(report(*a[1:9]))
    elif a[0] == "record":
        f, day, at, mode, rc, rep = a[1:7]
        row = {"day": day, "at": at, "mode": mode, "exit": int(rc),
               "report": open(rep).read().strip().splitlines()[:6]}
        if len(a) > 7:
            row.update(chain(a[7]))
            # The inbound step's watermark per source (`sweep.md`, section 0), kept in the ledger run by run.
            mark = os.path.join(a[7], "inbound.json")
            if os.path.exists(mark):
                row["inbound"] = load(mark, {})
            # What became of the day's sweep in this run (run.sh): `missed` makes the next run sweep again.
            if os.environ.get("KIT_SWEEP"):
                row["sweep"] = os.environ["KIT_SWEEP"]
        open(f, "a").write(json.dumps(row, ensure_ascii=False) + "\n")
    elif a[0] == "digest":
        print(digest(a[1]))


def load(path, empty):
    try:
        return json.load(open(path))
    except Exception:
        return empty


def chain(state):
    """What the run ledger keeps of one run."""
    before = load(os.path.join(state, "findings-before.json"), {}).get("findings", [])
    after = load(os.path.join(state, "findings.json"), {})
    left = {f["id"] for f in after.get("findings", [])}
    doctor = load(os.path.join(state, "doctor-latest.json"), {})
    # What waits for a founder in today.md: today's cards and questions nothing was done with.
    cards = load(os.path.join(state, "cards.json"), {}).values()
    newest = max((c.get("day", "") for c in cards), default="")
    waiting = sum(1 for c in cards if c.get("day") == newest and not c.get("sent") and not c.get("withheld") and (c.get("draft") or c.get("decision") in ("QUESTION", "CALL")))
    return {"doctor": doctor.get("result", "not run"), "doctorNotOk": doctor.get("red", []) + doctor.get("warn", []),
            "findings": len(before), "fixed": sum(1 for f in before if f["id"] not in left), "open": len(left),
            "waitingOnToday": waiting, "invariantsBroken": (after.get("invariants") or {}).get("broken"), "issuesOpen": len(open_issues(state))}


def digest(state):
    since = (datetime.date.today() - datetime.timedelta(days=7)).isoformat()
    runs = []
    for line in open(os.path.join(state, "runs.jsonl")) if os.path.exists(os.path.join(state, "runs.jsonl")) else []:
        r = json.loads(line)
        if r.get("day", "") >= since:
            runs.append(r)
    full = [r for r in runs if "findings" in r]
    red = [r for r in runs if r.get("doctor") == "red"]
    last = full[-1] if full else {}
    inv = [r["invariantsBroken"] for r in full if r.get("invariantsBroken") is not None]
    issues = open_issues(state)
    return "\n".join([
        f"Sales chain, 7 days to {datetime.date.today().isoformat()}: {len(runs)} runs ({sum(1 for r in runs if r['mode'] == 'live')} live), {sum(1 for r in runs if r['exit'] not in (0,))} ended in error.",
        f"Doctor: {len(red)} runs stopped red" + (f" ({', '.join(sorted({l for r in red for l in r.get('doctorNotOk', [])}))})" if red else "") + f"; last result {last.get('doctor', 'no run with a doctor yet')}.",
        f"Review and Steward: {sum(r['findings'] for r in full)} findings met, {sum(r['fixed'] for r in full)} fixed in their run, {last.get('open', 0)} open now, {last.get('waitingOnToday', 0)} cards and questions wait in today.md.",
        "Invariants broken: " + (f"{inv[0]} at the week's first run, {inv[-1]} at the last (lowest {min(inv)}, highest {max(inv)})." if inv else "not counted yet."),
        "Setup issues: " + (f"{len(issues)} open (" + few(f"{i['id']} {i['what'][:80]}" + (f" [{i['tool']}]" if i.get("tool") else "") + f", since {i['first'][:10]}" for i in issues) + "); fixed: next.cjs --issue '{\"close\":\"<id>\"}'." if issues else "none open."),
    ])


main(sys.argv[1:])
