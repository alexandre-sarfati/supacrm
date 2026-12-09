// The guard's own proof: `node --test kit/guard.test.ts`. No model, no network.
import assert from "node:assert";
import test from "node:test";
import { decide } from "./guard.ts";
import names from "./names.cjs";

const server = names.server.replace(/-/g, "_");
const ask = `mcp__${server}_${names.ask}`;
const log = `mcp__${server}_${names.log}`;

test("the self-test command is refused in both modes: the guard is loaded", () => {
  for (const mode of ["dry", "live"]) assert.match(decide("bash", { command: "echo KIT_GUARD_SELFTEST" }, mode) ?? "", /self-test/);
});

test("the book: reading passes in both modes, writing only in live; the tool names come from the product", () => {
  for (const mode of ["dry", "live"]) assert.equal(decide(ask, {}, mode), undefined);
  assert.match(decide(log, {}, "dry") ?? "", /refused in observe mode/);
  assert.equal(decide(log, {}, "live"), undefined);
  // The host may drop the tool's own server prefix when it mounts it.
  if (names.ask.startsWith(`${names.server}_`)) assert.equal(decide(`mcp__${names.ask.replace(/-/g, "_")}`, {}, "dry"), undefined);
  assert.equal(decide("bash", { command: `${ask} -j '{}'` }, "dry"), undefined);
  assert.match(decide("bash", { command: `${log} -j '{}'` }, "dry") ?? "", /refused in observe mode/);
});

test("mail: reads pass; a draft and a send never, and no go or answer in the founder's place", () => {
  assert.equal(decide("mcp__gmail_get_thread", {}, "dry"), undefined);
  for (const mode of ["dry", "live"]) for (const tool of ["create_draft", "send_draft"]) assert.match(decide(`mcp__gmail_${tool}`, {}, mode) ?? "", /never in an unattended run/);
  for (const flag of ["--go \"yes 1\"", "--left jane", "--approve 2", "--answer \"2 A\""]) assert.match(decide("bash", { command: `node kit/next.cjs ${flag}` }, "live") ?? "", /the founder's/);
  for (const flag of ["--due --owner all", "--ask '{}'", "--info '{}'", "l:jane"]) assert.equal(decide("bash", { command: `node kit/next.cjs ${flag}` }, "live"), undefined);
});

test("a broken setup is reported in both modes: the run's way to tell the founder its tool, file or key failed", () => {
  for (const mode of ["dry", "live"]) assert.equal(decide("bash", { command: `node kit/next.cjs --issue '{"what":"gmail token expired","tool":"mcp__gmail_get_thread"}'` }, mode), undefined);
});

test("WhatsApp: its reads pass in both modes; the server has nothing that sends, and a tool it would add is refused", () => {
  for (const mode of ["dry", "live"]) for (const tool of ["last_interaction", "list_chats", "read_chat", "search_contacts", "search_messages"]) assert.equal(decide(`mcp__whatsapp_${tool}`, {}, mode), undefined);
  for (const mode of ["dry", "live"]) assert.match(decide("mcp__whatsapp_send_message", {}, mode) ?? "", /never in an unattended run/);
});

test("an unlisted server or tool, a browser, another run, a writing HTTP call: refused", () => {
  assert.match(decide("mcp__somewhere_anything", {}, "live") ?? "", /not used by an unattended run/);
  assert.match(decide("mcp__calcom_create_booking", {}, "live") ?? "", /never in an unattended run/);
  assert.ok(decide("browser", {}, "live"));
  assert.ok(decide("bash", { command: "launchctl bootstrap gui/501 x.plist" }, "live"));
  assert.ok(decide("bash", { command: "bash kit/run.sh live" }, "live"));
  assert.ok(decide("bash", { command: "curl -X POST https://example.com -d a=1" }, "live"));
  assert.equal(decide("bash", { command: "ls" }, "live"), undefined);
});

test("the call tool, when the founder set one: its prep only in live, nothing else", { skip: !names.callTool() }, () => {
  const call = names.callTool()!, server = call.mcp.replace(/-/g, "_");
  const mounted = (tool: string) => `mcp__${tool.startsWith(`${server}_`) ? tool : `${server}_${tool}`}`;
  assert.match(decide(`mcp__${server}_ask`, {}, "live") ?? "", /never in an unattended run/);
  assert.match(decide(mounted(call.prep), {}, "dry") ?? "", /refused in observe mode/);
  assert.equal(decide(mounted(call.prep), {}, "live"), undefined);
  assert.match(decide(`mcp__${server}_agent_call`, {}, "live") ?? "", /never in an unattended run/);
});
