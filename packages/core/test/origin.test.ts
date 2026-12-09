import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { mailedOrigin, originOf } from "../src/http/oauth.ts";
import { cookiesOver } from "../src/http/session.ts";
import { configOf } from "../src/config.ts";

// One deployment, two addresses (docs/rename.md, step 2): each is answered as itself, a host nobody listed as the first.
describe("the origin a request is answered as", () => {
  const was = process.env.PUBLIC_URL;
  afterEach(() => (was === undefined ? delete process.env.PUBLIC_URL : (process.env.PUBLIC_URL = was)));
  const from = (host: string) => new Request("http://internal/mcp", { headers: { "x-forwarded-host": host } });

  it("is the listed address it arrived on, else the first; the request's own with none listed", () => {
    process.env.PUBLIC_URL = "https://old.example, https://new.example/";
    assert.equal(originOf(from("new.example")), "https://new.example");
    assert.equal(originOf(from("old.example")), "https://old.example");
    assert.equal(originOf(from("evil.example")), "https://old.example");
    delete process.env.PUBLIC_URL;
    assert.equal(originOf(new Request("http://localhost:3405/mcp")), "http://localhost:3405");
  });

  it("a workspace that names no address of its own links to this site, never to a laptop (found live, 8 Dec)", () => {
    process.env.PUBLIC_URL = "https://book.example, https://old.example";
    assert.equal(configOf({ config: {}, members: [] }).boardUrl, "https://book.example");
    assert.equal(configOf({ config: { boardUrl: "https://own.example" }, members: [] }).boardUrl, "https://own.example");
  });
});

// A copy somebody runs: published on another port, or behind a host's proxy, the server sees its own address
// (`localhost:3405`) in the request. Found by following the README with `PORT=3406 docker compose up`: the OAuth
// documents named 3405, so no assistant could sign in.
describe("a self-hosted copy with no PUBLIC_URL", () => {
  const was = process.env.PUBLIC_URL;
  afterEach(() => (was === undefined ? delete process.env.PUBLIC_URL : (process.env.PUBLIC_URL = was)));
  const inside = (headers: Record<string, string>) => new Request("http://localhost:3405/mcp", { headers });

  it("answers as the address the caller typed, its scheme the proxy's", () => {
    delete process.env.PUBLIC_URL;
    assert.equal(originOf(inside({ host: "localhost:3406" })), "http://localhost:3406");
    assert.equal(originOf(inside({ host: "10.0.0.5:3405", "x-forwarded-host": "crm.acme.example", "x-forwarded-proto": "https" })), "https://crm.acme.example");
    assert.equal(originOf(inside({ host: "bad host/../" })), "http://localhost:3405");
  });

  it("a mailed link never carries a host the caller wrote", () => {
    delete process.env.PUBLIC_URL;
    assert.equal(mailedOrigin(inside({ host: "evil.example" })), "http://localhost:3405");
    process.env.PUBLIC_URL = "https://crm.acme.example";
    assert.equal(mailedOrigin(inside({ host: "evil.example" })), "https://crm.acme.example");
  });

  it("keeps a session over plain http anywhere but localhost: the cookie is Secure only where https is", () => {
    const signedIn = () => new Response(null, { status: 303, headers: [["location", "/pipeline"], ["set-cookie", "a=1; HttpOnly; Secure; SameSite=Lax; Path=/"], ["set-cookie", "b=; HttpOnly; Secure; Path=/login"]] });
    const lan = cookiesOver(inside({ host: "192.168.1.20:3405" }), signedIn());
    assert.deepEqual(lan.headers.getSetCookie(), ["a=1; HttpOnly; SameSite=Lax; Path=/", "b=; HttpOnly; Path=/login"]);
    assert.equal(lan.status, 303);
    assert.equal(lan.headers.get("location"), "/pipeline");
    const https = cookiesOver(inside({ host: "crm.acme.example", "x-forwarded-proto": "https" }), signedIn());
    assert.match(https.headers.getSetCookie()[0]!, /; Secure;/);
  });
});
