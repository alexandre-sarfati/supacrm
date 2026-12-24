#!/usr/bin/env python3
"""On a fresh Twenty 2.75: signs up, makes a workspace and an Admin API key, loads data.json through the REST API.
Twenty takes e-mails only from a connected mailbox (its API refuses to create a message): with none connected here,
e-mails go in as notes on the person, as do payments, for which it has no object. Two stages of the data do not exist
in Twenty's default list (Qualification, Negotiation): they are added to the field, as an admin would.
Prints the MCP URL and key."""
import json, sys, time, urllib.request, uuid
from pathlib import Path
B = "http://localhost:18103"
D = json.loads((Path(__file__).parent.parent / "data.json").read_text())

def http(method, path, body=None, token=None):
    h = {"Content-Type": "application/json", "Origin": B}
    if token: h["Authorization"] = "Bearer " + token
    try:
        with urllib.request.urlopen(urllib.request.Request(B + path, json.dumps(body).encode() if body is not None else None, h, method=method)) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} {e.code} {e.read().decode()[:700]}")

def gql(query, variables=None, token=None):
    for _ in range(60):  # a new workspace goes on migrating in the background and refuses model changes meanwhile
        r = http("POST", "/metadata", {"query": query, "variables": variables or {}}, token)
        if "DEFERRED_WORKSPACE_MIGRATION" not in json.dumps(r.get("errors", "")): break
        time.sleep(5)
    if r.get("errors"): sys.exit(json.dumps(r["errors"])[:700])
    return r["data"]

a = {"email": "admin@local.test", "password": "Sup3r-Local-Pass!"}
t = gql("mutation($email:String!,$password:String!){signUp(email:$email,password:$password){tokens{accessOrWorkspaceAgnosticToken{token}}}}", a)["signUp"]["tokens"]["accessOrWorkspaceAgnosticToken"]["token"]
w = gql('mutation{signUpInNewWorkspace(input:{displayName:"Test"}){loginToken{token}}}', token=t)["signUpInNewWorkspace"]
at = gql("mutation($l:String!,$o:String!){getAuthTokensFromLoginToken(loginToken:$l,origin:$o){tokens{accessOrWorkspaceAgnosticToken{token}}}}", {"l": w["loginToken"]["token"], "o": B})["getAuthTokensFromLoginToken"]["tokens"]["accessOrWorkspaceAgnosticToken"]["token"]
gql('mutation{activateWorkspace(data:{displayName:"Test"}){id}}', token=at)
role = next(r["id"] for r in gql("{getRoles{id label}}", token=at)["getRoles"] if r["label"] == "Admin")
kid = gql('mutation($r:UUID!){createApiKey(input:{name:"mcp",expiresAt:"2028-01-01T00:00:00Z",roleId:$r}){id}}', {"r": role}, at)["createApiKey"]["id"]
key = gql('mutation($k:UUID!){generateApiKeyToken(apiKeyId:$k,expiresAt:"2028-01-01T00:00:00Z"){token}}', {"k": kid}, at)["generateApiKeyToken"]["token"]

def post(obj, body):
    r = http("POST", "/rest/" + obj, body, key)
    return next(iter(r["data"].values()))["id"]

objects = http("GET", "/rest/metadata/objects", token=key)["data"]
opp = next(o for o in objects if o["nameSingular"] == "opportunity")
stage = next(f for f in opp["fields"] if f["name"] == "stage")
options = stage["options"] + [{"id": str(uuid.uuid4()), "value": v, "label": v.title(), "position": n, "color": "gray"} for n, v in ((5, "QUALIFICATION"), (6, "NEGOTIATION"))]
gql("mutation($i:UpdateOneFieldMetadataInput!){updateOneField(input:$i){id}}", {"i": {"id": stage["id"], "update": {"options": options}}}, key)

# a new workspace comes with sample companies, people and deals: removed, as a new user would
for obj in ("opportunities", "people", "companies", "tasks", "notes"):
    for x in http("GET", f"/rest/{obj}?limit=60", token=key)["data"][obj]:
        http("DELETE", f"/rest/{obj}/{x['id']}", token=key)

co = {c["name"]: post("companies", {"name": c["name"], "domainName": {"primaryLinkUrl": "https://" + c["domain"]}}) for c in D["companies"]}
who, coid = {}, {}
for p in D["people"]:
    who[p["email"]] = post("people", {"name": {"firstName": p["first"], "lastName": p["last"]}, "emails": {"primaryEmail": p["email"]},
                                     "phones": {"primaryPhoneNumber": p["phone"][3:], "primaryPhoneCallingCode": "+44", "primaryPhoneCountryCode": "GB"},
                                     "jobTitle": p["role"], "companyId": co[p["company"]]})
    coid[p["email"]] = co[p["company"]]

def note(person, title, text):
    n = post("notes", {"title": title, "bodyV2": {"markdown": text}})
    post("noteTargets", {"noteId": n, "targetPersonId": who[person]})

for c in D["calls"]:
    k = post("calls", {"title": c["summary"], "direction": "OUTBOUND", "startedAt": c["at"]})
    post("callParticipants", {"callId": k, "personId": who[c["person"]], "role": "TO"})
for e in D["emails"]:
    note(e["person"], f"Email {'received' if e['direction'] == 'in' else 'sent'} {e['at'][:10]}: {e['subject']}", e["body"])
for p in D["payments"]:
    note(p["person"], f"Payment received {p['at'][:10]}: {p['amount']} {D['currency']}", "")
for r in D["reminders"]:
    tid = post("tasks", {"title": r["what"], "status": "TODO", "dueAt": r["due"] + "T09:00:00Z"})
    post("taskTargets", {"taskId": tid, "targetPersonId": who[r["person"]]})
for d in D["deals"]:
    post("opportunities", {"name": d["name"], "stage": d["stage"].upper(), "amount": {"amountMicros": d["amount"] * 1000000, "currencyCode": D["currency"]}, "companyId": coid[d["person"]], "pointOfContactId": who[d["person"]]})
print(json.dumps({"url": B + "/mcp", "key": key}))
