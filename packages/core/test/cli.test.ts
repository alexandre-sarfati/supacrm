import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

// A FIRST RUN'S MISTAKES (README, "Self-host"): whoever follows the quick start with the wrong address, or a step
// early, reads one line that says what to do and the address that was read, never a stack and never a password.
const cli = (url: string, ...args: string[]) => {
  const run = spawnSync(process.execPath, [new URL("../src/cli.ts", import.meta.url).pathname, ...args], { env: { ...process.env, DATABASE_URL: url }, cwd: "/", encoding: "utf8" });
  return { code: run.status, said: run.stderr };
};
const test = new URL(process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/book_test");

describe("the CLI on a first run", () => {
  it("says what is missing in one line, with the address it read and no password", () => {
    const closed = cli("postgres://someone:hunter2@localhost:9/book", "migrate");
    assert.equal(closed.code, 1);
    assert.equal(closed.said, 'No Postgres answers at the address DATABASE_URL names.\nDATABASE_URL is postgres://someone@localhost:9/book (set in `.env`; README, "Self-host").\n');

    const at = (path: string) => Object.assign(new URL(test), { pathname: path }).href;
    const absent = cli(at("/no_such_book_anywhere"), "migrate");
    assert.equal(absent.code, 1);
    assert.match(absent.said, /^The database DATABASE_URL names does not exist yet \(`pnpm db:local` makes it\)\.\n/);
    assert.doesNotMatch(absent.said, /\n {4}at /);
  });
});
