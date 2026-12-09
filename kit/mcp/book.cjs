// The book's client for the founder's local tools: a tiny MCP-over-HTTP client, the book's two tools (ask, log;
// server and tool names from ../names.cjs), and the outbox: a log the book did not take is kept in a local
// file and sent again at the next call, so an action that happened is never lost to the book.
// Used by gmail.cjs (send_draft, create_draft) and by the kit's scripts (review, doctor).
// No dependency. Paths can be moved for a test: KIT_MCP_JSON, KIT_STATE.
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");

const names = require("../names.cjs");

const MCP_JSON = () => names.mcpJson();
const STATE = () => process.env.KIT_STATE || names.state;
const OUTBOX = () => path.join(STATE(), "outbox.jsonl");

/**
 * One server: its url and its Authorization header (a `!command` value is run, as omp does). The book, when the local
 * file names it (`book`, written by install.sh): that address, with the member's key from the Keychain. Else the local
 * file's `servers`, else the assistant's MCP config.
 */
async function server(name) {
	const local = names.local();
	if (name === names.server && local.book) {
		const key = names.secret("KIT_BOOK_KEY");
		if (!key) throw new Error(`no key of the book in the Keychain: security add-generic-password -U -s ${names.name} -a KIT_BOOK_KEY -w`);
		return { url: new URL("/mcp", local.book).href, auth: `Bearer ${key}` };
	}
	return entry(name, local.servers?.[name] ?? JSON.parse(fs.readFileSync(MCP_JSON(), "utf8")).mcpServers?.[name], { KIT_TOKENS: names.tokens });
}
/** One http entry of an MCP config as a server: its url, and its Authorization header resolved as omp resolves it. */
async function entry(name, s, env = {}) {
	if (!s?.url) throw new Error(`${names.local().servers ? "the local file and " : ""}${MCP_JSON()} hold no http server named ${name}`);
	let auth = s.headers?.Authorization ?? "";
	if (auth.startsWith("!")) auth = await new Promise((resolve, reject) =>
		execFile("/bin/sh", ["-c", auth.slice(1)], { timeout: 40000, env: { ...process.env, ...env } }, (err, out, errOut) => err ? reject(new Error(`${name} token: ${String(errOut || err.message).trim().slice(0, 300)}`)) : resolve(out.trim())));
	return { url: s.url, auth };
}

/** How long a refused call (429) waits: the server's `Retry-After` in seconds, else until the next clock minute; never past a minute and a bit. */
function waitOf(retryAfter, now = Date.now()) {
	const s = Number(retryAfter);
	return Math.min(Number.isFinite(s) && s > 0 ? s * 1000 : 60000 - (now % 60000) + 1000, 61000);
}

/** The JSON-RPC answer of one POST, whether the server answers JSON or one SSE event. A call refused for going too fast waits and is sent once more. */
async function rpc(srv, body, session, timeoutMs = 60000) {
	const post = () => fetch(srv.url, {
		method: "POST", signal: AbortSignal.timeout(timeoutMs),
		headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(srv.auth ? { authorization: srv.auth } : {}), ...(session ? { "mcp-session-id": session } : {}) },
		body: JSON.stringify(body),
	});
	let res = await post();
	if (res.status === 429) {
		await res.text();
		await new Promise(r => setTimeout(r, waitOf(res.headers.get("retry-after"))));
		res = await post();
	}
	const text = await res.text();
	if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} from ${new URL(srv.url).host}: ${text.slice(0, 200)}`), { status: res.status });
	const data = (res.headers.get("content-type") ?? "").includes("event-stream") ? text.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).pop() : text;
	return { msg: data ? JSON.parse(data) : {}, session: res.headers.get("mcp-session-id") ?? session };
}

/** One request to one server (its name in mcp.json, or an `entry` already resolved); a server that keeps sessions wants the handshake first. Answers the JSON-RPC message. */
async function request(name, method, params, timeoutMs) {
	const srv = typeof name === "string" ? await server(name) : name;
	const send = session => rpc(srv, { jsonrpc: "2.0", id: 2, method, params }, session, timeoutMs);
	try { return (await send()).msg; } catch (e) {
		if (e.status !== 400 && e.status !== 404) throw e;
		const { session } = await rpc(srv, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "kit", version: "1" } } }, undefined, timeoutMs);
		await rpc(srv, { jsonrpc: "2.0", method: "notifications/initialized" }, session, timeoutMs).catch(() => {});
		return (await send(session)).msg;
	}
}

/** Calls one tool of one server of mcp.json. Answers its text (parsed when it is JSON); a tool error throws with `toolError`. */
async function callTool(name, tool, args = {}, timeoutMs) {
	const msg = await request(name, "tools/call", { name: tool, arguments: args }, timeoutMs);
	if (msg.error) throw new Error(`${name}.${tool}: ${msg.error.message}`);
	const text = (msg.result?.content ?? []).filter(c => c.type === "text").map(c => c.text).join("\n");
	let answer = text;
	try { answer = JSON.parse(text); } catch {}
	// The book refuses with { ok: false, error: <code>, message, fix }: the code is what callers match on.
	if (msg.result?.isError) throw Object.assign(new Error(answer?.message || text || `${name}.${tool} failed`), { toolError: true, code: answer?.error, fix: answer?.fix });
	return answer;
}

/** The tools a server lists, by name. */
async function listTools(name) {
	return (await request(name, "tools/list")).result?.tools ?? [];
}

/** One call to the book (a refused one, 429, waits as the server says and is sent once more: `rpc`). */
const book = (tool, args) => callTool(names.server, tool, args);
const ask = person => book(names.ask, person ? { person } : {});
/** One person, or null when the book holds nobody under that key or address. */
async function askPerson(ref) {
	try { return await ask(ref); } catch (e) { if (e.code === "nobody") return null; throw e; }
}
const log = args => book(names.log, args);

function readOutbox() {
	try { return fs.readFileSync(OUTBOX(), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)); } catch { return []; }
}
function writeOutbox(items) {
	fs.mkdirSync(STATE(), { recursive: true });
	if (items.length) fs.writeFileSync(OUTBOX(), items.map(i => JSON.stringify(i)).join("\n") + "\n");
	else fs.rmSync(OUTBOX(), { force: true });
}

/**
 * Sends again every log kept in the outbox. A log the book refuses in words (nobody matches, a bad field) will
 * never pass as it is: it stays, marked `refused`, for a person to read. Answers what left and what stays.
 */
async function flushOutbox(send = log) {
	const waiting = readOutbox();
	// An observe run writes nothing, a kept log included: it leaves at the next live call.
	if (!waiting.length || process.env.KIT_RUN_MODE === "dry") return { sent: 0, left: waiting.length };
	const left = [];
	let sent = 0;
	for (const item of waiting) {
		try { await send(item.args); sent++; } catch (e) {
			left.push({ ...item, tries: (item.tries ?? 1) + 1, lastError: String(e.message).slice(0, 300), ...(e.toolError ? { refused: true } : {}) });
		}
	}
	writeOutbox(left);
	return { sent, left: left.length };
}

/**
 * Logs to the book now; on failure the log goes to the outbox and the answer says so. The outbox is flushed first,
 * so an older log never lands after a newer one. `what` names the action for whoever reads the outbox.
 * `keepRefused: false`: a log the book refuses in words is not kept (it would never pass as it is); the caller, who
 * can still log it right, gets the refusal (`refused`).
 */
async function logOrKeep(args, what, send = log, keepRefused = true) {
	const earlier = await flushOutbox(send);
	try {
		const answer = await send(args);
		return { logged: true, answer, ...(earlier.sent ? { outboxSentNow: earlier.sent } : {}), ...(earlier.left ? { outboxStillWaiting: earlier.left } : {}) };
	} catch (e) {
		if (e.toolError && !keepRefused) return { logged: false, refused: true, error: String(e.message).slice(0, 300) };
		writeOutbox([...readOutbox(), { at: new Date().toISOString(), what, args, tries: 1, lastError: String(e.message).slice(0, 300), ...(e.toolError ? { refused: true } : {}) }]);
		return { logged: false, error: String(e.message).slice(0, 300), outbox: OUTBOX() };
	}
}

/** The first clause of a text: what the board prints after "Email sent:". */
function firstClause(text, max = 110) {
	const line = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^(hi|hello|hey|bonjour|salut|dear|cher|chère|hallo|hola|ciao)\b[^.!?]{0,40}[,!.]?$/i.test(l))[0] ?? "";
	const clause = line.split(/(?<=[.!?])\s/)[0];
	return clause.length > max ? `${clause.slice(0, max - 1)}…` : clause;
}

/** The note of an email line: the subject first (the board prints the first clause), then the ids a later run matches on. */
function emailNote({ subject, threadId, messageId, gist, by }) {
	const head = subject.replace(/[.;()[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 68) || "No subject";
	return `${head} (thread ${threadId}, message ${messageId})${gist ? `; gist: ${gist}` : ""}${by ? `; ${by}` : ""}`;
}

/** A text of the book without its fences (⟦data⟧…⟦/data⟧, packages/rules/src/fence.ts). */
const unfence = s => String(s ?? "").replace(/⟦\/?data⟧/g, "");
/** A book answer with every string unfenced, however deep. */
const unfenceAll = v => typeof v === "string" ? unfence(v) : Array.isArray(v) ? v.map(unfenceAll) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, unfenceAll(w)])) : v;

module.exports = { waitOf, STATE, OUTBOX, server, entry, callTool, listTools, book, ask, askPerson, log, logOrKeep, flushOutbox, readOutbox, writeOutbox, firstClause, emailNote, unfence, unfenceAll, names };
