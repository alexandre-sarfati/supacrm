#!/usr/bin/env node
// THE OPERATOR'S COMMANDS, against the database `DATABASE_URL` names (a laptop's Postgres or the hosted one: the same
// code). A workspace is named by its slug. What a founder's assistant does goes through `/mcp`, never through here.
import "./dotenv.ts";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { closeDb, createKey, createWorkspace, db, giveKey, keys, migrate, openWorkspace, putAsset, revokeKeys, PUBLIC_KEYS, resealSecrets, secrets, setSecret, Store, workspace } from "@gtmsync/db";
import { ask } from "./book/detail.ts";
import { log } from "./book/log.ts";
import type { LogArgs } from "./book/log.ts";
import { configOf, loadInstance } from "./config.ts";
import { pass } from "./http/app.ts";
import { buildServer } from "./mcp/server.ts";

const USAGE = `pnpm cli migrate
  secrets-key                                    the key in use; in the image with none of its own, made and kept in a file
  workspace <slug> --from <instance folder>      make or update a workspace from its files (config, catalogue, sources, photos)
  own                                            an install's own empty workspace, opened by the key OWNER_KEY holds
                                                 (bk_ and 40 hex characters; TEAM_NAME, OWNER_NAME, OWNER_EMAIL, TZ are optional)
  key <slug> <member|read> [--label text]        a member's personal key, or the workspace's read key: shown once
  keys <slug> | revoke <slug> --label text
  secret <slug> <NAME> [--from-env VAR]          a source's token or a webhook, from the environment (VAR, else NAME), encrypted
  sync <slug>                                     one pass: every source, the team's channel
  ask <slug> [person] [--sql 'SELECT …'] [--as member]
  log <slug> '<json>' [--as member]
  serve <slug> [--as member]                      the two tools over stdio
`;
const [cmd, ...rest] = process.argv.slice(2);
const flags = new Map<string, string>();
const args: string[] = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i]!.startsWith("--")) flags.set(rest[i]!.slice(2), rest[++i] ?? "");
  else args.push(rest[i]!);
}
// A refusal is printed like an answer, and the exit code says it was one.
const print = (v: unknown) => {
  process.stdout.write(`${typeof v === "string" ? v : JSON.stringify(v, null, 1)}\n`);
  if (typeof v === "object" && v !== null && "ok" in v && v.ok === false) process.exitCode = 1;
};
const fail = (text: string): never => {
  process.stderr.write(`${text}\n`);
  process.exit(1);
};

// A FIRST RUN'S MISTAKES ARE ANSWERED IN ONE LINE that says what to do, never a stack: no address, nothing answering
// there, a user or a database Postgres does not have, a command run before `migrate`. Anything else is shown whole.
const SETUP: Record<string, string> = {
  ECONNREFUSED: "No Postgres answers at the address DATABASE_URL names",
  ENOTFOUND: "No Postgres answers at the address DATABASE_URL names",
  "28000": "Postgres does not know the user DATABASE_URL names",
  "28P01": "Postgres refused the password DATABASE_URL names",
  "3D000": "The database DATABASE_URL names does not exist yet (`pnpm db:local` makes it)",
  "42P01": "The tables are not there yet: run `pnpm cli migrate` first",
};
if (!process.env.DATABASE_URL) fail(`DATABASE_URL is not set: \`cp .env.example .env\`, then put your Postgres address in it (README, "Self-host").`);
process.on("uncaughtException", (err) => {
  const hint = SETUP[(err as { code?: string }).code ?? ""];
  if (!hint) console.error(err);
  else {
    const at = URL.parse(process.env.DATABASE_URL ?? "");
    process.stderr.write(`${hint}.\nDATABASE_URL is ${at ? `${at.protocol}//${at.username ? `${at.username}@` : ""}${at.host}${at.pathname}` : "not an address"} (set in \`.env\`; README, "Self-host").\n`);
  }
  process.exit(1);
});

const d = db();
const slug = args[0] ?? "";
const open = async () => {
  const w = (await workspace(d, slug)) ?? fail(`no workspace \`${slug}\`\n${USAGE}`);
  const cfg = configOf(w);
  const actor = flags.get("as") ?? cfg.actor;
  return { w, cfg, store: new Store(d, w.id, actor), actor, env: { ...process.env, ...(process.env.SECRETS_KEY ? await secrets(d, w.id) : {}) } };
};

switch (cmd) {
  case "migrate":
    print({ steps: await migrate(d) });
    // Each start runs this. With another SECRETS_KEY (a restore, a new host) the app would start green and answer
    // every call with an error: it stops here and says why. What a key of this repository or the image's own file had
    // sealed moves under the key in use.
    if (process.env.SECRETS_KEY) {
      const made = process.env.SECRETS_KEY_FILE;
      if (!(await resealSecrets(d, made && existsSync(made) ? [...PUBLIC_KEYS, readFileSync(made, "utf8").trim()] : PUBLIC_KEYS)))
        fail("SECRETS_KEY is not the one this database's secrets were written with: put back the one of the install that wrote them (docs/self-host.md, Back up).");
    }
    break;
  case "secrets-key": {
    if (!process.env.SECRETS_KEY || PUBLIC_KEYS.includes(process.env.SECRETS_KEY)) {
      const made = process.env.SECRETS_KEY_FILE ?? fail("SECRETS_KEY is not set, or is one printed in this repository: make your own (openssl rand -hex 32).");
      process.env.SECRETS_KEY = randomBytes(32).toString("hex");
      mkdirSync(dirname(made), { recursive: true });
      writeFileSync(made, process.env.SECRETS_KEY, { mode: 0o600, flag: "wx" });
    }
    print(process.env.SECRETS_KEY);
    break;
  }
  case "workspace": {
    const inst = loadInstance(flags.get("from") ?? fail(USAGE), slug);
    const id = await createWorkspace(d, { ...inst, config: inst.config as Record<string, unknown> });
    for (const a of inst.assets) await putAsset(d, id, a.path, a.type, a.bytes);
    print({ workspace: id, slug, members: inst.members.map((m) => m.key), assets: inst.assets.map((a) => a.path) });
    break;
  }
  case "own": {
    // What the image runs at each start when an app store or a person gave it OWNER_KEY: made once, then left alone.
    const env = process.env;
    const home = "home";
    if (!(await workspace(d, home))) await openWorkspace(d, { slug: home, name: env.TEAM_NAME || "My team", config: { actor: "owner", timezone: env.TZ || "UTC", autoAdd: true }, owner: { key: "owner", name: env.OWNER_NAME || "Owner", email: env.OWNER_EMAIL ?? "" } });
    const w = (await workspace(d, home))!;
    const owner = (w.members.find((m) => m.role === "owner") ?? w.members[0]!).key;
    if (!(await giveKey(d, w.id, owner, "OWNER_KEY", env.OWNER_KEY ?? ""))) fail('OWNER_KEY must be bk_ followed by 40 hex characters: echo "bk_$(openssl rand -hex 20)"');
    print({ workspace: w.slug, name: w.name, signIn: "open /login and type OWNER_KEY" });
    break;
  }
  case "key": {
    const { w } = await open();
    const member = args[1] === "read" ? null : (w.members.find((m) => m.key === args[1])?.key ?? fail(`no member \`${args[1]}\` (members: ${w.members.map((m) => m.key).join(", ")}; or \`read\`)`));
    print(await createKey(d, w.id, member, flags.get("label") ?? (member ? "personal" : "read")));
    break;
  }
  case "keys":
    print(await keys(d, (await open()).w.id));
    break;
  case "revoke":
    print({ revoked: await revokeKeys(d, (await open()).w.id, flags.get("label") ?? fail(USAGE)) });
    break;
  case "secret": {
    const name = args[1] ?? fail(USAGE);
    const value = process.env[flags.get("from-env") ?? name] ?? fail(`the value is read from the environment: set ${flags.get("from-env") ?? name}`);
    await setSecret(d, (await open()).w.id, name, value);
    print({ set: name });
    break;
  }
  case "sync":
    print(await pass(d, (await open()).w.id));
    break;
  case "ask": {
    const { store, cfg, actor, env } = await open();
    print(await ask(store, cfg, { person: args[1], sql: flags.get("sql"), ...(flags.get("lane") === "support" || flags.get("lane") === "repair" ? { lane: flags.get("lane") as "support" | "repair" } : {}) }, actor, new Date(), env));
    break;
  }
  case "log": {
    const { store, cfg, actor } = await open();
    print(await log(store, cfg, JSON.parse(args[1] ?? "{}") as LogArgs, actor, new Date()));
    break;
  }
  case "serve": {
    const { store, cfg, actor, env } = await open();
    const transport = new StdioServerTransport();
    await buildServer(store, cfg, actor, () => new Date(), env).connect(transport);
    break;
  }
  default:
    process.stderr.write(USAGE);
    process.exitCode = cmd ? 1 : 0;
}
if (cmd !== "serve") await closeDb(d);
