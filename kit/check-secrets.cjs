#!/usr/bin/env node
// Fails (exit 1) when the kit holds a secret-looking file that git tracks or would take: a token or OAuth client
// json, a log, a key file, or any text file that carries a live credential. `node kit/check-secrets.cjs`; the doctor
// and `npm test` run it too. Ignored files (kit/.gitignore) are where tokens may live, and are not read.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

// The token files oauth.py writes are named after their server: gmail, calcom and the founder's call tool (names.cjs, callTool).
const callServer = (() => { try { return require("./names.cjs").callTool()?.mcp; } catch { return undefined; } })();
const SERVERS = ["gmail", "calcom", callServer].filter(Boolean).map(s => s.replace(/[^\w-]/g, "")).join("|");
const NAME = new RegExp(`(^|/)(${SERVERS}|.*\\.client|.*token.*|.*secret.*|.*credential.*)\\.json$|\\.(log|pem|key|p12|token|secret)$|(^|/)\\.env`, "i");
const CONTENT = /"(access_token|refresh_token|client_secret|private_key)"\s*:\s*"[^"<.]{8,}|\bya29\.[\w-]{20,}|\b1\/\/0[\w-]{20,}|\bGOCSPX-[\w-]{10,}|\bBearer\s+(?!<)[A-Za-z0-9_\-.]{24,}|\b(brc|sk|pk|ghp|xox[abp])_[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;

/** The kit's files git tracks or would add (untracked and not ignored), relative to the kit. */
function files(dir) {
	const git = args => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).split("\0").filter(Boolean);
	return [...new Set([...git(["ls-files", "-z"]), ...git(["ls-files", "-z", "--others", "--exclude-standard"])])].filter(f => fs.lstatSync(path.join(dir, f), { throwIfNoEntry: false })?.isFile());
}

/** Each secret-looking file, with why. */
function secrets(dir = __dirname) {
	return files(dir).flatMap(f => {
		if (NAME.test(f)) return [`${f} (a token, client, key or log file by its name)`];
		const full = path.join(dir, f);
		if (fs.statSync(full).size > 2_000_000) return [];
		return CONTENT.test(fs.readFileSync(full, "utf8")) ? [`${f} (holds a credential)`] : [];
	});
}

module.exports = { secrets };
if (require.main === module) {
	const found = secrets();
	if (found.length) { console.error(`SECRET IN THE KIT: ${found.join("; ")}. Move it out (KIT_TOKENS), never commit it.`); process.exit(1); }
	console.log("no secret-looking file in the kit");
}
