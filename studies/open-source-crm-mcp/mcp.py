#!/usr/bin/env python3
"""MCP client over Streamable HTTP that records everything it sends and gets back.

  mcp.py CRM tools                       initialize + tools/list, saved to records/CRM.tools.json
  mcp.py CRM call QID TOOL 'JSON'        one tools/call, appended to records/CRM.jsonl
  mcp.py CRM resource QID URI            one resources/read, appended the same way
  mcp.py CRM replay                      on a freshly loaded CRM: send the recorded calls again (those that did not
                                         fail), with the new ids in place of the old, into records/CRM.replay.jsonl

endpoints.json (kept outside, it holds keys) gives {"CRM": {"url": ..., "headers": {...}, "protocol": "2026-07-28" if the
server only speaks the stateless revision}}.
"""
import json, os, re, sys, time, urllib.request, urllib.error
from pathlib import Path

HERE = Path(__file__).parent
REC = HERE / "records"
ENDPOINTS = Path(os.environ.get("ENDPOINTS", "/tmp/five-crms-endpoints.json"))


CLIENT = {"name": "five-crms", "version": "1"}


class Client:
    def __init__(self, crm):
        cfg = json.loads(ENDPOINTS.read_text())[crm]
        self.url, self.headers, self.session, self.n = cfg["url"], cfg.get("headers", {}), None, 0
        self.stateless = cfg.get("protocol")  # "2026-07-28": no initialize, version and client on every request

    def post(self, method, params=None, notify=False):
        body = {"jsonrpc": "2.0", "method": method}
        extra = {}
        if self.stateless:
            params = {**(params or {}), "_meta": {"io.modelcontextprotocol/protocolVersion": self.stateless, "io.modelcontextprotocol/clientInfo": CLIENT, "io.modelcontextprotocol/clientCapabilities": {}}}
            extra = {"MCP-Protocol-Version": self.stateless, "Mcp-Method": method}
            if "name" in params or "uri" in params:
                extra["Mcp-Name"] = params.get("name") or params.get("uri")
        if params is not None:
            body["params"] = params
        if not notify:
            self.n += 1
            body["id"] = self.n
        h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream", **extra, **self.headers}
        if self.session:
            h["Mcp-Session-Id"] = self.session
        try:
            with urllib.request.urlopen(urllib.request.Request(self.url, json.dumps(body).encode(), h), timeout=120) as r:
                self.session = r.headers.get("Mcp-Session-Id") or self.session
                raw, kind = r.read().decode(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            return {"error": {"http": e.code, "body": e.read().decode()[:2000]}}
        if notify or not raw.strip():
            return None
        if "event-stream" in kind:
            msgs = [json.loads(l[5:]) for l in raw.splitlines() if l.startswith("data:") and l[5:].strip()]
            return next(m for m in msgs if m.get("id") == body.get("id"))
        return json.loads(raw)

    def open(self):
        if self.stateless:
            return self.post("server/discover", {})
        init = self.post("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": CLIENT})
        self.post("notifications/initialized", notify=True)
        return init


def tools(c):
    init = c.open()
    all_, cursor = [], None
    while True:
        r = c.post("tools/list", {"cursor": cursor} if cursor else {})
        all_ += r["result"]["tools"]
        cursor = r["result"].get("nextCursor")
        if not cursor:
            return init, all_


def failed(reply):
    return "error" in reply or bool(reply["result"].get("isError"))


ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\b[0-9a-f]{17}\b|[A-Za-z]{3,}-[A-Z]{2,}-\d{4}-\d{5}")


def learn(old, new, ids):
    """The same call on a fresh install answers the same shape with other ids: pair them by position."""
    if isinstance(old, dict) and isinstance(new, dict):
        for k in old:
            if k in new:
                learn(old[k], new[k], ids)
    elif isinstance(old, list) and isinstance(new, list):
        for a, b in zip(old, new):
            learn(a, b, ids)
    elif isinstance(old, str) and isinstance(new, str) and old != new:
        if old[:1] in "[{" and new[:1] in "[{":
            try:
                return learn(json.loads(old), json.loads(new), ids)
            except ValueError:
                pass
        for a, b in zip(ID.findall(old), ID.findall(new)):
            if a != b:
                ids[a] = b


def main():
    crm, cmd, *rest = sys.argv[1:]
    c = Client(crm)
    REC.mkdir(exist_ok=True)
    if cmd == "tools":
        init, listed = tools(c)
        (REC / f"{crm}.tools.json").write_text(json.dumps({"initialize": init.get("result", init), "tools": listed}, indent=1, ensure_ascii=False))
        print(json.dumps(init.get("result", init), ensure_ascii=False)[:3000])
        for t in listed:
            print("-", t["name"], json.dumps(list(t.get("inputSchema", {}).get("properties", {}))))
        return
    c.open()
    if cmd == "replay":
        ids, out = {}, (REC / f"{crm}.replay.jsonl").open("w")
        for line in (REC / f"{crm}.jsonl").read_text().splitlines():
            rec = json.loads(line)
            if failed(rec["reply"]):
                continue
            text = json.dumps(rec["params"], ensure_ascii=False)
            for old, new in ids.items():
                text = text.replace(old, new)
            reply = c.post(rec["method"], json.loads(text))
            learn(rec["reply"], reply, ids)
            out.write(json.dumps({"q": rec["q"], "method": rec["method"], "params": json.loads(text), "reply": reply}, ensure_ascii=False) + "\n")
            print(rec["q"], rec["params"].get("name"), "FAILED" if failed(reply) else "ok")
        return
    q = rest[0]
    if cmd == "call":
        method, params = "tools/call", {"name": rest[1], "arguments": json.loads(rest[2] if len(rest) > 2 else "{}")}
    else:
        method, params = "resources/read", {"uri": rest[1]}
    t = time.time()
    reply = c.post(method, params)
    with (REC / f"{crm}.jsonl").open("a") as f:
        f.write(json.dumps({"q": q, "at": time.strftime("%FT%TZ", time.gmtime()), "ms": round((time.time() - t) * 1000), "method": method, "params": params, "reply": reply}, ensure_ascii=False) + "\n")
    res = reply.get("result", {})
    for part in res.get("content", []) or res.get("contents", []):
        print(part.get("text", json.dumps(part, ensure_ascii=False)))
    if "structuredContent" in res:
        print(json.dumps(res["structuredContent"], ensure_ascii=False, separators=(",", ":")))
    if "error" in reply or res.get("isError"):
        print("ERROR", json.dumps(reply.get("error", ""), ensure_ascii=False))


main()
