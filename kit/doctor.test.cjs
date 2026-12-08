// The health check tells the truth: `node --test kit/doctor.test.cjs`. Offline; the cases are the run of 7 December,
// 18:00: the session's gmail server crashed on a moved instance file and a connector never connected, while the doctor,
// which started gmail its own way, was green and the report said "Broken: nothing".
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kit-doctor-"));
process.env.KIT_STATE = dir;
process.env.KIT_INSTANCE = path.join(dir, "instance.json");
fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ founder: "Ada Founder", inside_domains: ["ourteam.example"], signatures: {} }));
const { connector } = require("./doctor.cjs");
const gmail = env => ({ type: "stdio", command: process.execPath, args: [path.join(__dirname, "mcp", "gmail.cjs")], env });

test("a connector is started from its own entry of the MCP config: the entry's env decides, not the doctor's", async () => {
	assert.equal(await connector("gmail", gmail({ KIT_INSTANCE: process.env.KIT_INSTANCE })), "starts, 5 tools");
	await assert.rejects(connector("gmail", gmail({ KIT_INSTANCE: path.join(dir, "moved-away.json") })), /exited with code 1 before answering: Error: KIT_INSTANCE .* names no file: .*moved-away\.json/);
	await assert.rejects(connector("gone", { command: path.join(dir, "no-such-server") }), /ENOENT/);
});

test("the report names each connector that failed the session, and says nothing broke only when none did", () => {
	const log = path.join(dir, "run");
	const report = () => execFileSync("python3", [path.join(__dirname, "runs.py"), "report", dir, log, "live", "0", "16", "87", dir, "Monday 7 December, 18:01"], { encoding: "utf8" }).trim().split("\n").pop();
	fs.writeFileSync(`${log}.jsonl`, `${JSON.stringify({ type: "tool_execution_end", toolName: "mcp__gmail_get_thread", isError: false, result: { content: [{ type: "text", text: "{}" }] } })}\n`);
	fs.writeFileSync(`${log}.err`, "");
	assert.equal(report(), "Broken: nothing.");
	fs.writeFileSync(`${log}.err`, 'Warning: MCP server "calendar" failed to connect: Transport not connected; its tools are unavailable for this run.\n');
	fs.appendFileSync(`${log}.jsonl`, `${JSON.stringify({ type: "tool_execution_end", toolName: "mcp__gmail_get_thread", isError: true, result: { content: [{ type: "text", text: "MCP failure\nserver: gmail\ntool: get_thread\ntransport: stdio\nstage: receive\nfailure: eof\nretryable: no\nmessage: MCP subprocess exited with code 1 before responding\n/kit/names.cjs:41" }] } })}\n`);
	// A tool that refuses (the book's own error) is no broken connector.
	fs.appendFileSync(`${log}.jsonl`, `${JSON.stringify({ type: "tool_execution_end", toolName: "mcp__gtmsync_log", isError: true, result: { content: [{ type: "text", text: '{"ok":false,"error":"nobody"}' }] } })}\n`);
	assert.equal(report(), "Broken: connectors failed in the session: calendar (did not connect: Transport not connected); gmail (broke on a call: MCP subprocess exited with code 1 before responding).");
});
