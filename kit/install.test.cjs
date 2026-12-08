// install.sh in a temporary HOME, as a test (--dry: no Keychain, no launchd): what it writes, twice the same, and
// nothing left after --uninstall. And the instance one member reads: the shared part, then his own.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const KIT = __dirname;
const home = fs.mkdtempSync(path.join(os.tmpdir(), "kit-install-"));
const env = { PATH: `${path.dirname(process.execPath)}:${process.env.PATH}`, HOME: home };
const install = (...args) => execFileSync("/bin/bash", [path.join(KIT, "install.sh"), ...args], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const tree = (dir = home) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? tree(path.join(dir, e.name)) : [path.relative(home, path.join(dir, e.name))]).sort();
const names = (member, extra = {}) => JSON.parse(execFileSync(process.execPath, ["-e", 'const n = require(process.argv[1]); console.log(JSON.stringify({ member: n.member(), instance: n.instance(), founders: n.founders() }))', path.join(KIT, "names.cjs")],
	{ env: { ...env, KIT_NAME: "kit", KIT_INSTANCE: path.join(home, "acme.json"), ...(member ? { KIT_MEMBER: member } : {}), ...extra }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));

test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test("an instance with members: each reads the shared part and his own, never another's", () => {
	fs.writeFileSync(path.join(home, "acme.json"), JSON.stringify({ title: "Acme", caps: { ada: 5, bob: 3 }, map: { market: "m" },
		members: { ada: { founder: "Ada Founder", signatures: { product: { text: "Ada" } } }, bob: { founder: "Bob Second", alsoSigns: ["Bobby"], signatures: {}, campaigns: false, map: null } } }));
	const ada = names("ada"), bob = names("bob");
	assert.deepEqual([ada.member, ada.instance.founder, Object.keys(ada.instance.signatures), ada.instance.map], ["ada", "Ada Founder", ["product"], { market: "m" }]);
	assert.deepEqual([bob.member, bob.instance.founder, bob.instance.signatures, bob.instance.campaigns, bob.instance.map, bob.instance.caps.bob], ["bob", "Bob Second", {}, false, null, 3]);
	assert.equal("members" in bob.instance, false);
	assert.deepEqual(bob.founders, ["Ada", "Bob", "Bobby"]);
	assert.throws(() => names("eve"), /holds no member "eve"/);
	assert.throws(() => names(), /holds no member ""/, "nobody is anybody by default");
	fs.rmSync(path.join(home, "acme.json"));
});

test("install.sh --dry: three skill links, the local file with no secret, both jobs written; twice the same; uninstall leaves nothing", () => {
	fs.mkdirSync(path.join(home, ".claude"));
	assert.throws(() => install("example", "nobody", "--dry", "--no-doctor"), /holds no member "nobody"/);
	const first = install("example", "ada", "--dry", "--no-doctor");
	assert.match(first, /TEST ONLY/);
	const skills = ["crm-brief", "crm-listen", "crm-next-action"];
	for (const s of skills) {
		assert.equal(fs.realpathSync(path.join(home, ".claude/skills", s, "SKILL.md")), fs.realpathSync(path.join(KIT, "skills", s, "SKILL.md")));
		assert.match(fs.readFileSync(path.join(home, ".claude/skills", s, "SKILL.md"), "utf8"), new RegExp(`^---\\nname: ${s}\\ndescription: "Use `));
		assert.ok(fs.existsSync(path.join(home, ".claude/skills", s, "kit/names.cjs")), "the skill reaches the one kit");
	}
	const local = JSON.parse(fs.readFileSync(path.join(home, ".gtmsync/instance.json"), "utf8"));
	assert.deepEqual([local.workspace, local.member, local.assistant, local.installed.test], ["example", "ada", "claude", true]);
	assert.doesNotMatch(JSON.stringify(local), /bk_|Bearer [A-Za-z0-9]/);
	const files = tree();
	if (process.platform === "darwin") assert.deepEqual(files.filter(f => f.endsWith(".plist")), ["Library/LaunchAgents/ai.gtmsync.collect.plist", "Library/LaunchAgents/ai.gtmsync.hourly.plist"]);
	install("example", "ada", "--dry", "--no-doctor");
	assert.deepEqual(tree(), files, "a second install adds nothing");
	// What the member added himself stays through an uninstall; the rest goes.
	fs.writeFileSync(path.join(home, ".gtmsync/instance.json"), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(home, ".gtmsync/instance.json"), "utf8")), whatsapp: { store: "/x" } }));
	install("--uninstall", "--purge", "--dry");
	assert.deepEqual(tree(), [".gtmsync/instance.json"]);
	assert.deepEqual(JSON.parse(fs.readFileSync(path.join(home, ".gtmsync/instance.json"), "utf8")), { whatsapp: { store: "/x" } });
});
