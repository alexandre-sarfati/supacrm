// The kit's names, in one place. Each is an environment variable first, else derived from the product's name
// (packages/rules/src/product.ts beside the kit; KIT_NAME when the kit is copied away from the repo). `node names.cjs` prints
// them as shell exports for run.sh. The instance file (what one customer fills, instances/example.json) is read here too.
const fs = require("node:fs");
const path = require("node:path");

const HOME = process.env.HOME || "";
const product = key => { try { return fs.readFileSync(path.join(__dirname, "..", "packages", "rules", "src", "product.ts"), "utf8").match(new RegExp(`^const ${key} = "([\\w-]+)"`, "m"))[1]; } catch { return ""; } };
function productName() {
	const found = process.env.KIT_NAME || product("name");
	if (!found) throw new Error("KIT_NAME is not set and packages/rules/src/product.ts is not beside the kit: export KIT_NAME=<the product's name>");
	return found;
}
const name = productName();
/** What the book's server and its two tools are named after: the public name. */
const tool = product("tool") || name;
/** The founder's local settings, never in git: KIT_LOCAL, else ~/.gtmsync/instance.json. None: {}. Beside the call tool
 *  and the keys it may name `profile` (his omp profile), `instance` (his instance file) and `tokens` (where oauth.py
 *  keeps its files): what the environment does not say is read there, so the doctor, a run by hand and the schedule agree. */
function local() {
	const file = process.env.KIT_LOCAL || path.join(HOME, ".gtmsync", "instance.json");
	if (!fs.existsSync(file)) { if (process.env.KIT_LOCAL) throw new Error(`KIT_LOCAL names no file: ${file}`); return {}; }
	return JSON.parse(fs.readFileSync(file, "utf8"));
}
const MAC = process.platform === "darwin";
/** A secret of the founder's (an API key): the environment first, else the macOS Keychain's generic password of service
 *  `<product name>` and account `<name>`; where there is no Keychain (Linux), the file `<tokens>/<name>.key` (mode 600,
 *  beside the sign-in tokens). None: "". */
const secrets = new Map();
function secret(account) {
	if (process.env[account]) return process.env[account];
	if (!secrets.has(account)) {
		let v = "";
		try { v = (MAC ? require("node:child_process").execFileSync("/usr/bin/security", ["find-generic-password", "-s", name, "-a", account, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }) : fs.readFileSync(keyFile(account), "utf8")).trim(); } catch {}
		secrets.set(account, v);
	}
	return secrets.get(account);
}
const keyFile = account => path.join(names.tokens, `${account}.key`);
/** Where this machine keeps a key, and what puts one there: for the messages that ask for one. */
const keyStore = MAC ? "the Keychain" : "its key file";
const addKey = account => (MAC ? `security add-generic-password -U -s ${name} -a ${account} -w` : `(umask 077; cat > '${keyFile(account)}') then paste the key, Enter, Ctrl-D`);
const profile = process.env.KIT_PROFILE || local().profile || "";
const state = process.env.KIT_STATE || path.join(HOME, ".local/state", name);

const instanceFile = () => process.env.KIT_INSTANCE || local().instance || "";
/** The instance file as written: KIT_INSTANCE, else the local file's `instance`. Neither set: {}. */
function company() {
	const file = instanceFile();
	if (!file) return {};
	if (!fs.existsSync(file)) throw new Error(`KIT_INSTANCE (or the local file's \`instance\`) names no file: ${file}`);
	return JSON.parse(fs.readFileSync(file, "utf8"));
}
/** Whose machine this is, as the book names its owners: KIT_MEMBER, else the local file's `member` (install.sh writes
 *  it). None: "". */
const member = () => process.env.KIT_MEMBER || local().member || "";
/** The instance one member works with: what the company shares, then what is his own under `members.<member>` (his name,
 *  mailbox, signatures; a channel set to false is not his to read). A member the file does not hold is refused, so
 *  nobody signs with another's name. No `members`: the file as it is. None: no signature, no inside domain. */
function instance() {
	const { members, ...shared } = company();
	if (!members) return shared;
	const who = member();
	if (!members[who]) throw new Error(`${instanceFile()} holds no member "${who}" (it holds ${Object.keys(members).join(", ")}): set \`member\` in the local file, or run install.sh <workspace> <member>`);
	return { ...shared, ...members[who], member: who };
}
/** The first names the instance's members sign with, for the check of a signature typed in a body. */
const founders = () => { const c = company(); return [...new Set((c.members ? Object.values(c.members) : [c]).flatMap(m => [m.founder, ...(m.alsoSigns ?? [])]).filter(Boolean).map(n => String(n).split(" ")[0]))]; };

/** The team's own phone numbers (`members.<member>.phones`, E.164): a teammate is never a counterpart, so no reader
 *  gives the chat with one of them, to the book, to the to-confirm list or to a model. */
const team = () => Object.values(company().members ?? {}).flatMap(m => m.phones ?? []).map(String);

/** A cal.com booking the instance leaves out: `calendarExclude`, a regular expression on its title and event slug. */
const calendarSkip = b => { const x = company().calendarExclude; return !!x && new RegExp(x, "i").test(`${b.title ?? ""} ${b.eventType?.slug ?? ""}`); };

/** The members the team only follows (`members.<member>.follow`): they do not work the book. Nothing is prepared, asked
 *  or drafted for them; what the collector reads of their people (the mails this member is in copy of, their campaign
 *  mailboxes' threads) is written under their name, and shown read only. Each by key, with the name his side is shown under. */
const followed = () => Object.fromEntries(Object.entries(company().members ?? {}).filter(([, m]) => m.follow).map(([k, m]) => [k, m.alsoSigns?.[0] ?? String(m.founder ?? k).split(" ")[0]]));
/** Whose a collected fact is when it is another member's: the one whose campaign mailbox it went through
 *  (`members.<member>.campaignMailboxes`, a pattern of their addresses), else the one who hosts the meeting, by first
 *  name. This machine's own member, or nobody: undefined (the line is signed by whoever holds the connection). */
function ownerOf({ mailbox, host } = {}) {
	const first = n => String(n ?? "").trim().split(/\s+/)[0].toLowerCase();
	for (const [k, m] of Object.entries(company().members ?? {})) {
		if (k === member()) continue;
		if (mailbox && m.campaignMailboxes && new RegExp(m.campaignMailboxes, "i").test(mailbox)) return k;
		if (host && [m.founder, ...(m.alsoSigns ?? [])].some(n => n && first(n) === first(host))) return k;
	}
	return undefined;
}

/** The assistant's MCP config: KIT_MCP_JSON, else the first that exists of omp's (the profile's, the default) and Claude Code's. */
function mcpJson() {
	if (process.env.KIT_MCP_JSON) return process.env.KIT_MCP_JSON;
	const found = [profile && path.join(HOME, ".omp/profiles", profile, "agent/mcp.json"), path.join(HOME, ".omp/agent/mcp.json"), path.join(HOME, ".claude.json")].filter(Boolean).find(f => fs.existsSync(f));
	if (!found) throw new Error("no MCP config found: set KIT_MCP_JSON to the file that lists your assistant's MCP servers");
	return found;
}

/** The call tool (an MCP server that prepares a call), set per founder in the local file:
 *  `callTool: { mcp: <its server key>, prep: <its prep tool>, url: <its MCP url> }`. None: null. Its calls are read
 *  from the book, which takes them itself (a `calls` source). */
function callTool() {
	const c = local().callTool;
	if (!c) return null;
	const missing = ["mcp", "prep"].filter(k => !c[k]);
	if (missing.length) throw new Error(`callTool in the local file lacks ${missing.join(", ")}`);
	return c;
}

/** The MCP servers an unattended session loads, and no other of the assistant's config (run.sh, --only-mcp): the book,
 *  the mailbox, WhatsApp, the calendar, the call tool. The guard (guard.ts) names the tools of each that a run may call. */
function sessionServers() {
	return [names.server, "gmail", "whatsapp", "calcom", ...(callTool() ? [callTool().mcp] : [])];
}

const names = {
	name, profile, state, sessionServers, instance, instanceFile, member, founders, team, calendarSkip, followed, ownerOf, mcpJson, local, secret, keyStore, addKey, callTool,
	/** The book's key in the assistant's MCP config: KIT_SERVER, else the public name. */
	server: process.env.KIT_SERVER || tool,
	ask: process.env.KIT_ASK || `${tool}_ask`,
	log: process.env.KIT_LOG || `${tool}_log`,
	/** Where oauth.py keeps its token files (mode 600): KIT_TOKENS, else the kit's mcp/ folder (gitignored). */
	tokens: process.env.KIT_TOKENS || local().tokens || path.join(__dirname, "mcp"),
	label: `ai.${name}.hourly${profile ? `-${profile}` : ""}`,
};
module.exports = names;

if (require.main === module && process.argv[2] === "bearer") {
	// The book's Authorization header, for an MCP config that runs a command for it: the key never sits in a file.
	const key = secret("KIT_BOOK_KEY");
	if (!key) { console.error(`no key of the book: ${addKey("KIT_BOOK_KEY")}`); process.exit(1); }
	console.log(`Bearer ${key}`);
} else if (require.main === module) {
	const i = instance(), c = callTool();
	const out = { KIT_NAME: name, KIT_PROFILE: profile, KIT_INSTANCE: instanceFile(), KIT_SERVER: names.server, KIT_ASK: names.ask, KIT_LOG: names.log, KIT_STATE: state, KIT_TOKENS: names.tokens, KIT_LABEL: names.label,
		KIT_TZ: process.env.KIT_TZ || i.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, KIT_TITLE: i.title || name,
		KIT_CALL_SERVER: c?.mcp ?? "", KIT_CALL_PREP: c?.prep ?? "", KIT_SESSION_MCP: sessionServers().join(",") };
	for (const [k, v] of Object.entries(out)) console.log(`export ${k}='${String(v).replace(/'/g, "'\\''")}'`);
}
