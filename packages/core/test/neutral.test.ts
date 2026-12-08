import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { testStore } from "@gtmsync/db/testing";
import { ask, ASK_DESCRIPTION } from "../src/book/ask.ts";
import { z } from "zod";
import { log, LOG_DESCRIPTION, logInput } from "../src/book/log.ts";
import { howTo } from "../src/mcp/how-to.ts";
import { INSTRUCTIONS } from "../src/mcp/server.ts";
import { configOf } from "../src/config.ts";
import { config, NOW } from "./connectors/book.ts";

// A workspace with no ranking of its own (a new sign-up: no catalogue) reads plain answers: who, what was said, the
// reminder. The ranking words ride only in the answers of a workspace that defines them.
const RANKING_KEYS = ["standing", "play", "buyer", "why", "score", "reasons", "hasBrief", "customerUnverified", "needYourDecision", "churnRisk", "waiting", "stage"];
const RANKING_WORDS = /\b(cold|fit [AB]|points|earns? no point|play|standing|customer unverified|priority|score|ranked|no next action|needs_decision|no_brief)\b/i;

const keysOf = (v: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
};

async function people(ranks: boolean) {
  const cfg = config({ ranks });
  const store = await testStore();
  await log(store, cfg, { lead: { name: "Maya Okafor", email: "maya@northwind.example", company: "Northwind" }, done: { channel: "email", outcome: "replied", note: "Asked about the price", at: "2026-12-02T09:00:00Z" } }, "alexandre", NOW);
  await log(store, cfg, { lead: { name: "Omar Haddad", email: "omar@fernhill.example" }, support: { asked: "Cannot sign in", channel: "email", since: "2026-12-01T09:00:00Z", waitingOn: "us", severity: "blocked", askedBy: "customer", proof: { at: "2026-12-01T09:00:00Z", channel: "email" } } }, "alexandre", NOW);
  return { cfg, store };
}

describe("a workspace with no ranking of its own", () => {
  it("is told by its config: a catalogue ranks, a new sign-up does not", () => {
    assert.equal(configOf({ config: { actor: "a", timezone: "UTC" }, members: [] }).ranks, false);
    assert.equal(configOf({ config: { actor: "a", timezone: "UTC", catalogue: { fit: {} } }, members: [] }).ranks, true);
    assert.equal(configOf({ config: { actor: "a", timezone: "UTC" }, members: [] }).autoAdd, false);
  });

  it("answers the short list, a person and the support lane without ranking words", async () => {
    const { cfg, store } = await people(false);
    for (const args of [{}, { person: "Maya Okafor" }, { lane: "support" as const }, { lane: "repair" as const }]) {
      const got = await ask(store, cfg, args, "alexandre", NOW);
      const keys = [...keysOf(got)].filter((k) => RANKING_KEYS.includes(k));
      assert.deepEqual(keys, [], `${JSON.stringify(args)}: ${keys.join(", ")}`);
      assert.doesNotMatch(JSON.stringify(got), RANKING_WORDS, JSON.stringify(args));
    }
    const maya = (await ask(store, cfg, { person: "Maya Okafor" }, "alexandre", NOW)) as { identity: unknown; next: unknown; done: string[] };
    assert.ok(maya.identity && "next" in maya && maya.done.some((l) => l.includes("Asked about the price")));
  });

  it("logs a lead and a reminder with a plain answer", async () => {
    const { cfg, store } = await people(false);
    const got = await log(store, cfg, { person: "Maya Okafor", next: { channel: "email", due: "2026-12-05", what: "Email: send her the price list" } }, "alexandre", NOW);
    assert.ok(!("error" in (got as object)), JSON.stringify(got));
    assert.doesNotMatch(JSON.stringify(got), RANKING_WORDS);
  });

  it("a workspace that ranks keeps its words", async () => {
    const { cfg, store } = await people(true);
    const maya = (await ask(store, cfg, { person: "Maya Okafor" }, "alexandre", NOW)) as Record<string, unknown>;
    assert.ok("standing" in maya && "play" in maya && "buyer" in maya);
  });

  it("describes the tools in one neutral text for everybody", () => {
    for (const text of [ASK_DESCRIPTION, LOG_DESCRIPTION, INSTRUCTIONS, howTo(false), JSON.stringify(z.toJSONSchema(z.object(logInput)))]) assert.doesNotMatch(text, RANKING_WORDS);
    assert.match(howTo(true), /standing/);
  });
});
