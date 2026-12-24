#!/usr/bin/env python3
"""Loads data.json into a fresh EspoCRM 10 (REST API, admin), installs nothing: the MCP extension 0.5.0 must
already be installed. Then makes the API user, and the MCP endpoint with its tools: an EspoCRM admin builds
each tool by hand (one per action and entity). Payments have no entity in core EspoCRM: a post on the contact's
stream. Prints the MCP URL and key."""
import base64, json, sys, urllib.request
from pathlib import Path
BASE = "http://localhost:18102/api/v1"
D = json.loads((Path(__file__).parent.parent / "data.json").read_text())
AUTH = "Basic " + base64.b64encode(b"admin:Sup3r-Local-Pass!").decode()

def api(method, path, body=None):
    req = urllib.request.Request(f"{BASE}/{path}", json.dumps(body).encode() if body is not None else None,
                                 {"Authorization": AUTH, "Content-Type": "application/json", "X-Skip-Duplicate-Check": "true"}, method=method)
    try:
        with urllib.request.urlopen(req) as r: return json.loads(r.read() or "null")
    except urllib.error.HTTPError as e:
        sys.exit(f"{method} {path} {e.code} {e.headers.get('X-Status-Reason')} {e.read().decode()[:600]}")

api("PUT", "Settings/1", {"currencyList": ["EUR"], "defaultCurrency": "EUR", "baseCurrency": "EUR", "timeZone": "UTC"})
acc = {c["name"]: api("POST", "Account", {"name": c["name"], "website": "https://" + c["domain"]})["id"] for c in D["companies"]}
who, coid = {}, {}
for p in D["people"]:
    r = api("POST", "Contact", {"firstName": p["first"], "lastName": p["last"], "accountId": acc[p["company"]], "title": p["role"], "emailAddress": p["email"], "phoneNumber": p["phone"]})
    who[p["email"]], coid[p["email"]] = r["id"], acc[p["company"]]
admin = api("GET", "App/user")["user"]["id"]
stamp = lambda s: s.replace("T", " ").replace("Z", "")
for c in D["calls"]:
    end = c["at"][:14] + "15:00Z"
    api("POST", "Call", {"name": "Call", "assignedUserId": admin, "status": "Held", "direction": "Outbound", "dateStart": stamp(c["at"]), "dateEnd": stamp(end if end > c["at"] else c["at"]), "parentType": "Contact", "parentId": who[c["person"]], "contactsIds": [who[c["person"]]], "description": c["summary"]})
for e in D["emails"]:
    me = "admin@local.test"
    api("POST", "Email", {"assignedUserId": admin, "status": "Archived", "name": e["subject"], "subject": e["subject"], "body": e["body"], "isHtml": False, "dateSent": stamp(e["at"]),
                          "from": e["person"] if e["direction"] == "in" else me, "to": me if e["direction"] == "in" else e["person"], "parentType": "Contact", "parentId": who[e["person"]]})
for p in D["payments"]:
    api("POST", "Note", {"type": "Post", "parentType": "Contact", "parentId": who[p["person"]], "post": f"Payment received {p['at'][:10]}: {p['amount']} {D['currency']}"})
for r in D["reminders"]:
    api("POST", "Task", {"name": r["what"], "assignedUserId": admin, "status": "Not Started", "dateEndDate": r["due"], "parentType": "Contact", "parentId": who[r["person"]]})
for d in D["deals"]:
    api("POST", "Opportunity", {"assignedUserId": admin, "name": d["name"], "accountId": coid[d["person"]], "contactsIds": [who[d["person"]]], "contactId": who[d["person"]], "stage": d["stage"], "amount": d["amount"], "amountCurrency": D["currency"], "closeDate": "2027-01-31"})

# ---- MCP: API user with a role that may do everything, one endpoint, its tools
scopes = ["Account", "Contact", "Call", "Meeting", "Email", "Task", "Opportunity", "Lead"]
role = api("POST", "Role", {"name": "assistant", "assignmentPermission": "all", "data": {s: {"create": "yes", "read": "all", "edit": "all", "delete": "no", "stream": "all"} for s in scopes} | {"Mcp": True, "User": {"read": "all", "edit": "no"}}})["id"]
user = api("POST", "User", {"type": "api", "userName": "assistant", "lastName": "Assistant", "authMethod": "ApiKey", "rolesIds": [role], "isActive": True})
key = api("GET", f"User/{user['id']}")["apiKey"]
ep = api("POST", "McpEndpoint", {"name": "crm", "slug": "crm", "status": "Active"})["id"]
api("POST", f"McpEndpoint/{ep}/users", {"id": user["id"]})

def feature(type_, name, text, data):
    for k in ("selectFields", "filterFields", "writeFields"):
        if k in data: data[k] = [{"name": f} for f in data[k]]
    api("POST", "McpFeature", {"name": name, "text": text, "status": "Active", "type": type_, "endpointId": ep, "data": data})

FIELDS = {
    "Account": (["name", "website", "emailAddress", "phoneNumber", "description"], ["name", "website", "description"]),
    "Contact": (["name", "firstName", "lastName", "title", "account", "emailAddress", "phoneNumber", "description"], ["firstName", "lastName", "title", "account", "emailAddress", "phoneNumber", "description"]),
    "Call": (["name", "status", "dateStart", "dateEnd", "direction", "parent", "description"], ["name", "status", "dateStart", "dateEnd", "direction", "parent", "description", "contacts"]),
    "Email": (["name", "status", "dateSent", "parent", "fromString", "bodyPlain"], None),
    "Task": (["name", "status", "dateEnd", "parent", "description"], ["name", "status", "dateEnd", "parent", "description"]),
    "Opportunity": (["name", "stage", "amount", "closeDate", "account", "description"], ["name", "stage", "amount", "closeDate", "account", "description"]),
}
for e, (select, write) in FIELDS.items():
    low = e.lower()
    # Call, Task and Opportunity require an assigned user: without it in the tool's fields, every create fails.
    if e in ("Call", "Task", "Opportunity"):
        select, write = select + ["assignedUser"], write + ["assignedUser"]
    filters = {"Account": ["name"], "Contact": ["account", "emailAddress", "name"], "Call": ["status", "dateStart", "parent"], "Email": ["dateSent", "parent"],
               "Task": ["status", "dateEnd", "parent"], "Opportunity": ["stage", "account", "amount"]}[e]
    feature("Find", f"find_{low}", f"Search {e} records.", {"entityType": e, "textFilter": True, "selectFields": select, "primaryFilters": [], "boolFilters": [], "filterFields": filters})
    feature("Read", f"read_{low}", f"Read one {e} record.", {"entityType": e, "selectFields": select})
    if write:
        feature("Create", f"create_{low}", f"Create a {e} record.", {"entityType": e, "writeFields": write})
        feature("Update", f"update_{low}", f"Update a {e} record.", {"entityType": e, "writeFields": write})
feature("RecordStream", "read_stream", "Read the activity stream (posts) of a record.", {"entityTypes": ["Account", "Contact", "Opportunity"]})
feature("CreatePost", "create_post", "Post a note to a record's stream.", {"entityTypes": ["Account", "Contact", "Opportunity"]})
print(json.dumps({"url": "http://localhost:18102/api/v1/Mcp/crm", "key": key}))
