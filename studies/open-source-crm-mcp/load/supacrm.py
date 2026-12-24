#!/usr/bin/env python3
"""Loads data.json into a fresh supacrm 0.2.5 through its own write tool, supacrm_log, the way its owner would.
Payments go in as lines on the person (its Stripe door is not connected here). Deals go in as a quote line
("proposed" with amount and scope), the stage written in its note: it has no pipeline and no stages."""
import json, sys
from pathlib import Path
HERE = Path(__file__).parent.parent
exec((HERE / "mcp.py").read_text().split("def failed")[0].replace("HERE = Path(__file__).parent", "pass"))
D = json.loads((HERE / "data.json").read_text())
c = Client("supacrm"); c.open()

def log(args):
    r = c.post("tools/call", {"name": "supacrm_log", "arguments": args})
    text = r.get("result", {}).get("content", [{}])[0].get("text", json.dumps(r))
    if "error" in r or r["result"].get("isError") or '"error"' in text[:40]: sys.exit(f"{json.dumps(args)[:300]}\n{text[:600]}")

for p in D["people"]:
    e = p["email"]
    done = [{"channel": "call", "outcome": "talked", "note": x["summary"], "at": x["at"]} for x in D["calls"] if x["person"] == e]
    done += [{"channel": "email", "outcome": "replied" if x["direction"] == "in" else "sent", "note": f"{x['subject']}: {x['body']}", "at": x["at"]} for x in D["emails"] if x["person"] == e]
    done += [{"channel": "event", "outcome": "replied", "note": f"Payment received: {x['amount']} {D['currency']}", "at": x["at"]} for x in D["payments"] if x["person"] == e]
    done += [{"channel": "email", "outcome": "proposed", "at": "2026-09-15",
              "proposal": {"amount": x["amount"], "currency": D["currency"], "per": "once", "scope": f"{x['name']}, stage {x['stage']}"}} for x in D["deals"] if x["person"] == e]
    done.sort(key=lambda x: x["at"])
    args = {"lead": {"name": f"{p['first']} {p['last']}", "email": e, "company": p["company"], "role": p["role"], "phone": p["phone"]}, "done": done}
    for r in D["reminders"]:
        if r["person"] == e: args["next"] = {"due": r["due"], "what": r["what"], "channel": "email"}
    log(args)
print("loaded")
