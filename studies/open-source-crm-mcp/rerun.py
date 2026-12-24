#!/usr/bin/env python3
"""The second supacrm run: the first run's calls again, in order, on the repaired version and an empty book.
Question 9 differs: once the second way tried (`lead`) saves the language, the calls made after it in the first run are not needed."""
import json
from pathlib import Path
HERE = Path(__file__).parent
exec((HERE / "mcp.py").read_text().split("def failed")[0].replace("HERE = Path(__file__).parent", "pass"))
calls = [json.loads(l) for l in (HERE / "records/supacrm.jsonl").read_text().splitlines()]
c = Client("supacrm"); c.open()
out, leads = [], 0
for x in calls:
    if x["q"] == "9" and leads == 2: continue
    reply = c.post(x["method"], x["params"])
    out.append(json.dumps({**{k: x[k] for k in ("q", "method", "params")}, "reply": reply}, ensure_ascii=False))
    a = x["params"].get("arguments", {})
    if x["q"] == "9" and "lead" in a and "person" not in a: leads += 1
    text = reply.get("result", {}).get("content", [{}])[0].get("text", json.dumps(reply))
    if x["params"].get("name") == "supacrm_log": print(x["q"], text[:420])
(HERE / "records/supacrm-repaired.jsonl").write_text("\n".join(out) + "\n")
