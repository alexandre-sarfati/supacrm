#!/usr/bin/env node
// The doctor: checks every link of the chain end to end and prints one line a link: OK, WARN (the run goes on
// and says so) or RED with the exact fix (the run stops before it writes). `run.sh doctor`; also the first
// step of every run. Reads only, except that it sends again what waits in the outbox (never in dry mode).
// Exit 1 when a link is red. A red result is told once, by a desktop notification.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const crypto = require("node:crypto");

const MCP_DIR = path.join(__dirname, "mcp");
const crm = require("./mcp/book.cjs");
const gmail = require("./mcp/gmail.cjs");
const names = crm.names;
const LABEL = names.label;
const STATE = crm.STATE();
const KIT = __dirname;
const INSTANCE = names.instance();

const lines = [];
const say = (level, link, detail, fix) => lines.push({ level, link, detail, ...(fix ? { fix } : {}) });
const short = e => String(e?.message ?? e).replace(/\s+/g, " ").slice(0, 160);
const age = ms => (ms < 3600000 ? `${Math.round(ms / 60000)} min` : ms < 172800000 ? `${Math.round(ms / 3600000)} h` : `${Math.round(ms / 86400000)} days`);
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", timeout: 45000, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, KIT_TOKENS: names.tokens } }).trim();

/** One check; a throw is its red (or its warning, for a link the run can do without). */
async function check(link, level, fix, run) {
	try { const out = await run(); if (out) say(out.level ?? "OK", link, out.detail ?? out, out.fix); } catch (e) { say(level, link, short(e), fix); }
}

const MAC = process.platform === "darwin";
const job = label => `${MAC ? "launchd" : "cron"} job ${label}`;
/** A job is on: loaded in launchd, or, where there is none, a line of the crontab that names its script. */
function jobOn(label, script) {
	try {
		if (MAC) sh("launchctl", ["print", `gui/${process.getuid()}/${label}`]);
		else return sh("crontab", ["-l"]).split("\n").some(l => !l.startsWith("#") && l.includes(path.join(KIT, script)));
		return true;
	} catch { return false; }
}

function checkSchedule() {
	const loaded = jobOn(LABEL, "run.sh");
	if (fs.existsSync(path.join(STATE, "STOP"))) return { level: "WARN", detail: "a STOP file is present: no run starts", fix: `rm "${path.join(STATE, "STOP")}"` };
	return loaded ? `${job(LABEL)} loaded: a live run each hour, Mon-Sat 08:00-19:00` : { level: "WARN", detail: `${job(LABEL)} not loaded: runs start by hand only (the founder's choice)`, fix: "run.sh enable (the founder's own decision)" };
}

/**
 * The last run, from the run ledger's rows: a warning when the last live run did not exit 0, or, while the schedule is
 * on, when an hour of the last 24 that should have run (Mon-Sat 08:00-19:00 in `tz`) has no live row. The hour going
 * on now is not counted before its 45th minute (a run holds its lock that long), nor an hour before the first row.
 */
function lastRun(rows, now, { tz, scheduled }) {
	const last = rows.at(-1), live = rows.filter(r => r.mode === "live"), lastLive = live.at(-1);
	if (!last) return { level: "WARN", detail: "no run yet", fix: "run.sh dry" };
	const local = d => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(d).map(x => [x.type, x.value])); return { slot: `${p.year}-${p.month}-${p.day}T${p.hour}`, hour: Number(p.hour), minute: Number(p.minute), sunday: p.weekday === "Sun" }; };
	const at = r => `${r.at.slice(0, 10)} ${r.at.slice(11, 13)}:${r.at.slice(13, 15)}`;
	const said = `${last.mode} at ${at(last)}, exit ${last.exit}`;
	const bad = [];
	if (lastLive && lastLive.exit !== 0) bad.push(`the last live run (${at(lastLive)}) ended with exit ${lastLive.exit}: its report is reports/${lastLive.at}-live.txt`);
	if (scheduled) {
		const ran = new Set(live.map(r => r.at.slice(0, 13))), first = rows[0].at.slice(0, 13), missing = new Set();
		for (let h = 24; h >= 0; h--) {
			const l = local(new Date(now.getTime() - h * 3600000));
			if (l.sunday || l.hour < 8 || l.hour > 19 || l.slot < first || ran.has(l.slot) || (h === 0 && l.minute < 45)) continue;
			missing.add(`${l.slot.slice(5, 10)} ${l.slot.slice(11)}:00`);
		}
		if (missing.size) bad.push(`no live run at ${[...missing].slice(-6).join(", ")}${missing.size > 6 ? ` and ${missing.size - 6} earlier` : ""} (${missing.size} of the last 24 hours' scheduled runs)`);
	}
	return bad.length ? { level: "WARN", detail: `${said}; ${bad.join("; ")}`, fix: `read ${path.join(STATE, "logs", "launchd.log")} and the report named; then run.sh live` } : said;
}

/** The collector (collect.cjs under launchd, every 5 minutes): loaded, and how old its last pass is. */
function checkCollector() {
	const label = LABEL.replace(".hourly", ".collect");
	const fix = "run.sh collect-on";
	if (!jobOn(label, "collect.cjs")) { return { level: "WARN", detail: `${job(label)} not loaded: what is new on the channels reaches the book only when collect.cjs is run by hand`, fix }; }
	const file = path.join(STATE, "history", "collect-last.json");
	if (!fs.existsSync(file)) return { level: "WARN", detail: `${job(label)} loaded, no pass yet`, fix: `wait 5 minutes, then read ${path.join(STATE, "logs", "collect.log")}` };
	const last = JSON.parse(fs.readFileSync(file, "utf8"));
	const old = Date.now() - Date.parse(last.at);
	const said = `last pass ${age(old)} ago, ${last.lines.written} line(s) written${last.notRead?.length ? `; not read: ${last.notRead.join("; ").slice(0, 200)}` : ""}`;
	// One channel silent for a day is people who wrote and whom the book does not show: said in red, by its name.
	const silent = Object.entries(JSON.parse(fs.readFileSync(path.join(STATE, "history", "collect.json"), "utf8"))).filter(([c, s]) => s.readAt && last.channels[c]?.failed && Date.now() - Date.parse(s.readAt) > 86400000);
	if (silent.length) return { level: "RED", detail: silent.map(([c, s]) => `${c} not read since ${s.readAt.slice(0, 16)}: ${last.channels[c].failed}`).join("; "), fix: `read ${path.join(STATE, "logs", "collect.log")}` };
	return old > 20 * 60000 || last.notRead?.length ? { level: "WARN", detail: said, fix: `read ${path.join(STATE, "logs", "collect.log")}` } : said;
}

/** An OAuth token file: present, refreshable, and `oauth.py header` answers a bearer. */
function checkToken(name) {
	const file = path.join(names.tokens, `${name}.json`);
	const s = JSON.parse(fs.readFileSync(file, "utf8"));
	const bearer = sh("python3", [path.join(MCP_DIR, "oauth.py"), "header", name]);
	if (!bearer.startsWith("Bearer ")) throw new Error("oauth.py answered no bearer");
	const left = JSON.parse(fs.readFileSync(file, "utf8")).expires_at * 1000 - Date.now();
	return `token answers (file written ${age(Date.now() - fs.statSync(file).mtimeMs)} ago, good for ${age(Math.max(left, 0))}, ${s.refresh_token ? "refresh token held" : "NO refresh token: it will need a new login"})`;
}

async function tools(server, wanted) {
	const names = (await crm.listTools(server)).map(t => t.name);
	const missing = wanted.filter(w => !names.includes(w));
	if (missing.length) throw new Error(`reachable, but no tool ${missing.join(", ")} (it lists ${names.length})`);
	return `reachable and authorised, ${names.length} tools, ${wanted.join(" and ")} listed`;
}

/**
 * One connector as the assistant's session starts it, from its own entry of the MCP config: the command, args and env
 * of a local server, the url and headers of a remote one. Then the handshake and its tools/list.
 */
async function connector(name, e) {
	if (e.url) return `answers, ${(await crm.listTools(await crm.entry(name, e))).length} tools`;
	return new Promise((resolve, reject) => {
		const p = spawn(e.command, e.args ?? [], { cwd: e.cwd, env: { ...process.env, ...e.env }, stdio: ["pipe", "pipe", "pipe"] });
		let out = "", err = "";
		const end = (settle, value) => { clearTimeout(t); p.kill(); settle(value); };
		const t = setTimeout(() => end(reject, new Error("started, no answer in 30 s")), 30000);
		const send = m => p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...m })}\n`);
		p.on("error", x => end(reject, x));
		p.stdin.on("error", () => {});
		p.stderr.on("data", d => { err += d; });
		// Its own error line (a thrown Error's), else the last thing it wrote.
		p.on("close", code => end(reject, new Error(`exited with code ${code} before answering: ${err.trim().split("\n").find(l => /^\w*Error: /.test(l)) ?? err.trim().split("\n").pop()}`)));
		p.stdout.on("data", d => {
			out += d;
			for (let nl; (nl = out.indexOf("\n")) >= 0; out = out.slice(nl + 1)) {
				let msg = {};
				try { msg = JSON.parse(out.slice(0, nl)); } catch {}
				if (msg.id === 1) { send({ method: "notifications/initialized" }); send({ id: 2, method: "tools/list" }); }
				if (msg.id === 2) msg.result?.tools ? end(resolve, `starts, ${msg.result.tools.length} tools`) : end(reject, new Error(`lists no tool: ${JSON.stringify(msg.error ?? msg).slice(0, 120)}`));
			}
		});
		send({ id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "kit doctor", version: "1" } } });
	});
}

async function main() {
	await check("schedule", "WARN", "run.sh enable", checkSchedule);
	await check("collector", "WARN", "run.sh collect-on", checkCollector);
	await check("no secret in the kit", "RED", "move the file out of the kit (KIT_TOKENS names where token files live), then run check-secrets.cjs again", () => {
		const found = require("./check-secrets.cjs").secrets();
		if (found.length) throw new Error(`secret-looking file(s) git would take: ${found.join(", ")}`);
		return "none";
	});
	await check("instance file", "WARN", "fill your name and signatures in the instance file (`members.<you>`: `founder`, `signatures`; instances/example.json shows the shape): INSTALL.md", () => {
		const missing = ["founder", "inside_domains", "signatures"].filter(k => !INSTANCE[k] || !Object.keys(INSTANCE[k]).length);
		if (missing.length) throw new Error(`the instance lacks ${missing.join(", ")}: drafts cannot be signed, the team's own mail counts as outside`);
		return `${INSTANCE.title ?? names.name}: signatures ${Object.keys(INSTANCE.signatures).join(", ")}; inside ${INSTANCE.inside_domains.join(", ")}`;
	});
	// The API keys the readers use live in the Keychain, or in a key file (names.cjs, `secret`), never in the local file.
	await check(`keys in ${names.keyStore}`, "WARN", `${names.addKey("<INSTANTLY_API_KEY|KIT_LINKEDIN_KEY>")} (then delete it from ${process.env.KIT_LOCAL || "~/.gtmsync/instance.json"})`, () => {
		const loose = [names.local().INSTANTLY_API_KEY && "INSTANTLY_API_KEY", names.local().linkedin?.key && "linkedin.key"].filter(Boolean);
		if (loose.length) throw new Error(`still in the local file: ${loose.join(", ")}`);
		const wanted = [...(INSTANCE.campaigns === false ? [] : ["INSTANTLY_API_KEY"]), ...(names.local().linkedin ? ["KIT_LINKEDIN_KEY"] : []), ...(names.local().book ? ["KIT_BOOK_KEY"] : [])];
		const missing = wanted.filter(k => !names.secret(k));
		if (missing.length) throw new Error(`not in ${names.keyStore}: ${missing.join(", ")}`);
		// A key given in the environment is a test's: a real install reads what it stored.
		const test = wanted.filter(k => process.env[k]);
		if (test.length) return { level: "WARN", detail: `TEST ONLY: ${test.join(", ")} read from the environment, not ${names.keyStore}`, fix: names.addKey(test[0]) };
		return wanted.length ? `${wanted.join(", ")} read from ${names.keyStore}` : "none needed";
	});

	// The assistant's own login: brief.cjs and next.cjs ask their model through it.
	await check("assistant login", "WARN", "sign in to your assistant (omp, or Claude Code: `claude`), then run the doctor again", async () => {
		const got = await require("./conversations.cjs").claude("Answer with the word ok.", "You answer in one word.", "haiku");
		return `the model answers (${got.model})`;
	});

	// The book: reachable, authorised, and answering the shape the kit and the review read.
	let todo;
	await check(`${names.server} MCP`, "RED", names.local().book ? `check \`book\` in ${process.env.KIT_LOCAL || "~/.gtmsync/instance.json"} and your own key of the book (${names.keyStore}, account KIT_BOOK_KEY): install.sh stores both` : `check the url and the bearer of ${names.server} in the assistant's MCP config (your own token of the book)`, () => tools(names.server, [names.ask, names.log]));
	await check(`${names.ask} to-do shape`, "RED", `the book changed ${names.ask}'s answer: align hourly.md and review.cjs with it`, async () => {
		todo = await crm.ask();
		const row = todo.todo?.[0] ?? {};
		const missing = [...["today", "counts", "todo"].filter(k => !(k in todo)), ...(todo.todo?.length ? ["key", "who", "status", "onTheList", "next", "lastDone", "hasBrief"].filter(k => !(k in row)) : [])];
		if (missing.length) throw new Error(`the answer lacks ${missing.join(", ")}`);
		return `today, counts, todo (${todo.todo.length} rows)${todo.openDeals ? `, openDeals (${todo.openDeals.length})` : ""}${todo.broken ? `, broken (${todo.broken.count})` : ""}`;
	});
	await check(`${names.ask} person shape`, "RED", "as above", async () => {
		if (!todo?.todo?.length) return { level: "WARN", detail: "no row on the to-do to read" };
		const p = await crm.ask(todo.todo[0].key);
		const missing = ["key", "identity", "unknown", "standing", "play", "next", "done", "signals", "brief"].filter(k => !(k in p));
		if (missing.length) throw new Error(`the answer lacks ${missing.join(", ")}`);
		return `key, identity, standing, play, next, done (${p.done.length} lines), signals, brief`;
	});
	await check("refusals carry a code", "RED", `the book must refuse with { ok: false, error: <code> }: the kit matches codes, never words`, async () => {
		const none = await crm.askPerson("nobody-the-book-holds@doctor.invalid");
		if (none !== null) throw new Error("an address nobody holds was answered with a person");
		return "an unknown address is refused with `nobody`";
	});

	// The book's own health: its sources, its last sync.
	await check("book health", "WARN", "the book's host must serve GET /health (docs/architecture.md, Notifications and health); until then its sources and notifications are not checked", async () => {
		const srv = await crm.server(names.server);
		const url = new URL("/health", srv.url).href;
		const res = await fetch(url, { headers: srv.auth ? { authorization: srv.auth } : {}, signal: AbortSignal.timeout(20000) });
		if (!res.ok) throw new Error(`${url} answers ${res.status}`);
		const h = await res.json();
		const bad = Object.entries(h).filter(([, v]) => v && typeof v === "object" && (v.ok === false || v.error)).map(([k, v]) => `${k}: ${String(v.error ?? "not ok").slice(0, 80)}`);
		if (h.ok === false || bad.length) return { level: "WARN", detail: `answers, not healthy: ${bad.join("; ") || "ok is false"}`, fix: "read the book's host log" };
		return "answers, healthy";
	});

	// Gmail: the token, the server, and the read that Google's remote MCP withheld.
	await check("gmail token", "RED", `KIT_TOKENS="${names.tokens}" python3 "${path.join(MCP_DIR, "oauth.py")}" google-login gmail 8765 ${INSTANCE.mailbox ?? "<mailbox>"} https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose`, () => checkToken("gmail"));
	await check("gmail reads outside mail", "RED", "the mailbox read returns no mail from outside: wrong account or scope; log in again as above", async () => {
		const list = await gmail.api(`/messages?q=${encodeURIComponent("-from:me -in:sent newer_than:14d")}&maxResults=10`);
		for (const m of list.messages ?? []) {
			const full = await gmail.api(`/messages/${m.id}?format=metadata&metadataHeaders=From`);
			const from = gmail.addresses(gmail.header(full, "From"))[0];
			if (from && !gmail.INSIDE.test(from)) return `a mail from outside is readable (${from.replace(/^[^@]*/, "…")}), mailbox ${(await gmail.api("/profile")).emailAddress}`;
		}
		throw new Error("none of the 10 newest received mails has an outside sender");
	});
	// WhatsApp lives on the founder's Mac: the bridge's store, read only.
	await check("whatsapp store", "WARN", `link WhatsApp to the bridge on this Mac (mcp/whatsapp.md), then name its store folder: \`whatsapp: { "store": "<folder>" }\` in ${process.env.KIT_LOCAL || "~/.gtmsync/instance.json"}`, () => {
		const x = require("./conversations.cjs");
		let dir; try { dir = x.whatsappStore(); } catch { throw new Error("no WhatsApp bridge named: WhatsApp is not read"); }
		if (!fs.existsSync(path.join(dir, "messages.db"))) throw new Error(`no messages.db in ${dir}: WhatsApp is not read`);
		return `the bridge's copy, written ${age(Date.now() - Date.parse(x.whatsappCopyAt()))} ago`;
	});
	// The call tool is the founder's own (names.cjs, callTool in the local file); none set: calls are left out.
	const call = names.callTool();
	if (!call) say("WARN", "call tool", "none set: no call prep", `set callTool { mcp, prep, url } in ${process.env.KIT_LOCAL || "~/.gtmsync/instance.json"} (README.md, Names)`);
	for (const [name, tool, login] of [["calcom", "get_bookings", "https://mcp.cal.com/mcp 8766"], ...(call ? [[call.mcp, call.prep, `${call.url ?? "<its MCP url>"} 8767`]] : [])]) {
		const fix = `KIT_TOKENS="${names.tokens}" python3 "${path.join(MCP_DIR, "oauth.py")}" login ${name} ${login}`;
		await check(`${name} token`, "WARN", fix, () => checkToken(name));
		await check(`${name} MCP`, "WARN", fix, () => tools(name, [tool]));
	}

	// Every connector of the assistant's own MCP config that a run's session loads (names.cjs, sessionServers), started as
	// a session starts it: a script that reaches a server its own way (above) proves nothing about the session. The book
	// and the mailbox are the run's; the rest warn.
	await check("session connectors", "WARN", "set KIT_MCP_JSON to the file that lists your assistant's MCP servers", async () => {
		const file = names.mcpJson(), cfg = JSON.parse(fs.readFileSync(file, "utf8"));
		const on = Object.entries(cfg.mcpServers ?? {}).filter(([name, e]) => names.sessionServers().includes(name) && e.enabled !== false && !(cfg.disabledServers ?? []).includes(name));
		await Promise.all(on.map(([name, e]) => check(`${name} in the session`, name === names.server || name === "gmail" ? "RED" : "WARN", `the entry \`${name}\` of ${file} must start as written (its command, env, url, sign-in), or be turned off there (\`"enabled": false\`) when no session needs it`, () => connector(name, e))));
		return `${on.length} of ${file} loaded by a run, each on its own line`;
	});

	// What waits and what ran.
	await check("outbox", "RED", `the pipeline does not take these logs: read "${crm.OUTBOX()}" (\`lastError\` says why each waits); they leave by themselves once it answers`, async () => {
		const before = crm.readOutbox().length;
		if (!before) return "empty";
		if (process.env.KIT_RUN_MODE === "dry") return { level: "WARN", detail: `${before} log(s) wait; a dry run sends none` };
		const out = await crm.flushOutbox();
		const left = crm.readOutbox(), why = left.map(o => `${o.what}: ${o.lastError}`).join("; ").slice(0, 400);
		// A log the pipeline refused in words will never pass as it is: a new try changes nothing, so it stops no run.
		// It is a person's to read (REVIEW's finding `outbox_not_empty`, the founder's).
		if (left.length && left.every(o => o.refused)) return { level: "WARN", detail: `${left.length} log(s) the pipeline refuses as written (${out.sent} left now): ${why}`, fix: `read "${crm.OUTBOX()}", log each by hand with ${names.log} as its refusal says, then delete its line` };
		if (left.length) throw new Error(`${left.length} log(s) still wait after a new try (${out.sent} left now): ${why}`);
		return `${out.sent} log(s) waited and left now`;
	});
	await check("last run", "WARN", undefined, () => {
		if (!fs.existsSync(path.join(STATE, "runs.jsonl"))) return { level: "WARN", detail: "no run yet", fix: "run.sh dry" };
		const rows = fs.readFileSync(path.join(STATE, "runs.jsonl"), "utf8").split("\n").flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
		const scheduled = !fs.existsSync(path.join(STATE, "STOP")) && jobOn(LABEL, "run.sh");
		return lastRun(rows, new Date(), { tz: INSTANCE.timezone || "Europe/Paris", scheduled });
	});
	await check("kit files", "RED", "restore the kit folder from git", () => {
		const missing = ["SKILL.md", "agents.md", "hourly.md", "sweep.md", "act.md", "brief.md", "followup.md", "guard.ts", "review.cjs", "run.sh", "skills/crm-listen/SKILL.md", "skills/crm-brief/SKILL.md", "skills/crm-next-action/SKILL.md"].filter(f => !fs.existsSync(path.join(KIT, f)));
		if (missing.length) throw new Error(`missing: ${missing.join(", ")}`);
		return "all present";
	});

	const red = lines.filter(l => l.level === "RED"), warn = lines.filter(l => l.level === "WARN");
	for (const l of lines) console.log(`${l.level.padEnd(4)} ${l.link}: ${l.detail}${l.fix && l.level !== "OK" ? `\n     fix: ${l.fix}` : ""}`);
	// What the member still has to connect, in one line: the accounts only he can sign in to.
	const ACCOUNTS = [[/^assistant login/, "the assistant's own login"], [/^gmail /, "Gmail"], [/^whatsapp /, "WhatsApp"], [/^calcom /, "cal.com"], ...(call ? [[new RegExp(`^${call.mcp} `), "the call tool"]] : [])];
	const toConnect = ACCOUNTS.filter(([re]) => lines.some(l => l.level !== "OK" && re.test(l.link))).map(([, n]) => n);
	console.log(toConnect.length ? `STILL TO CONNECT: ${toConnect.join(", ")} (each fix is on its line above)` : "CONNECTED: every account answers");
	console.log(red.length ? `DOCTOR: RED, ${red.length} link(s) broken: no run writes until fixed` : `DOCTOR: ${warn.length ? `ok with ${warn.length} warning(s)` : "all green"}`);
	fs.mkdirSync(STATE, { recursive: true });
	const result = { at: new Date().toISOString(), result: red.length ? "red" : warn.length ? "warn" : "green", toConnect, red: red.map(l => l.link), warn: warn.map(l => l.link), lines };
	fs.writeFileSync(path.join(STATE, "doctor-latest.json"), JSON.stringify(result, null, 1));

	// Told once: the same red links are not told again until they change or go green.
	const told = path.join(STATE, "doctor-told");
	const mark = red.length ? crypto.createHash("sha1").update(red.map(l => l.link).join("|")).digest("hex") : "";
	const before = fs.existsSync(told) ? fs.readFileSync(told, "utf8") : "";
	if (mark && mark !== before && !process.argv.includes("--quiet")) {
		const text = `Sales chain broken (${red.map(l => l.link).join(", ")}): no run writes until fixed. Run run.sh doctor.`;
		try { execFileSync("osascript", ["-e", `display notification ${JSON.stringify(text)} with title ${JSON.stringify(`${INSTANCE.title ?? names.name} doctor`)}`], { timeout: 5000 }); } catch {}
	}
	if (mark !== before) fs.writeFileSync(told, mark);
	process.exit(red.length ? 1 : 0);
}

if (require.main === module) main().catch(e => { console.error(`doctor: ${e.message}`); process.exit(1); });
module.exports = { connector, lastRun };
