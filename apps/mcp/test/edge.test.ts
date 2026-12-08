import assert from "node:assert/strict";
import { it } from "node:test";
import { challenge, CLIENT_NAME_MAX, registrationProblem, REGISTRATION_MAX_BYTES } from "../src/edge.ts";

// Found on the live connector, 7 Dec: a 20 KB client_name was stored as is, and a refused personal key came back with no challenge.
it("a registration too big, or naming itself at length, is refused before it is stored; an ordinary one passes", () => {
  assert.equal(registrationProblem(JSON.stringify({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] })), null);
  assert.match(registrationProblem(JSON.stringify({ client_name: "x".repeat(CLIENT_NAME_MAX + 1), redirect_uris: ["https://a.example/cb"] }))!, /client_name/);
  assert.match(registrationProblem(JSON.stringify({ redirect_uris: Array(400).fill("https://a.example/callback/long/path") }))!, new RegExp(String(REGISTRATION_MAX_BYTES)));
  assert.match(registrationProblem("{nope")!, /not JSON/);
});

it("every refusal on /mcp points to the resource's metadata", () => {
  assert.equal(challenge("https://mcp.example"), `Bearer error="invalid_token", resource_metadata="https://mcp.example/.well-known/oauth-protected-resource/mcp"`);
});
