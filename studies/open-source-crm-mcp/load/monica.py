#!/usr/bin/env python3
"""Loads data.json into a fresh Monica 6 through its REST API (/api/v1). Prints the key for MCP.
Monica has no customer payments and no deals: both go in the contact's Notes field, its own free text.
The company goes in the "Current role" section's organisation text field."""
import json, subprocess, sys, urllib.request
from pathlib import Path
BASE = "http://localhost:18101/api/v1"
D = json.loads((Path(__file__).parent.parent / "data.json").read_text())

def call(method, path, body=None, token=None):
    h = {"Accept": "application/json", "Content-Type": "application/json"}
    if token: h["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE + path, json.dumps(body).encode() if body is not None else None, h, method=method)
    try:
        with urllib.request.urlopen(req) as r: return json.loads(r.read() or "{}")
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} {e.code} {e.read().decode()[:600]}")

acct = {"email": "admin@local.test", "password": "Sup3r-Local-Pass!", "device_name": "run"}
if "--login" in sys.argv:
    tok = call("POST", "/login", acct)["token"]
else:
    tok = call("POST", "/register", {**acct, "first_name": "Alex", "last_name": "Test", "password_confirmation": acct["password"], "terms": 1})["token"]
api = lambda m, p, b=None: call(m, p, b, tok)
V = api("GET", "/vaults")["data"][0]["id"]
tmpl = next(t for t in api("GET", "/templates?per_page=100")["data"] if t["attributes"]["slug"] == "professional-network")
ver = api("GET", f"/templates/{tmpl['id']}/versions/1")["data"]
sections = {s["attributes"]["title"]: (int(s["id"]), {f["attributes"]["key"]: f["id"] for f in s["attributes"]["fields"]})
            for p in ver["attributes"]["pages"] for s in p["attributes"]["sections"]}
types = {t["attributes"].get("label") or t["attributes"]["name"]: t["id"] for t in api("GET", "/life-event-types?per_page=100")["data"]}
ids = {}
for p in D["people"]:
    c = api("POST", f"/vaults/{V}/contacts", {"first_name": p["first"], "last_name": p["last"], "structure_version_id": int(ver["id"])})
    ids[p["email"]] = c["data"]["id"]
    cid = c["data"]["id"]
    def put(title, values):
        sid, f = sections[title]
        api("PUT", f"/vaults/{V}/contacts/{cid}/sections/{sid}", {"fields": {f[k]: v for k, v in values.items()}})
    put("Current role", {"job_role": p["role"], "organisation": p["company"]})
    # e-mail, phone and note are fields inside repeaters ("emails", "phones", "notes")
    put("Work contact details", {"emails": [{"values": {sections["Work contact details"][1]["email"]: p["email"]}}], "phones": [{"values": {sections["Work contact details"][1]["phone"]: p["phone"]}}]})
    notes = [f"Payment received {x['at'][:10]}: {x['amount']} {D['currency']}" for x in D["payments"] if x["person"] == p["email"]]
    notes += [f"Deal: {x['name']}, stage {x['stage']}, value {x['amount']} {D['currency']}" for x in D["deals"] if x["person"] == p["email"]]
    if notes: put("Notes", {"notes": [{"values": {sections["Notes"][1]["note"]: n}} for n in notes]})
for c in D["calls"]:
    api("POST", f"/vaults/{V}/life-events", {"life_event_type": types["Call"], "happened_on": c["at"][:10], "participants": [ids[c["person"]]], "title": "Call", "narrative": c["summary"]})
for e in D["emails"]:
    api("POST", f"/vaults/{V}/life-events", {"life_event_type": types["Message"], "happened_on": e["at"][:10], "participants": [ids[e["person"]]], "title": ("Email received: " if e["direction"] == "in" else "Email sent: ") + e["subject"], "narrative": e["body"]})
# Monica refuses a reminder that starts in the past. The overdue one is sent to the same API route
# inside the app, with the app's clock set back to 1 November: the day it would have been written.
BACKDATE = """use Illuminate\\Http\\Request; Illuminate\\Support\\Carbon::setTestNow('2026-11-01 09:00:00');
$r = Request::create('%s', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'HTTP_AUTHORIZATION' => 'Bearer %s', 'CONTENT_TYPE' => 'application/json'], '%s');
$res = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle($r); echo $res->getStatusCode(), ' ', substr($res->getContent(), 0, 300);"""
for r in D["reminders"]:
    path = f"/vaults/{V}/contacts/{ids[r['person']]}/reminders"
    body = {"name": r["what"], "starts_on": r["due"], "cadence": "once", "time": "23:00", "timezone": "UTC"}
    if r["due"] < D["today"]:
        code = BACKDATE % ("/api/v1" + path, tok, json.dumps(body))
        out = subprocess.run(["docker", "compose", "-f", str(Path(__file__).parent.parent / "compose/monica.yml"), "exec", "-T", "-u", "www-data", "-e", "XDG_CONFIG_HOME=/tmp", "app", "php", "artisan", "tinker", "--execute=" + code], capture_output=True, text=True).stdout
        if not out.strip().startswith("201"): sys.exit("overdue reminder: " + out)
    else:
        api("POST", path, body)
print(json.dumps({"token": tok, "vault": V, "contacts": ids}))
