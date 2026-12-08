import assert from "node:assert/strict";
import { it } from "node:test";
import { toApp, toClient } from "../src/names.ts";

// The connector's address speaks the product's public names; the app keeps its own. Words in a person's note are text.
it("tool and resource names cross the edge both ways, and nothing else does", () => {
  const call = `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"supacrm_log","arguments":{"person":"Jane","done":{"note":"supacrm is great; she asked about supacrm_ask"}}}}`;
  const sent = toApp(call);
  assert.ok(sent.includes(`"name":"gtmsync_log"`));
  assert.ok(sent.includes("she asked about supacrm_ask"), "a person's words are not rewritten");
  const listed = `{"result":{"tools":[{"name":"gtmsync_ask"},{"name":"gtmsync_log"}],"resources":[{"uri":"gtmsync://how-to"}]}}`;
  assert.equal(toClient(listed), `{"result":{"tools":[{"name":"supacrm_ask"},{"name":"supacrm_log"}],"resources":[{"uri":"supacrm://how-to"}]}}`);
  assert.equal(toClient(toApp(`{"uri":"supacrm://how-to"}`)), `{"uri":"supacrm://how-to"}`);
  assert.ok(!toClient(`{"text":"gtmsyncing"}`).includes("supacrm"));
});
