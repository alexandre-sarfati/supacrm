#!/usr/bin/env python3
"""Every figure of the page, from records/: tokens (tiktoken o200k_base), calls, errors, marks. Writes results.json."""
import json, sys
from pathlib import Path
import tiktoken
HERE = Path(__file__).parent
enc = tiktoken.get_encoding("o200k_base")
n = lambda s: len(enc.encode(s))
compact = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))

def reply_text(reply):
    """What the assistant gets back: the text parts, and the structured content when the server sends one."""
    if "error" in reply: return compact(reply["error"])
    r = reply["result"]
    parts = [p.get("text", "") for p in r.get("content") or r.get("contents") or []]
    if "structuredContent" in r: parts.append(compact(r["structuredContent"]))
    return "\n".join(parts)

out = {}
for crm in ("supacrm", "supacrm-repaired", "twenty", "espocrm", "monica"):
    listed = json.loads((HERE / f"records/{crm}.tools.json").read_text())
    answers = json.loads((HERE / f"records/{crm}.answers.json").read_text())
    calls = [json.loads(l) for l in (HERE / f"records/{crm}.jsonl").read_text().splitlines()]
    q = {}
    for i in map(str, range(1, 11)):
        mine = [c for c in calls if c["q"] == i]
        q[i] = {**answers[i], "calls": len(mine),
                "errors": sum(1 for c in mine if "error" in c["reply"] or c["reply"]["result"].get("isError") or reply_text(c["reply"]).startswith('{"ok":false') or reply_text(c["reply"]).startswith('{"success":false')),
                "tokens": sum(n(reply_text(c["reply"])) for c in mine)}
    out[crm] = {"tools": len(listed["tools"]),
                "toolTokens": n(compact([{k: t[k] for k in ("name", "description", "inputSchema") if k in t} for t in listed["tools"]])),
                "instructionTokens": n(listed["initialize"].get("instructions", "")), "q": q}
(HERE / "results.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
for crm, r in out.items():
    v = r["q"].values()
    print(crm, r["tools"], r["toolTokens"], r["instructionTokens"], "calls", sum(x["calls"] for x in v), "err", sum(x["errors"] for x in v), "tok", sum(x["tokens"] for x in v),
          {m: sum(x["mark"] == m for x in v) for m in ("right", "partly", "cannot", "wrong")}, [x["calls"] for x in v])
