import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { testStore } from "@gtmsync/db/testing";
import { ask } from "../src/book/ask.ts";
import { log } from "../src/book/log.ts";
import type { LogArgs } from "../src/book/log.ts";
import type { Config } from "../src/config.ts";

// The words a user really says: a handle, or a company that only a line mentions.
const NOW = new Date("2026-12-03T10:00:00Z");
const cfg: Config = { actor: "dana", owners: [{ key: "dana", name: "Dana Lee", emails: [] }, { key: "sam", name: "Sam Kerr", emails: [] }], timezone: "UTC", boardUrl: "https://book.example.com", catalogue: {}, sources: [], staleAfterMinutes: 60, ranks: false, autoAdd: true };

async function book() {
  const store = await testStore();
  const write = async (args: LogArgs, actor = "dana") => (await log(store, cfg, args, actor, NOW)) as Record<string, any>;
  const read = async (person: string) => (await ask(store, cfg, { person }, "sam", NOW)) as Record<string, any>;
  return { store, write, read };
}

describe("finding somebody by a handle", () => {
  it("takes a channel's id or a LinkedIn name, with or without the @, whole only", async () => {
    const { store, write, read } = await book();
    const nora = (await write({ lead: { name: "Nora Vidal", email: "nora@fernlake.example", linkedinUrl: "https://linkedin.com/in/nora-v" } })).person as string;
    await store.linkHandle("instagram:@nora.draws", nora);
    for (const said of ["@nora.draws", "nora.draws", "@Nora.Draws", "@nora-v", "nora-v"]) assert.equal((await read(said)).key, nora, said);
    for (const said of ["@nora", "@draws", "@fernlake.example"]) assert.equal((await read(said)).error, "nobody", said);
    assert.equal((await write({ person: "@nora.draws", done: { channel: "chat", outcome: "replied" } })).person, nora);
  });

  it("asks which one when two people answer to it", async () => {
    const { store, write, read } = await book();
    for (const [email, channel] of [["a@one.example", "slack"], ["b@two.example", "discord"]] as const) await store.linkHandle(`${channel}:kit`, (await write({ lead: { name: email[0]!.toUpperCase(), email } })).person);
    assert.equal((await read("@kit")).matched, 2);
  });
});

describe("a company only a line mentions", () => {
  it("is answered as a choice, with the line and whose it is, and a personal line stays out", async () => {
    const { write, read } = await book();
    const dayo = (await write({ lead: { name: "Dayo Mensah", email: "dayo@kettle.example", company: "Kettle" }, done: { channel: "call", outcome: "talked", note: "We agreed a pilot with Norte Labs." } })).person as string;
    const answer = await read("Norte Labs");
    assert.equal(answer.mentioned, 1);
    assert.equal(answer.people[0].key, dayo);
    assert.match(answer.people[0].line, /pilot with Norte Labs.*\(Dana's line\)/);
    assert.equal((await read("Norte Lab")).error, "nobody", "whole words only");
    await write({ person: dayo, personal: { channel: "all" }, by: "human" });
    assert.equal((await read("Norte Labs")).error, "nobody");
  });
});
