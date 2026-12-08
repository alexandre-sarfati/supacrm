import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { originOf } from "../src/http/oauth.ts";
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
