#!/usr/bin/env python3
"""OAuth for the assistant kit's remote MCP servers. Token files live in KIT_TOKENS, else beside this file (mode 600, never in git).
login <name> <mcp-url> <port>: dynamic registration; prints the approval URL, waits for the callback, saves tokens.
google-login <name> <port> <login-hint> <scope>...: same for Google, with the static client in <name>.client.json.
header <name>: prints "Bearer <token>", refreshing when needed (used by mcp.json)."""
import sys, json, os, time, fcntl, base64, hashlib, secrets, urllib.error, urllib.request, urllib.parse, http.server
D = os.environ.get("KIT_TOKENS") or os.path.dirname(os.path.abspath(__file__))
def post(url, data, js=False):
    body = json.dumps(data).encode() if js else urllib.parse.urlencode(data).encode()
    r = urllib.request.Request(url, body, {"content-type": "application/json" if js else "application/x-www-form-urlencoded", "accept": "application/json", "user-agent": "omp-mcp-oauth"})
    return json.load(urllib.request.urlopen(r, timeout=30))
def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"user-agent": "omp-mcp-oauth"}), timeout=30))
def path(n): return os.path.join(D, n + ".json")
def save(n, s):
    # Written beside, then moved into place: two refreshes at once (the collector, a run, a session) truncating the
    # same file left one extra brace in gmail.json on 2026-12-12, and every Gmail read failed for three days.
    tmp = f"{path(n)}.{os.getpid()}.tmp"
    with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as f: json.dump(s, f)
    os.replace(tmp, path(n))
def stamp(s, t):
    s["access_token"] = t["access_token"]
    if t.get("refresh_token"): s["refresh_token"] = t["refresh_token"]
    s["expires_at"] = time.time() + int(t.get("expires_in", 3600))
def secret(s):
    """Token-request parameters beyond the public ones: the static client's secret, the MCP resource."""
    x = {}
    if s.get("client_file"): x["client_secret"] = json.load(open(os.path.join(D, s["client_file"])))["client_secret"]
    if s.get("resource"): x["resource"] = s["resource"]
    return x
def authorize(n, port, auth_endpoint, s, extra):
    """Runs the browser leg (PKCE, localhost callback, 15 min) for the client described by s, then saves tokens."""
    redirect = f"http://127.0.0.1:{port}/callback"
    ver = secrets.token_urlsafe(48); ch = base64.urlsafe_b64encode(hashlib.sha256(ver.encode()).digest()).rstrip(b"=").decode(); state = secrets.token_urlsafe(16)
    q = {"response_type": "code", "client_id": s["client_id"], "redirect_uri": redirect, "code_challenge": ch, "code_challenge_method": "S256", "state": state, **extra}
    print("OPEN " + auth_endpoint + "?" + urllib.parse.urlencode(q), flush=True)
    got = {}
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def do_GET(self):
            p = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            if p.get("state", [""])[0] == state: got.update({k: v[0] for k, v in p.items()})
            self.send_response(200); self.send_header("content-type", "text/html"); self.end_headers()
            self.wfile.write(b"<h2>Connected to OMP. You can close this tab.</h2>")
    srv = http.server.HTTPServer(("127.0.0.1", port), H); srv.timeout = 5; end = time.time() + 900
    while "code" not in got and "error" not in got and time.time() < end: srv.handle_request()
    if "code" not in got: sys.exit("FAILED " + json.dumps(got))
    stamp(s, post(s["token_endpoint"], {"grant_type": "authorization_code", "code": got["code"], "redirect_uri": redirect, "client_id": s["client_id"], "code_verifier": ver, **secret(s)})); save(n, s)
    print("SAVED", n, "refresh" if s.get("refresh_token") else "no-refresh", flush=True)
def login(n, url, port):
    o = urllib.parse.urlsplit(url); origin = f"{o.scheme}://{o.netloc}"
    meta = get(origin + "/.well-known/oauth-authorization-server")
    try: res = get(origin + "/.well-known/oauth-protected-resource")
    except Exception: res = {}
    reg = post(meta["registration_endpoint"], {"client_name": "assistant kit", "redirect_uris": [f"http://127.0.0.1:{port}/callback"], "grant_types": ["authorization_code", "refresh_token"], "response_types": ["code"], "token_endpoint_auth_method": "none"}, js=True)
    s = {"token_endpoint": meta["token_endpoint"], "client_id": reg["client_id"], "resource": res.get("resource", url)}
    extra = {"resource": s["resource"]}
    if meta.get("scopes_supported"): extra["scope"] = " ".join(meta["scopes_supported"])
    authorize(n, port, meta["authorization_endpoint"], s, extra)
def google_login(n, port, hint, scopes):
    f = n + ".client.json"
    s = {"token_endpoint": "https://oauth2.googleapis.com/token", "client_id": json.load(open(os.path.join(D, f)))["client_id"], "client_file": f}
    authorize(n, port, "https://accounts.google.com/o/oauth2/v2/auth", s, {"scope": " ".join(scopes), "access_type": "offline", "prompt": "consent", "login_hint": hint})
def header(n):
    if not os.path.exists(path(n)): sys.exit("no sign-in yet for %s: no %s" % (n, path(n)))
    s = json.load(open(path(n)))
    if s["expires_at"] - time.time() < 120 and s.get("refresh_token"):
        # One refresh at a time: a refresh token works once, so two at the same second (the collector, a session) lost the
        # sign-in. Who waited reads the file again and finds the new token. The lock goes when the process ends.
        lock = open(path(n) + ".lock", "w"); fcntl.flock(lock, fcntl.LOCK_EX)
        s = json.load(open(path(n)))
    if s["expires_at"] - time.time() < 120 and s.get("refresh_token"):
        try: stamp(s, post(s["token_endpoint"], {"grant_type": "refresh_token", "refresh_token": s["refresh_token"], "client_id": s["client_id"], **secret(s)})); save(n, s)
        except urllib.error.HTTPError as e: sys.exit("the %s sign-in expired (%s): sign in again" % (n, e.code))
    sys.stdout.write("Bearer " + s["access_token"])
if sys.argv[1] == "login": login(sys.argv[2], sys.argv[3], int(sys.argv[4]))
elif sys.argv[1] == "google-login": google_login(sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5:])
else: header(sys.argv[2])
