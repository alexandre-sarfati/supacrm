// Hard limits of the unattended run (agents.md). Loaded only by run.sh through `omp --hook`,
// never by an attended session. The model cannot talk its way past it: a refused call does not run.
// The session reads mail and messages of strangers, so this is an ALLOWLIST: what is not named here is refused,
// a tool omp or a server adds tomorrow included.
//   dry  (observe): reads only. No log to the book, nothing written outside the state folder. A broken setup is
//         reported in both modes (`next.cjs --issue`, into the state folder); closing one is the founder's (next.cjs refuses a run).
//   live: also the book's log tool and a call prep (the call tool's `prep`). Nothing is sent and nothing is drafted:
//         a text for the founder is a card of today.md (next.cjs), drafted and sent from his mailbox only on his go,
//         given in a session he attends.
// Tools: `read`, `grep`, `glob` in the state folder, the kit, the instance's folder and the founder's voice file;
// `write` to the run's own few files; `bash` with the commands of `shell()` below; the MCP tools listed here.
// No eval, no code of any kind, no URL, no web search, no browser. A subagent is held by the same hook. Every refusal
// is appended to guard.log. omp goes on without a hook that fails to load: run.sh proves this file loads first.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import names from "./names.cjs";

const MODE = process.env.KIT_RUN_MODE === "live" ? "live" : "dry";
const STATE: string = names.state;
const CALL = names.callTool();

// Exact tool names, read from each server's own tools/list on 2026-12-03 (its readOnlyHint decides what a read is).
// A tool that is not listed here is refused: a server that adds a tool cannot widen what a run may do.
const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const SERVERS: Record<string, { read: Set<string>; prepare: Set<string> }> = {
	// The book: its server and its two tools are named by the product (names.cjs: KIT_SERVER, KIT_ASK, KIT_LOG).
	[names.server.replace(/-/g, "_")]: { read: words(names.ask), prepare: words(names.log) },
	gmail: { read: words("search_threads get_thread list_drafts"), prepare: words("") },
	// The founder's WhatsApp: the server only reads (it has no tool that sends, edits or deletes).
	whatsapp: { read: words("last_interaction list_chats read_chat search_contacts search_messages"), prepare: words("") },
	// The call tool, when the founder set one (names.cjs, callTool): its prep, nothing else (its calls are read from the book).
	...(CALL ? { [CALL.mcp.replace(/-/g, "_")]: { read: words(""), prepare: words(CALL.prep) } } : {}),
	calcom: { prepare: words(""), read: words(`
	get_event_type_settings get_bookings get_availability get_busy_times search_docs get_app_link
	get_booking_attendee get_booking_attendees get_booking_routing_trace get_booking get_connected_calendars
	get_conferencing_apps get_contact_history get_contact_note list_contacts list_contact_tags
	list_contact_suggestions list_discover_favorites get_discover_listings search_listings get_event get_events
	get_crm_sync_errors get_event_type get_event_type_history get_event_types get_scheduling_config get_me
	get_org_attribute get_org_attributes get_user_attribute_history get_attribute_options get_user_attributes
	get_org_memberships get_org_membership get_org_routing_forms get_org_routing_form_responses
	get_org_team_bookings get_org_teams get_my_teams get_routing_form get_routing_form_history
	get_team_routing_forms get_org_user_bookings get_default_schedule get_schedule get_schedules
	get_team_membership get_team_memberships find_api_operation describe_api_operation`) },
};

function mcp(name: string, mode: string): string | undefined {
	const server = Object.keys(SERVERS).sort((a, b) => b.length - a.length).find(k => name.startsWith(`mcp__${k}_`));
	if (!server) return `${name}: this server is not used by an unattended run`;
	// omp drops a tool's own server prefix when it mounts it: the tool calls_ask of a server calls is mcp__calls_ask.
	const short = name.slice(`mcp__${server}_`.length), s = SERVERS[server];
	const tool = [short, `${server}_${short}`].find(t => s.read.has(t) || s.prepare.has(t)) ?? short;
	if (s.read.has(tool)) return undefined;
	if (s.prepare.has(tool)) return mode === "live" ? undefined : `${name}: a write, refused in observe mode`;
	return `${name}: never in an unattended run (not a read, a log or a call prep)`;
}

// ---- files

/** Where a run may look and write. A test and a replay give their own. */
export type Places = { home: string; state: string; kit: string; readable: string[]; secret: string[] };

function places(): Places {
	const home = process.env.HOME ?? "", kit = dirname(fileURLToPath(import.meta.url));
	const readable = [STATE, kit];
	const instance = names.instanceFile();
	if (instance) {
		readable.push(dirname(instance));
		try {
			const voice = /Voice:[^\n]*?`(~?\/[^`]+\.md)`/.exec(readFileSync(instance.replace(/\.json$/, ".md"), "utf8"))?.[1];
			if (voice) readable.push(resolve(voice.replace(/^~/, home)));
		} catch {}
	}
	return { home, state: STATE, kit, readable, secret: [names.tokens, join(kit, "mcp")] };
}
let here: Places | undefined;

/** The files of the state folder a run writes itself (hourly.md, sweep.md). Everything else there is a script's. */
const WRITES = words("inbound.json ledger.jsonl report-latest.txt sweep-latest.txt ask.md");
const SCRATCH = /^(\/private)?\/tmp\/[A-Za-z0-9_-]+\.(json|txt)$/;
const within = (file: string, dir: string) => file === dir || file.startsWith(dir + sep);

/** A path a run names, resolved; a relative one from the state folder (where the run starts, and every `cd` it may do stays readable). */
const full = (p: string, at: Places, cwd = at.state) => resolve(cwd, p.replace(/^~(?=\/|$)/, at.home));

/** The token folders: their files are never read, and a search never goes through them. */
const secretFile = (file: string, at: Places) => at.secret.some(d => within(file.toLowerCase(), d.toLowerCase()) && !/\.(md|cjs|py)$/i.test(file));

/** Why a path may not be read, or undefined. `search`: everything under it is read too. */
function readable(p: string, at: Places, search = false): string | undefined {
	if (/^local:\/\//.test(p) && !p.includes("..")) return undefined;
	if (p.includes("://")) return `${p}: no address is opened in an unattended run`;
	if (p === "/dev/null") return undefined;
	if (p.split("/").includes("..")) return `${p}: no ".." in a path`;
	if (p.startsWith("~") && !/^~(\/|$)/.test(p)) return `${p}: ~ only as your own home`;
	// A wildcard in a folder's name could walk into a token folder.
	if (p.split("/").slice(0, -1).some(s => /[*?[{]/.test(s))) return `${p}: a wildcard only in the last part of a path`;
	// A relative name is under a folder the run may read, wherever it stands: what matters is that it never names the tokens.
	const absolute = /^[/~]/.test(p), file = full(p, at);
	if (/(^|\/)mcp(\/|$)/i.test(p) && !/\.(md|cjs|py)$/i.test(p)) return `${p}: the sign-in files are not read`;
	if (secretFile(file, at)) return `${p}: the sign-in files are not read`;
	// What a search would walk: `dir/m*` reaches into folders that `dir/*.md` does not.
	const root = /[*?[{][^/]*$/.test(file) && !/\.(md|jsonl|txt)$/.test(file) ? dirname(file) : file;
	if (search && at.secret.some(d => within(d.toLowerCase(), root.toLowerCase()))) return `${p}: a search would go through the sign-in files`;
	if (!absolute || at.readable.some(d => within(file, d)) || SCRATCH.test(file)) return undefined;
	return `${p}: outside the state folder, the kit and the instance's folder`;
}

/** Why a tool may not open a path. A relative name must be a file that is there: omp takes `www.…` and `host:443/…` for addresses. */
function opened(p: string, at: Places, search = false): string | undefined {
	if (p.startsWith("memory://") && !p.includes("..")) return undefined;
	if (p.includes("://")) return readable(p, at, search);
	// The selector (`file.md:1-40`, `:raw`).
	const file = p.replace(/(:(raw|conflicts|[0-9,+-]+))+$/, "");
	if (/^[/~]/.test(file)) return readable(file, at, search);
	const folder = /[*?[{]/.test(file) ? dirname(file) : file;
	if (file.includes(":") || /^www\./i.test(file) || !existsSync(full(folder, at))) return `${p}: give the file's full path`;
	return readable(file, at, search);
}

/** Why a file may not be written, or undefined. */
function writable(p: string, at: Places): string | undefined {
	if (p === "/dev/null" || /^local:\/\/[A-Za-z0-9_.-]+$/.test(p)) return undefined;
	if (!p.includes("://") && !p.split("/").includes("..")) {
		if (!p.includes("/") && WRITES.has(p)) return undefined;
		const file = full(p, at);
		if (SCRATCH.test(file) || (dirname(file) === at.state && WRITES.has(file.slice(at.state.length + 1)))) return undefined;
	}
	return `${p}: a run writes only ${[...WRITES].join(", ")} in its state folder, or /tmp/<name>.json`;
}

// ---- the shell

/** One word as the shell will hand it over. `value`: quotes gone; `$…` left as `$`. */
type Word = { value: string; expands: boolean; prefix: string; quoted: boolean; wild: boolean; vars: string[] };
type Token = { op: string } | { redirect: string; target: Word } | { word: Word };

class Refused extends Error {}
const no = (why: string): never => { throw new Refused(why); };

const PARAMETER = /^\{(?:#?([A-Za-z_][A-Za-z0-9_]*)((%%?|##?|:-)[^$`{}[\]()'"\\]*)?|(PIPESTATUS)\[\d+\])\}/;

/**
 * Where the `$(` whose text starts at `start` closes. The shell parses that text as a script, comments, quotes and
 * heredocs included; this only counts parentheses, so what could hide one from the count is refused.
 */
function closing(src: string, start: number): number {
	let depth = 1, quote = "";
	for (let i = start; i < src.length; i++) {
		const c = src[i]!;
		if (c === "\\" && quote !== "'") i++;
		else if (quote === "'") { if (c === "'") quote = ""; }
		else if (quote === '"') {
			if (c === '"') quote = "";
			else if (c === "`" || (c === "$" && /[({]/.test(src[i + 1] ?? ""))) no("no $( or ${ in quotes inside $( )");
		} else if (c === "'" || c === '"') quote = c;
		else if (c === "#" && /[ \t\n;&|()]/.test(src[i - 1]!)) no("no comment inside $( )");
		else if (c === "<" && src[i + 1] === "<") no("no heredoc inside $( )");
		else if (c === "(") depth++;
		else if (c === ")" && !--depth) return i;
	}
	return no("a $( that is not closed");
}

/**
 * The script as tokens. Everything it substitutes (`$(…)`, inside quotes and heredocs too) is pushed to `subs`,
 * to be judged like the rest. What this lexer does not know how to read is refused.
 */
function lex(src: string, at: Places, subs: string[], used: string[]): Token[] {
	// The shell glues the two sides of a backslash at the end of a line: what is read here would not be what runs.
	if (/[^ \t]\\\r?\n/.test(src)) no("no line continued in the middle of a word: put a space before the \\");
	const out: Token[] = [], heredocs: { end: string; literal: boolean; tabs: boolean }[] = [];
	let i = 0;
	/** `$…` at `i`: moves past it and says whether it stands for something unknown (HOME and KIT_STATE are known). */
	const dollar = (w: Word, quoted: boolean) => {
		const rest = src.slice(i + 1);
		const known = /^(HOME|KIT_STATE)(?![A-Za-z0-9_])|^\{(HOME|KIT_STATE)\}/.exec(rest);
		if (known) {
			const v = (known[1] ?? known[2]) === "HOME" ? at.home : at.state;
			w.value += v; if (!w.expands) w.prefix += v; i += 1 + known[0].length; return;
		}
		if (rest.startsWith("((") || rest.startsWith("[")) no("no shell arithmetic");
		if (rest.startsWith("(")) {
			const end = closing(src, i + 2);
			subs.push(src.slice(i + 2, end));
			i = end + 1;
			w.expands = true; w.value += "$"; return;
		}
		if (rest.startsWith("{")) {
			const m = PARAMETER.exec(rest) ?? no("only ${name}, ${name%…}, ${name#…} and ${name:-…}");
			w.vars.push(m[1] ?? m[4]!); w.expands = true; w.value += "$"; i += 1 + m[0].length; return;
		}
		const name = /^([A-Za-z_][A-Za-z0-9_]*|[0-9?#$!@*-])/.exec(rest)?.[0];
		if (name) { w.vars.push(name); w.expands = true; w.value += "$"; i += 1 + name.length; return; }
		if (!quoted && (rest.startsWith("'") || rest.startsWith('"'))) no("no $'…' quoting");
		w.value += "$"; if (!w.expands) w.prefix += "$"; i++;
	};
	const word = (): Word => {
		const w: Word = { value: "", expands: false, prefix: "", quoted: false, wild: false, vars: [] };
		let bare = "";
		const add = (s: string) => { w.value += s; if (!w.expands) w.prefix += s; };
		if (src[i] === "~") {
			if (!/^(\/|[ \t\n;|&)<>]|$)/.test(src.slice(i + 1, i + 2))) no("~ only as your own home");
			add(at.home); i++;
		}
		while (i < src.length && !/[ \t\n;|&()<>]/.test(src[i]!)) {
			const c = src[i]!;
			if (c === "\\") { if (src[i + 1] !== "\n") add(src[i + 1] ?? ""); w.quoted = true; i += 2; }
			else if (c === "'") {
				const end = src.indexOf("'", i + 1);
				if (end < 0) no("a quote that is not closed");
				add(src.slice(i + 1, end)); w.quoted = true; i = end + 1;
			} else if (c === '"') {
				w.quoted = true; i++;
				while (i < src.length && src[i] !== '"') {
					if (src[i] === "\\" && /["\\$`\n]/.test(src[i + 1] ?? "")) { if (src[i + 1] !== "\n") add(src[i + 1]!); i += 2; }
					else if (src[i] === "$") dollar(w, true);
					else if (src[i] === "`") no("no backticks");
					else add(src[i++]!);
				}
				if (src[i] !== '"') no("a quote that is not closed");
				i++;
			} else if (c === "$") { const before = w.expands; dollar(w, false); if (!before && w.expands) bare += "$"; else if (w.expands) bare += "$"; }
			else if (c === "`") no("no backticks");
			else { bare += c; add(c); i++; }
		}
		// Unquoted: a wildcard, a brace list, or a variable the shell would split into several words.
		w.wild = /[*?]|\[.*\]|\{[^}]*(,|\.\.)[^}]*\}/.test(bare);
		if (/\{[^}]*(\/|\.\.)[^}]*,|\{[^}]*,[^}]*(\/|\.\.)/.test(bare)) no("no path inside {…}");
		if (bare.includes("$")) w.quoted = false;
		return w;
	};
	while (i < src.length) {
		const c = src[i]!, two = src.slice(i, i + 2);
		if (c === " " || c === "\t") i++;
		else if (two === "\\\n") i += 2;
		else if (c === "#" && /(^|[ \t\n;|&()])$/.test(src.slice(Math.max(0, i - 1), i))) { while (i < src.length && src[i] !== "\n") i++; }
		else if (c === "\n") {
			i++; out.push({ op: "\n" });
			// The bodies of the heredocs opened on the line.
			for (const h of heredocs.splice(0)) {
				const lines: string[] = [];
				for (;;) {
					if (i >= src.length) no(`a heredoc with no closing ${h.end} line`);
					let end = src.indexOf("\n", i); if (end < 0) end = src.length;
					const line = src.slice(i, end); i = end + 1;
					if ((h.tabs ? line.replace(/^\t+/, "") : line) === h.end) break;
					lines.push(line);
				}
				if (!h.literal) {
					if (lines.some(l => l.endsWith("\\"))) no("no line ending in \\ in an unquoted heredoc: quote its delimiter");
					substitutions(lines.join("\n"), subs, used);
				}
			}
		} else if (two === "((") no("no shell arithmetic");
		else if (two === "<(" || two === ">(") no("no process substitution");
		else if (two === "&&" || two === "||") { out.push({ op: two }); i += 2; }
		else if (two === ";;") no("no case");
		else if (c === ";" || c === "|" || c === "(" || c === ")" || (c === "&" && src[i + 1] !== ">")) {
			const last = out.at(-1);
			if (c === ")" && last && "op" in last && last.op === "(") no("no functions");
			out.push({ op: c }); i++;
		}
		else {
			const r = /^(\d*)(<<<|<<-|<<|<>|>>|>&|>\||<&|&>>|&>|>|<)/.exec(src.slice(i));
			if (r) {
				const op = r[2]!;
				i += r[0].length;
				while (src[i] === " " || src[i] === "\t") i++;
				if (op === "<>" || op === ">|") no(`no ${op} redirection`);
				const target = word();
				if ((op === "<<" || op === "<<-") && (target.expands || !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(target.value))) no("a heredoc ends at a plain word");
				if (op === "<<" || op === "<<-") heredocs.push({ end: target.value, literal: target.quoted, tabs: op === "<<-" });
				else out.push({ redirect: op, target });
			} else out.push({ word: word() });
		}
	}
	return out;
}

/** The `$(…)` of a text the shell expands without reading it as commands (an unquoted heredoc's body). */
function substitutions(text: string, subs: string[], used: string[]) {
	if (/`|\$\(\(|\$\[/.test(text)) no("no backticks or arithmetic in a heredoc");
	for (const m of text.matchAll(/\$\{/g)) if (!PARAMETER.test(text.slice(m.index + 1))) no("only ${name} in a heredoc");
	for (let j = text.indexOf("$("); j >= 0; j = text.indexOf("$(", j + 2)) subs.push(text.slice(j + 2, closing(text, j + 2)));
	for (const m of text.matchAll(/\$\{?#?([A-Za-z_]\w*)/g)) used.push(m[1]!);
}

/** The kit's scripts a session runs, and the flags each may be given. */
const SCRIPTS: Record<string, Set<string>> = {
	"fresh.cjs": words("--dry --help"),
	"brief.cjs": words("--dry"),
	"history.cjs": words("--last --help"),
	"review.cjs": words("--since"),
	// Never --go, --left, --approve or --answer: a go, an approval and an answer are the founder's.
	"next.cjs": words("--due --dry --owner --ask --info --issue --plan --results"),
};

type Run = { mode: string; at: Places; /** The script's own variables: true when its value is a loop's plain word. */ loops: Map<string, boolean>; /** The script began with `cd <kit>` and moves nowhere else. */ inKit: boolean };

/** Whether an argument is known not to become a flag, an `@file` or several words: literal, a loop's own word, or a quoted text that starts as one. */
function settled(w: Word, run: Run): boolean {
	if (w.wild) return false;
	if (!w.expands) return true;
	if (w.value === "$" && w.vars.length === 1 && run.loops.get(w.vars[0]!) === true) return true;
	return w.quoted && /^[^-@$]/.test(w.prefix);
}

const flagsOf = (args: Word[]) => args.filter(a => a.value.startsWith("-") && a.value !== "-").map(a => a.value);

/** Programs that only print: any argument. */
const PLAIN = words("echo true false : wait sleep pwd");
/** Programs that read files. */
const READERS = words("cat head tail cut wc ls sort uniq tr grep jq sed awk");

function reader(name: string, args: Word[], at: Places) {
	const flags = flagsOf(args), operands = args.filter(a => a.value === "-" || !a.value.startsWith("-"));
	for (const a of args) {
		// Unquoted, a variable or a $( ) splits into words of its own, flags included.
		if (a.expands && !a.quoted) no(`${name}: quote what is substituted`);
		if (a.wild && /^[-{*?[]/.test(a.value) && /^-|\{/.test(a.value)) no(`${name}: start a {…} list with the folder's path`);
	}
	// The one operand that is a pattern or a program, not a file.
	let program: Word | undefined;
	if (name === "grep") {
		if (!flags.some(f => /^(-[a-zA-Z]*[ef]|--(regexp|file)\b)/.test(f))) program = operands[0];
	} else if (name === "jq") {
		if (flags.some(f => /^(-[a-zA-Z]*L|--library-path)/.test(f))) no("jq: no modules");
		// A filter in a file is not read here, and the run can write one.
		if (flags.some(f => /^(-[a-zA-Z]*f|--from-file)/.test(f))) no("jq: write the filter on the command line");
		program = operands[0];
		for (const a of args) if (/\$ENV\b|(^|[^.\w"'])env\b|\b(import|include)\s/.test(a.value)) no("jq: the environment and modules are not read");
		if (program?.expands) no("jq: write the filter out, pass values with --arg");
	} else if (name === "sed") {
		for (const f of flags) if (!/^-[nEr]+$|^-e$/.test(f)) no(`sed ${f}: only -n, -E and -e`);
		const scripts = args.flatMap((a, i) => (a.value === "-e" ? [args[i + 1]!] : []));
		program = scripts.length ? undefined : operands[0];
		const address = String.raw`(\d+|\$|\/(\\.|[^\/\\])*\/)`;
		const print = new RegExp(String.raw`^\s*(${address}(,(\+?\d+|${address}))?)?\s*[pdq=]\s*$`);
		for (const s of [...scripts, ...(program ? [program] : [])]) {
			if (!s || s.expands) no("sed: write the script out");
			const substitute = /^s([^\w\s\\])(?:\\.|(?!\1)[^\\])*\1(?:\\.|(?!\1)[^\\])*\1[gIip0-9]*$/.test(s.value);
			if (!substitute && !s.value.split(";").every(part => !part.trim() || print.test(part))) no("sed: only printing lines and s///");
		}
		for (const s of scripts) if (s) operands.splice(operands.indexOf(s), 1);
	} else if (name === "awk") {
		for (let i = 0; i < args.length; i++) {
			const v = args[i]!.value;
			if (v === "-F" || v === "-v") i++;
			else if (v.startsWith("-") && !/^-[Fv]./.test(v)) no(`awk ${v}: only -F and -v`);
			else if (!v.startsWith("-")) { program = args[i]; break; }
		}
		if (!program || program.expands || /system|getline|ENVIRON|ARGV|ARGC|SYMTAB|FUNCTAB|PROCINFO|[|>@]/.test(program.value)) no("awk: a program that only prints (no system, getline, pipe, redirection)");
	} else if (name === "sort") {
		if (!flags.every(f => /^-[bdfiMnRrsuVchz]+$|^-[kt]|^--(reverse|unique|numeric-sort|key=.*)$/.test(f))) no("sort: order flags only (no output file, no program)");
	} else if (name === "uniq" && (operands.length > 1 || operands.some(a => a.wild))) no("uniq: one file, its second is written");
	if (program?.wild) no(`${name}: quote the pattern`);
	if (name === "tr") return;
	const search = name === "grep" && flags.some(f => /^-[a-zA-Z]*[rR]|^--(dereference-)?recursive/.test(f));
	for (const a of args) {
		if (a === program) continue;
		// A flag may carry a path (`--file=/x`, `-f/x`).
		const path = a.value.startsWith("-") ? (/=(.*)$/.exec(a.value)?.[1] ?? /[~/.].*$/.exec(a.value)?.[0]) : a.value;
		if (!path) continue;
		if (a.expands) no(`${name}: name each file, no variable in a path`);
		// A recursive search from "." would walk wherever the last cd led.
		if (search && a.wild && !/\.(md|jsonl|txt)$/.test(a.value)) no(`${name} -r: no wildcard`);
		if (search && !/^[/~]/.test(path)) no(`${name} -r: give the folder's or file's full path`);
		const why = readable(path, at, search);
		if (why) no(why);
	}
	if (search && operands.length < 2) no("grep -r: give the folder's full path");
}

function command(words_: Word[], run: Run) {
	const { at, mode } = run;
	const [head, ...args] = words_;
	const name = head!.value;
	if (head!.expands || head!.wild) no("the command's name is written out, never a variable");
	// `wait -p name[…]` evaluates what is in the brackets.
	if (name === "wait" && !args.every(a => /^(\d+|\$)$/.test(a.value) && a.value !== "-")) no("wait: no flags");
	if (PLAIN.has(name)) return;
	if (name === "printf") {
		// `-v name[…]` (attached or not) writes a variable and evaluates the brackets.
		if (/^-(?!-$)./.test(args[0]?.value ?? "") || args[0]?.expands || args[0]?.wild || args[0]?.value.includes("%n")) no("printf: print only, the format first");
		return;
	}
	if (name === "date") {
		for (let i = 0; i < args.length; i++) {
			const v = args[i]!.value;
			if (v === "-d" || v === "--date") i++;
			else if (!/^(\+|-u$|-I|-R$|-v[+-]\d+[ymwdHMS]$|--(utc|iso-8601|date=))/.test(v)) no(`date ${v}: it only prints the time`);
		}
		return;
	}
	if (READERS.has(name)) return reader(name, args, at);
	if (name === "cd") {
		const to = args.length === 1 && !args[0]!.expands && !args[0]!.wild ? args[0]!.value : no("cd takes one folder, written out");
		const why = !/^[/~]/.test(to) || readable(to, at);
		if (why || SCRATCH.test(to)) no(`cd ${to}: only to the state folder, the kit or the instance's folder, by their full path`);
		return;
	}
	if (name === "export") {
		if (!args.length) no("export prints the environment");
		for (const a of args) if (a.value !== `KIT_STATE=${at.state}`) no("export: only KIT_STATE, to the state folder");
		return;
	}
	if (name === "timeout") {
		if (!/^\d+[smh]?$/.test(args[0]?.value ?? "") || args.length < 2) no("timeout <seconds> <command>");
		return command(args.slice(1), run);
	}
	if (name === "node") {
		const [script, ...rest] = args;
		if (!script || script.expands || script.wild) no("node runs one of the kit's scripts, by its path");
		const file = script!.value;
		const found = /^[/~]/.test(file) ? full(file, at) : run.inKit ? full(file, at, at.kit) : no(`node ${file}: give the script's full path, ${at.kit}/<script>`);
		const flags = dirname(found) === at.kit ? SCRIPTS[found.slice(at.kit.length + 1)] : undefined;
		if (!flags) no(`node ${file}: a run runs ${Object.keys(SCRIPTS).join(", ")} of the kit, nothing else`);
		for (const a of rest) {
			if (!settled(a, run)) no(`${file}: an argument that could become a flag (quote a text that starts with its own words, or write it out)`);
			if (!a.expands && a.value.startsWith("-") && !flags!.has(a.value)) no(`${file} ${a.value}: ${/^--(go|left|approve|answer)$/.test(a.value) ? "a go, an approval and an answer are the founder's: never given by a run" : "not a flag a run may give"}`);
		}
		return;
	}
	if (name.startsWith("mcp__") || name === "mcp-calcom") {
		let tool = name;
		if (name === "mcp-calcom") {
			const sub = args.find(a => !a.value.startsWith("-"));
			if (args[0] && args[0] !== sub && args[0].value !== "--help") no("mcp-calcom <tool> …");
			if (!sub) return;
			tool = `mcp__calcom_${sub.value.replace(/-/g, "_")}`;
		}
		const why = mcp(tool, mode);
		if (why) no(why);
		for (const a of args) {
			// `@file` hands a file's content to the server.
			const file = /^(?:-{1,2}[\w-]+=?)?@(.*)$/.exec(a.value)?.[1];
			if (file !== undefined) { const bad = a.expands ? "name the @file" : readable(file, at); if (bad) no(bad); }
			if (!settled(a, run)) no(`${tool}: write its arguments out ("{…$(date)…}" is fine, a bare variable is not)`);
		}
		return;
	}
	no(`${name}: not a command of an unattended run (read with cat, head, grep, jq; the kit's scripts with node; MCP tools as mcp__ commands)`);
}

const KEYWORDS = words("do then else elif if while until ! { } done fi");

/** Why a shell script is refused, or undefined: every command of it, substituted ones included, is one `command` takes. */
function shell(src: string, mode: string, at: Places, depth = 0, inherited?: Run): string | undefined {
	if (depth > 4) return "too many $( inside one another";
	try {
		const subs: string[] = [], used: string[] = [], tokens = lex(src, at, subs, used);
		const commands: Word[][] = [[]], redirects: { redirect: string; target: Word }[] = [];
		for (const t of tokens) {
			if ("word" in t) commands.at(-1)!.push(t.word);
			else if ("op" in t) commands.push([]);
			else redirects.push(t);
		}
		const loops = new Map(inherited?.loops);
		const run: Run = { mode, at, loops, inKit: inherited?.inKit ?? false };
		const simple: Word[][] = [];
		const assigned = new Set<string>();
		for (let cmd of commands) {
			while (cmd.length && !cmd[0]!.quoted && !cmd[0]!.expands && KEYWORDS.has(cmd[0]!.value)) cmd = cmd.slice(1);
			while (cmd.length) {
				const m = /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(cmd[0]!.prefix);
				if (!m) break;
				// A lower-case name is the script's own; PATH, NODE_OPTIONS, BASH_ENV and the kit's settings are not a run's to set.
				if (!/^([a-z][a-z0-9_]*|N|NOW)$/.test(m[1]!) || /_proxy$/.test(m[1]!)) no(`${m[1]}=: a run sets only its own lower-case variables`);
				assigned.add(m[1]!);
				cmd = cmd.slice(1);
			}
			if (!cmd.length) continue;
			if (cmd[0]!.value === "for" && !cmd[0]!.quoted) {
				const [, v, kw, ...items] = cmd;
				if (!v || !/^[a-z][a-z0-9_]*$/.test(v.value) || kw?.value !== "in") no("for <name> in <words>");
				// Safe to hand to a script unquoted only when every word of the list is one plain literal that is no flag.
				loops.set(v!.value, items.every(w => !w.expands && !w.wild && /^[^\s@*?[-][^\s*?[]*$/.test(w.value)) && loops.get(v!.value) !== false);
				continue;
			}
			simple.push(cmd);
		}
		for (const name of assigned) loops.set(name, false);
		// Never the environment's: it holds keys.
		for (const t of tokens) used.push(..."word" in t ? t.word.vars : "redirect" in t ? t.target.vars : []);
		const foreign = used.find(v => !loops.has(v) && !/^([0-9?#$!@*-]|PIPESTATUS)$/.test(v));
		if (foreign) no(`$${foreign}: a run reads only the variables it set itself`);
		const moves = simple.filter(c => c[0]!.value === "cd");
		if (moves.length) run.inKit = moves.length === 1 && simple[0]![0]!.value === "cd" && full(simple[0]![1]?.value ?? "", at) === at.kit;
		for (const cmd of simple) command(cmd, run);
		for (const { redirect, target } of redirects) {
			if (redirect === "<<<") continue;
			if (redirect === ">&" || redirect === "<&") { if (/^(\d+|-)$/.test(target.value)) continue; }
			if (target.expands || target.wild) no("a redirection to a file written out");
			const why = redirect === "<" || redirect === "<&" ? readable(target.value, at) : writable(target.value, at);
			if (why) no(why);
		}
		for (const sub of subs) {
			const why = shell(sub, mode, at, depth + 1, run);
			if (why) return why;
		}
	} catch (e) {
		if (e instanceof Refused) return e.message;
		throw e;
	}
	return undefined;
}

// ---- the tools

/** Tools that touch no file and no network, and `task`: omp loads this hook in a subagent too, whose calls are judged the same. */
const HARMLESS = words("wait yield todo ctx_search task");

/** Why this call is refused, or undefined when it runs. `mode` is the run's; a test passes its own, and its own places. */
export function decide(tool: string, input: unknown, mode: string = MODE, at: Places = (here ??= places())): string | undefined {
	if (tool.startsWith("mcp__")) return mcp(tool, mode);
	if (HARMLESS.has(tool)) return undefined;
	const args = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
	const text = (k: string) => (typeof args[k] === "string" ? (args[k] as string) : "");
	if (tool === "bash") {
		const command_ = typeof input === "string" ? input : text("command");
		if (command_.includes("KIT_GUARD_SELFTEST")) return "self-test: the guard is loaded and refuses";
		// `env` or `cwd` would change what the command means; a named service outlives the run.
		const more = typeof input === "string" ? [] : Object.keys(args).filter(k => !["command", "timeout", "pty", "i", "_i", "description"].includes(k) && args[k] !== "" && args[k] !== undefined && args[k] !== null);
		if (more.length) return `bash: no ${more.join(", ")} in an unattended run`;
		return shell(command_, mode, at);
	}
	if (tool === "read") return opened(text("path"), at);
	if (tool === "grep" || tool === "glob") return (text("path") || ".").split(";").map(p => opened(p.trim(), at, tool === "grep")).find(Boolean);
	if (tool === "ctx_index") return args.url !== undefined ? "ctx_index: no address is opened in an unattended run" : args.path === undefined ? undefined : readable(text("path"), at, true);
	if (tool === "write") return writable(text("path"), at);
	return `${tool}: not a tool of an unattended run (read, grep, glob, bash, write, and the MCP tools listed for it)`;
}

export default function (pi: { on(event: "tool_call", h: (e: { toolName?: string; input?: unknown }) => Promise<{ block: true; reason: string } | undefined>): void }): void {
	pi.on("tool_call", async event => {
		const tool = String(event?.toolName ?? "");
		let why: string | undefined;
		// A call the guard cannot judge does not run.
		try { why = decide(tool, event?.input); } catch (e) { why = `${tool}: the guard could not read this call (${(e as Error).message})`; }
		if (!why) return undefined;
		try { appendFileSync(join(STATE, "guard.log"), `${new Date().toISOString()} ${MODE} pid=${process.pid} ${tool} REFUSED ${why}\n`); } catch {}
		return { block: true, reason: `guard (${MODE}): ${why}` };
	});
}
