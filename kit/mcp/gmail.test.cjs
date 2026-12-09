// Offline proof that a send and a draft reach the pipeline by themselves: `node --test kit/mcp/gmail.test.cjs`.
// Gmail and the pipeline are fakes; the outbox is a real file in a temporary state folder.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

delete process.env.KIT_RUN_MODE;
process.env.KIT_STATE = fs.mkdtempSync(path.join(os.tmpdir(), "kit-state-"));
// The instance of the test: one signature, one inside domain, a founder's name.
process.env.KIT_INSTANCE = path.join(process.env.KIT_STATE, "instance.json");
fs.writeFileSync(process.env.KIT_INSTANCE, JSON.stringify({ founder: "Ada Founder", inside_domains: ["ourteam.example"], signatures: { product: { when: "to a customer of the product", text: "Ada Founder\nFounder", html: "<div>Ada Founder</div>", seen: "Ada Founder" } } }));
const real = require("./book.cjs");
const gmail = require("./gmail.cjs");
const { createDraft, sendDraft, ownerClick } = gmail.__test;
// The founder's click in the send dialog: given here unless a test says otherwise.
let clicks = [];
const clicking = answer => { clicks = []; gmail.__test.click = async shown => { clicks.push(shown); return typeof answer === "function" ? answer(clicks.length) : answer; }; };
clicking(true);
// The send check (../send-check.test.cjs proves its rules): passing here unless a test says otherwise, never the real channels.
let checks = [];
const checking = answer => { checks = []; gmail.__test.check = async (key, opts) => { checks.push({ key, ...opts }); const a = typeof answer === "function" ? answer(checks.length) : answer; return { at: `2026-12-03T15:25:0${checks.length}.000Z`, channels: { gmail: { read: "yes" } }, reasons: [], ...a }; }; };
checking({ ok: true });

const b64 = s => Buffer.from(s, "utf8").toString("base64url");
const draftMessage = to => ({ id: "m-draft", threadId: "t1", snippet: "", labelIds: ["DRAFT"], internalDate: "1", payload: { mimeType: "text/plain", body: { data: b64("Hello Jane,\n\nYour trial ends on 5 December. Shall we talk on Monday?\n") }, headers: [{ name: "To", value: to }, { name: "Subject", value: "Your trial (ends 5 Dec.)" }] } });

/** A fake Gmail: records what was asked, answers one draft, one send. */
function fakeGmail(to = "Jane <jane@acme.com>") {
	const calls = [];
	gmail.__test.api = async (p, init = {}) => {
		calls.push(`${init.method ?? "GET"} ${p.split("?")[0]}`);
		if (p.startsWith("/drafts/send")) return { id: "m-sent", threadId: "t1" };
		if (p.startsWith("/drafts?")) return { drafts: [] };
		if (p === "/drafts") return { id: "r9", message: { id: "m-draft", threadId: "t9" } };
		if (p.startsWith("/drafts/")) return { id: "r1", message: draftMessage(to) };
		if (p.startsWith("/messages/m-sent")) return { internalDate: String(Date.UTC(2026, 11, 3, 15, 25, 7, 123)) };
		throw new Error(`unexpected Gmail call ${p}`);
	};
	return calls;
}

/** A fake pipeline: holds jane@acme.com; `down` makes every log fail as the network would. */
function fakeCrm({ down = false } = {}) {
	const state = { down, logs: [] };
	const send = async args => { if (state.down) throw new Error("fetch failed"); state.logs.push(args); return { person: "l:jane", saved: Object.keys(args).filter(k => k !== "person") }; };
	gmail.__test.crm = {
		...real,
		askPerson: async ref => (/jane@acme\.com|l:jane/.test(ref) ? { key: "l:jane", next: { channel: "email", due: "2026-12-04", what: "Answer her question about the trial." } } : null),
		logOrKeep: (args, what, _send, keepRefused) => real.logOrKeep(args, what, send, keepRefused),
		flushOutbox: () => real.flushOutbox(send),
	};
	return state;
}

test("a send writes the pipeline's line itself: thread, message, Gmail's time, subject, gist, the founder's click", async () => {
	const calls = fakeGmail(), crm = fakeCrm();
	const out = await sendDraft({ id: "r1", next: { channel: "email", due: "2026-12-10", what: "Follow up in the same thread." } });
	assert.equal(out.sent, "yes");
	assert.equal(out.at, "2026-12-03T15:25:07.123Z");
	assert.equal(out.crm.logged, "yes");
	const [log] = crm.logs;
	assert.equal(log.person, "l:jane");
	assert.deepEqual({ channel: log.done.channel, outcome: log.done.outcome, at: log.done.at, externalId: log.done.externalId }, { channel: "email", outcome: "sent", at: "2026-12-03T15:25:07.123Z", externalId: "gmail:m-sent" });
	assert.match(log.done.note, /^Your trial ends 5 Dec \(thread t1, message m-sent\); gist: Your trial ends on 5 December\.; sent by the assistant on the founder's click$/);
	assert.equal(log.next.due, "2026-12-10");
	assert.ok(calls.indexOf("POST /drafts/send") > 0);
	const kept = fs.readFileSync(path.join(process.env.KIT_STATE, "sends.jsonl"), "utf8");
	assert.match(kept, /"messageId":"m-sent"/);
});

test("nobody in the pipeline for the recipient: refused before anything leaves", async () => {
	const calls = fakeGmail("Bob <bob@unknown.io>");
	fakeCrm();
	await assert.rejects(sendDraft({ id: "r1" }), /not sent: nobody in the pipeline has bob@unknown\.io/);
	assert.ok(!calls.includes("POST /drafts/send"));
});

test("mail that is no sales conversation leaves with no line; mail between founders too", async () => {
	fakeGmail("Bob <bob@unknown.io>");
	const crm = fakeCrm();
	assert.equal((await sendDraft({ id: "r1", notSales: true })).crm, "no line: not a sales conversation");
	fakeGmail("cofounder@ourteam.example");
	assert.equal((await sendDraft({ id: "r1" })).crm, "no line: not a sales conversation");
	assert.equal(crm.logs.length, 0);
});

test("the pipeline is down: the mail leaves, the answer says NOT LOGGED, the line waits in the outbox and leaves at the next call", async () => {
	fakeGmail();
	const crm = fakeCrm({ down: true });
	const out = await sendDraft({ id: "r1" });
	assert.equal(out.sent, "yes");
	assert.match(out.crm, /^SENT BUT NOT LOGGED IN THE PIPELINE: fetch failed/);
	assert.equal(real.readOutbox().length, 1);
	assert.equal(real.readOutbox()[0].args.done.externalId, "gmail:m-sent");
	// The pipeline is back: the next call (here a draft) sends the kept line first, then its own.
	crm.down = false;
	const draft = await createDraft({ to: "jane@acme.com", subject: "Monday", body: "Shall we talk on Monday?", signature: "product", factCheck: "no checkable claim" });
	assert.equal(real.readOutbox().length, 0);
	assert.equal(crm.logs.length, 2);
	assert.equal(crm.logs[0].done.externalId, "gmail:m-sent");
	assert.deepEqual(draft.crm, { person: "l:jane", next: { channel: "email", due: "2026-12-04", what: "Gmail draft ready (draft r9): Monday. Answer her question about the trial." } });
});

test("a draft keeps its fact check beside it, and is refused without one by the tool's own schema", async () => {
	const kept = fs.readFileSync(path.join(process.env.KIT_STATE, "drafts.jsonl"), "utf8").trim().split("\n").map(l => JSON.parse(l));
	assert.deepEqual({ draftId: kept[0].draftId, factCheck: kept[0].factCheck }, { draftId: "r9", factCheck: "no checkable claim" });
	assert.ok(gmail.TOOLS.find(t => t.name === "create_draft").inputSchema.required.includes("factCheck"));
});

test("a log the pipeline refuses in words stays in the outbox, marked refused", async () => {
	real.writeOutbox([]);
	const out = await real.logOrKeep({ person: "x" }, "test", async () => { throw Object.assign(new Error("Nobody in the book matches"), { toolError: true, code: "nobody" }); });
	assert.equal(out.logged, false);
	assert.equal(real.readOutbox()[0].refused, true);
	real.writeOutbox([]);
});

test("a caller who can still log it right gets the refusal, and the outbox keeps nothing that can never leave", async () => {
	real.writeOutbox([]);
	const out = await real.logOrKeep({ person: "x", next: {} }, "test", async () => { throw Object.assign(new Error("say `next.reason`"), { toolError: true, code: "reason" }); }, false);
	assert.deepEqual(out, { logged: false, refused: true, error: "say `next.reason`" });
	assert.equal(real.readOutbox().length, 0);
});

test("the send gate: one general yes sends nothing (the slip of 4 December), one click sends one mail, a run sends none", async () => {
	// 4 December: one "yes" in chat, and the assistant sent four mails by writing his go itself. No click: four refusals.
	let calls = fakeGmail(), crm = fakeCrm();
	clicking(false);
	for (const id of ["r1", "r2", "r3", "r4"]) await assert.rejects(sendDraft({ id, go: "oui, vas-y", person: "l:jane" }), /not sent: the founder did not click Send/);
	assert.equal(clicks.length, 4, "each mail asked for its own click");
	assert.deepEqual(clicks[0], { to: "Jane <jane@acme.com>", subject: "Your trial (ends 5 Dec.)", gist: "Your trial ends on 5 December." });
	assert.ok(!calls.includes("POST /drafts/send"));
	assert.equal(crm.logs.length, 0);
	// One click is one message: the second mail waits for its own.
	calls = fakeGmail(); crm = fakeCrm();
	clicking(n => n === 1);
	assert.equal((await sendDraft({ id: "r1" })).sent, "yes");
	await assert.rejects(sendDraft({ id: "r2" }), /not sent: the founder did not click Send/);
	assert.equal(calls.filter(c => c === "POST /drafts/send").length, 1);
	// An unattended run shows no dialog and has no click.
	process.env.KIT_RUN_MODE = "live";
	try { assert.equal(await ownerClick({ to: "jane@acme.com", subject: "s", gist: "g" }), false); } finally { delete process.env.KIT_RUN_MODE; }
	// The tool asks for the draft alone: no words stand for the click.
	assert.deepEqual(gmail.TOOLS.find(t => t.name === "send_draft").inputSchema.required, ["id"]);
	clicking(true);
});

test("the first clause skips the greeting", () => {
	assert.equal(real.firstClause("Bonjour Hervé,\n\nVoici la proposition. Elle tient en une page."), "Voici la proposition.");
});

test("a read past the per-minute quota (403 rateLimitExceeded) waits and asks again; a write and a real refusal do not", async () => {
	const realFetch = globalThis.fetch;
	const answers = [];
	globalThis.fetch = async () => answers.shift();
	const refused = (status, reason) => new Response(JSON.stringify({ error: { code: status, errors: [{ reason }] } }), { status });
	try {
		gmail.__test.token = Promise.resolve("Bearer test");
		answers.push(refused(403, "rateLimitExceeded"), new Response(JSON.stringify({ emailAddress: "ada@ourteam.example" }), { status: 200 }));
		assert.deepStrictEqual(await gmail.__test.gmailApi("/profile"), { emailAddress: "ada@ourteam.example" });
		answers.push(refused(403, "rateLimitExceeded"));
		await assert.rejects(gmail.__test.gmailApi("/drafts", { method: "POST", body: "{}" }), /Gmail 403/, "a write is never sent twice");
		answers.push(refused(403, "insufficientPermissions"));
		await assert.rejects(gmail.__test.gmailApi("/profile"), /Gmail 403/, "a refusal that is no quota is said at once");
		assert.strictEqual(answers.length, 0);
	} finally { globalThis.fetch = realFetch; }
});

test("a call the book refuses for going too fast (429) waits the server's Retry-After and goes once more", async () => {
	const http = require("node:http");
	let hits = 0;
	const srv = http.createServer((req, res) => {
		req.resume();
		req.on("end", () => {
			hits++;
			if (hits === 1) { res.writeHead(429, { "retry-after": "1", "content-type": "application/json" }); return res.end('{"jsonrpc":"2.0","error":{"code":-32029,"message":"slow"},"id":null}'); }
			res.writeHead(200, { "content-type": "application/json" });
			res.end(JSON.stringify({ jsonrpc: "2.0", id: 2, result: { content: [{ type: "text", text: '{"ok":true}' }] } }));
		});
	});
	await new Promise(r => srv.listen(0, "127.0.0.1", r));
	const file = path.join(process.env.KIT_STATE, "mcp-429.json");
	fs.writeFileSync(file, JSON.stringify({ mcpServers: { slow: { url: `http://127.0.0.1:${srv.address().port}/mcp` } } }));
	const before = process.env.KIT_MCP_JSON;
	process.env.KIT_MCP_JSON = file;
	try {
		const t0 = Date.now();
		assert.deepStrictEqual(await real.callTool("slow", "ask", {}), { ok: true });
		assert.ok(hits === 2 && Date.now() - t0 >= 900, "one wait of the server's second, one more call");
		assert.strictEqual(real.waitOf(null, 30_000), 31_000, "no Retry-After: until the next clock minute");
		assert.strictEqual(real.waitOf("600"), 61_000, "never past a minute and a bit");
	} finally {
		if (before === undefined) delete process.env.KIT_MCP_JSON; else process.env.KIT_MCP_JSON = before;
		srv.close();
	}
});

test("the send check runs inside the send: before the dialog and again after the click, on the person's key and the draft's time", async () => {
	const calls = fakeGmail(); fakeCrm(); clicking(true); checking({ ok: true });
	const out = await sendDraft({ id: "r1", goAt: "2026-12-03T15:00:00Z" });
	assert.equal(out.sent, "yes");
	assert.equal(checks.length, 2);
	assert.deepEqual(checks.map(c => [c.key, c.draftCreatedAt, c.goAt]), Array(2).fill(["l:jane", "1970-01-01T00:00:00.001Z", "2026-12-03T15:00:00Z"]));
	// The record carries the check that passed last, the one after the click.
	assert.deepEqual(out.send_check, { at: "2026-12-03T15:25:02.000Z", channels: { gmail: { read: "yes" } } });
	const kept = fs.readFileSync(path.join(process.env.KIT_STATE, "sends.jsonl"), "utf8").trim().split("\n").map(l => JSON.parse(l)).at(-1);
	assert.deepEqual(kept.send_check, out.send_check);
	assert.ok(calls.includes("POST /drafts/send"));
});

test("a refusal before the dialog: no dialog, nothing sent, nothing written, the reasons given", async () => {
	const calls = fakeGmail(), crm = fakeCrm(); clicking(true);
	checking({ ok: false, reasons: ["whatsapp could not be read (failed, locked)", "they wrote on whatsapp at 2026-12-03T15:20:00.000Z"] });
	const before = fs.readFileSync(path.join(process.env.KIT_STATE, "sends.jsonl"), "utf8");
	await assert.rejects(sendDraft({ id: "r1" }), /not sent: the send check refused this mail before the dialog was shown \(draft r1, l:jane\): whatsapp could not be read \(failed, locked\); they wrote on whatsapp at/);
	assert.equal(clicks.length, 0, "he is asked nothing");
	assert.ok(!calls.includes("POST /drafts/send"));
	assert.equal(crm.logs.length, 0);
	assert.equal(fs.readFileSync(path.join(process.env.KIT_STATE, "sends.jsonl"), "utf8"), before);
	checking({ ok: true });
});

test("a reply that lands while the dialog waits: the check after his click refuses, nothing leaves", async () => {
	const calls = fakeGmail(), crm = fakeCrm(); clicking(true);
	checking(n => (n === 1 ? { ok: true } : { ok: false, reasons: ["they wrote on gmail at 2026-12-03T15:25:01.500Z, after this text was written"] }));
	await assert.rejects(sendDraft({ id: "r1" }), /not sent: the send check refused this mail after the founder's click \(draft r1, l:jane\): they wrote on gmail/);
	assert.equal(clicks.length, 1);
	assert.equal(checks.length, 2);
	assert.ok(!calls.includes("POST /drafts/send"));
	assert.equal(crm.logs.length, 0);
	checking({ ok: true });
});

test("nobody of the pipeline to read: sent as before, and the answer says the check did not run; no argument skips it for somebody the pipeline holds", async () => {
	fakeGmail("Bob <bob@unknown.io>"); fakeCrm(); clicking(true); checking({ ok: true });
	const out = await sendDraft({ id: "r1", notSales: true });
	assert.match(out.send_check, /^not run: the pipeline holds none of the recipients/);
	assert.equal(checks.length, 0);
	// notSales on a mail to somebody the pipeline holds: checked all the same.
	const calls = fakeGmail(); checking({ ok: false, reasons: ["they wrote on whatsapp"] });
	await assert.rejects(sendDraft({ id: "r1", notSales: true }), /the send check refused this mail before the dialog/);
	assert.ok(!calls.includes("POST /drafts/send"));
	assert.ok(!("bypass" in gmail.TOOLS.find(t => t.name === "send_draft").inputSchema.properties));
	checking({ ok: true });
});

test("a text written before the Gmail draft is judged from when it was written", async () => {
	fakeGmail(); fakeCrm(); clicking(true); checking({ ok: true });
	await sendDraft({ id: "r1", writtenAt: "1969-12-31T00:00:00.000Z" });
	assert.equal(checks[0].draftCreatedAt, "1969-12-31T00:00:00.000Z");
	await sendDraft({ id: "r1", writtenAt: "2026-12-03T00:00:00.000Z" });
	assert.equal(checks[2].draftCreatedAt, "1970-01-01T00:00:00.001Z", "never later than the draft itself");
});
