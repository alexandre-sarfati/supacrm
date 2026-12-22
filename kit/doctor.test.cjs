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
	fs.appendFileSync(`${log}.jsonl`, `${JSON.stringify({ type: "tool_execution_end", toolName: "mcp__supacrm_log", isError: true, result: { content: [{ type: "text", text: '{"ok":false,"error":"nobody"}' }] } })}\n`);
	assert.equal(report(), "Broken: connectors failed in the session: calendar (did not connect: Transport not connected); gmail (broke on a call: MCP subprocess exited with code 1 before responding).");
});

// The runs of 8 and 9 December: what broke and the report did not say.
const runsPy = (env, ...a) => execFileSync("python3", [path.join(__dirname, "runs.py"), ...a], { encoding: "utf8", env: { ...process.env, KIT_RUN_MODE: "live", ...env } }).trim();
const fresh = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-runs-")); return { d, log: path.join(d, "run"), report: (rc = "0", env = {}) => runsPy({ KIT_STATE: d, ...env }, "report", d, path.join(d, "run"), "live", rc, "4", "77", d, "Tuesday 8 December, 14:01").split("\n") }; };
const said = text => `${JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text }] } })}\n`;

test("a session the model's provider refused: the report says why from the stream, and it is a setup issue", () => {
	const { d, log, report } = fresh();
	fs.writeFileSync(`${log}.err`, "");
	fs.writeFileSync(`${log}.jsonl`, `${JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "error", content: [], errorMessage: '403 {"type":"error","error":{"type":"permission_error","message":"OAuth authentication is currently not allowed for this organization.","details":{"error_code":"oauth_not_allowed_for_organization"}},"request_id":"req_1"}' } })}\n`);
	const lines = report("1");
	assert.equal(lines.at(-2), "Session: stopped: 403 oauth_not_allowed_for_organization OAuth authentication is currently not allowed for this organization.");
	assert.match(lines.at(-1), /^Broken: setup issue open, at the top of today\.md: The hourly session was refused by the model's provider: 403 oauth_not_allowed_for_organization/);
	// The same refusal an hour later (another request id) is the same issue, counted.
	fs.writeFileSync(`${log}.jsonl`, fs.readFileSync(`${log}.jsonl`, "utf8").replace("req_1", "req_2"));
	report("1");
	assert.match(fs.readFileSync(path.join(d, "today.md"), "utf8"), /^## Setup broken: 1 open issue,.*\n\n- [0-9a-f]{8}, .*, 2 times since .*refused by the model's provider/);
	// A passing overload is said on the Session line and is no setup issue; a session that ended on its own words is neither.
	const b = fresh();
	fs.writeFileSync(`${b.log}.jsonl`, `${JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "error", content: [], errorMessage: '529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}' } })}\n`);
	assert.deepEqual(b.report("1").slice(-2), ["Session: stopped: 529 Overloaded", "Broken: nothing."]);
	fs.writeFileSync(`${b.log}.jsonl`, said("1 finding fixed."));
	assert.deepEqual(b.report().slice(-2), ["Session: 1 finding fixed.", "Broken: nothing."]);
});

test("a count of zero failures is no failure: the map's own line breaks nothing, a real failure is named", () => {
	const { log, report } = fresh();
	fs.writeFileSync(`${log}.jsonl`, said("Nothing to settle."));
	fs.writeFileSync(`${log}.map`, `${JSON.stringify({ at: "2026-12-09T07:00:24.920Z", market: "example-market", buyers: 679, newLeads: 0, signals: 0, failed: 0, leftOut: {} })}\n`);
	assert.equal(report().at(-1), "Broken: nothing.");
	fs.writeFileSync(`${log}.map`, `${JSON.stringify({ at: "2026-12-09T07:00:24.920Z", market: "example-market", buyers: 679, newLeads: 0, signals: 0, failed: 2, leftOut: {} })}\n`);
	assert.equal(report().at(-1), "Broken: map: 2 failed.");
	fs.writeFileSync(`${log}.map`, "map.cjs failed: the map was not read\n");
	assert.equal(report().at(-1), "Broken: map.cjs failed: the map was not read.");
});

test("a live sweep that did not write inbound.json is reported, is an issue, and its ledger row says missed", () => {
	const { d, log, report } = fresh();
	fs.writeFileSync(`${log}.jsonl`, said("In the day's sweep, nothing to log."));
	fs.writeFileSync(path.join(d, "inbound.json"), JSON.stringify({ gmail: "2026-12-08T03:05:23Z" }));
	assert.equal(report("0", { KIT_SWEEP: "done" }).at(-1), "Broken: nothing.");
	assert.match(report("0", { KIT_SWEEP: "missed" }).at(-1), /^Broken: setup issue open, at the top of today\.md: The day's sweep ended without writing inbound\.json/);
	const rep = path.join(d, "report.txt"), ledger = path.join(d, "runs.jsonl");
	fs.writeFileSync(rep, "x\n");
	runsPy({ KIT_SWEEP: "missed" }, "record", ledger, "2026-12-09", "2026-12-09T0800", "live", "0", rep, d);
	runsPy({ KIT_SWEEP: "done" }, "record", ledger, "2026-12-09", "2026-12-09T0900", "live", "0", rep, d);
	runsPy({ KIT_SWEEP: "" }, "record", ledger, "2026-12-09", "2026-12-09T1000", "live", "0", rep, d);
	const rows = fs.readFileSync(ledger, "utf8").trim().split("\n");
	assert.deepEqual(rows.map(l => JSON.parse(l).sweep), ["missed", "done", undefined]);
	// What run.sh greps to sweep again on the next run.
	assert.match(rows[0], /"day": "2026-12-09".*"mode": "live".*"sweep": "missed"/);
	assert.match(rows[1], /"day": "2026-12-09".*"mode": "live".*"sweep": "done"/);
});

test("the doctor's last run: a warning when the last live run failed or a scheduled hour has no run", () => {
	const { lastRun } = require("./doctor.cjs");
	const row = (at, exit = 0, mode = "live") => ({ at, mode, exit });
	const tue = ["0800", "0900", "1000", "1100", "1200", "1300"].map(h => row(`2026-12-08T${h}`));
	const on = { tz: "Europe/Paris", scheduled: true }, at = utc => new Date(utc);
	// 14:02 in Paris, the 14:00 run going on: every hour ran.
	assert.equal(lastRun(tue, at("2026-12-08T13:02:00Z"), on), "live at 2026-12-08 13:00, exit 0");
	const failed = lastRun([...tue, row("2026-12-08T1400", 1)], at("2026-12-08T14:02:00Z"), on);
	assert.equal(failed.level, "WARN");
	assert.match(failed.detail, /the last live run \(2026-12-08 14:00\) ended with exit 1: its report is reports\/2026-12-08T1400-live\.txt/);
	// A dry run after it does not hide it, and covers no hour.
	assert.match(lastRun([...tue, row("2026-12-08T1400", 1), row("2026-12-08T1404", 0, "dry")], at("2026-12-08T14:10:00Z"), on).detail, /^dry at 2026-12-08 14:04, exit 0; the last live run \(2026-12-08 14:00\) ended with exit 1/);
	// 17:50 in Paris and nothing since 13:00: four hours missed (14 to 17); off the schedule, nobody expects them.
	const late = lastRun(tue, at("2026-12-08T16:50:00Z"), on);
	assert.match(late.detail, /no live run at 12-08 14:00, 12-08 15:00, 12-08 16:00, 12-08 17:00 \(4 of the last 24 hours' scheduled runs\)/);
	assert.equal(lastRun(tue, at("2026-12-08T16:50:00Z"), { ...on, scheduled: false }), "live at 2026-12-08 13:00, exit 0");
	// Monday 08:02 after Saturday's last run at 19:00: the night and the Sunday are no miss.
	assert.equal(lastRun([row("2026-12-05T1800"), row("2026-12-05T1900")], at("2026-12-07T07:02:00Z"), on), "live at 2026-12-05 19:00, exit 0");
	// Saturday is a day of the schedule: nothing since Friday 19:00 is a miss.
	assert.match(lastRun([row("2026-12-04T1900")], at("2026-12-05T08:00:00Z"), on).detail, /no live run at 12-05 08:00/);
});
