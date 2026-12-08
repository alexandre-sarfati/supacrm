// THE SMOKE TEST OF WHAT IS LIVE, after every deploy: `node scripts/smoke.ts app|site|mcp …` (Node 24, no dependency).
// It reads production the way a stranger, an assistant, a tool and another product's admin do, prints one line a
// check and exits 1 when one fails. scripts/deploy.sh promotes the previous deployment back on a failure; the
// workflow `.github/workflows/smoke.yml` runs it after a deploy made by a push.
//
//   APP_URL, SITE_URL, MCP_URL   where (default: the hosted product)
//   EXPECT_COMMIT                the commit the app must say it runs (`/health`), waited for up to two minutes
//   SMOKE_KEY                    a member's personal key of a TEST workspace: `initialize` and the two tools
//   SMOKE_READ_KEY               that workspace's read key: the `/view/board` contract another admin draws
//   SMOKE_DOOR                   one of its doors' whole address (`…/in/<workspace>/any/<channel>?key=…`): a ping
//   SMOKE_REQUIRE_KEYS=1         fail when one of the three is missing (the deploy script sets it)
import { setTimeout as sleep } from "node:timers/promises";

const env = process.env;
const APP = env.APP_URL ?? "https://app.supacrm.ai";
const SITE = env.SITE_URL ?? "https://supacrm.ai";
const MCP = env.MCP_URL ?? "https://mcp.supacrm.ai";

let failures = 0;
async function check(name: string, run: () => Promise<string | void>) {
  try {
    const note = await run();
    console.log(`  ok    ${name}${note ? ` (${note})` : ""}`);
  } catch (err) {
    failures++;
    console.log(`  FAIL  ${name}: ${(err as Error).message}`);
  }
}
const must = (ok: unknown, what: string) => {
  if (!ok) throw new Error(what);
};
const get = (url: string, headers: Record<string, string> = {}) => fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(20_000) });
const missing = (o: unknown, keys: string[]) => keys.filter((k) => !o || typeof o !== "object" || !(k in o));
const keyed = (name: string, value: string | undefined, run: (v: string) => Promise<string | void>) =>
  value ? check(name, () => run(value)) : env.SMOKE_REQUIRE_KEYS === "1" ? check(name, async () => must(false, "its key is not set")) : Promise.resolve(console.log(`  skip  ${name} (no key given)`));

const rpc = (base: string, key: string | null, method: string, params: unknown = {}) =>
  fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(20_000),
  });
const INIT = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "1" } };

/** An assistant's first two calls: who answers, and the two tools. */
async function assistant(base: string, key: string) {
  const init = await rpc(base, key, "initialize", INIT);
  must(init.status === 200, `initialize answered ${init.status}`);
  const server = ((await init.json()) as { result?: { serverInfo?: { name?: string } } }).result?.serverInfo?.name;
  must(server, "initialize names no server");
  const list = await rpc(base, key, "tools/list");
  const tools = ((await list.json()) as { result?: { tools?: { name: string }[] } }).result?.tools?.map((t) => t.name) ?? [];
  must(tools.length === 2, `tools/list gave ${tools.length} tools, not the two`);
  return `${server}: ${tools.join(", ")}`;
}

const suites: Record<string, () => Promise<void>> = {
  async app() {
    await check("/health says up: database, schema, Redis, mail" + (env.EXPECT_COMMIT ? `, commit ${env.EXPECT_COMMIT.slice(0, 7)}` : ""), async () => {
      // A new deployment takes the address a few seconds after it is ready.
      for (let i = 0; ; i++) {
        const res = await get(`${APP}/health`);
        const said = (await res.json().catch(() => ({}))) as { status?: string; commit?: string | null; checks?: Record<string, boolean | null> };
        const bad = res.status !== 200 || said.status !== "up" ? `status ${res.status} ${JSON.stringify(said)}`
          : !said.checks || Object.values(said.checks).some((v) => v !== true) ? `a check is not true: ${JSON.stringify(said.checks)}`
          : env.EXPECT_COMMIT && said.commit !== env.EXPECT_COMMIT ? `runs ${said.commit}, expected ${env.EXPECT_COMMIT}` : null;
        if (!bad) return;
        must(i < 12, bad);
        await sleep(10_000);
      }
    });
    await check("/login is a page", async () => {
      const res = await get(`${APP}/login`, { accept: "text/html" });
      must(res.status === 200 && /supacrm/i.test(await res.text()), `status ${res.status}`);
    });
    for (const page of ["/pipeline", "/people", "/channels", "/settings", "/support"])
      await check(`${page} sends a stranger to sign in`, async () => {
        const res = await get(`${APP}${page}`, { accept: "text/html" });
        must([303, 307].includes(res.status) && (res.headers.get("location") ?? "").includes("/login"), `status ${res.status} to ${res.headers.get("location")}`);
      });
    await check("/mcp refuses nobody's call with its challenge", async () => {
      const res = await rpc(APP, null, "initialize", INIT);
      must(res.status === 401 && /resource_metadata=/.test(res.headers.get("www-authenticate") ?? ""), `status ${res.status}`);
    });
    await check("/view/board is closed without a key", async () => must((await get(`${APP}/view/board`)).status === 401, "not a 401"));
    await keyed("/mcp initialize and the two tools, as a member", env.SMOKE_KEY, (key) => assistant(APP, key));
    await keyed("a tool's webhook lands on the test workspace's door", env.SMOKE_DOOR, async (door) => {
      const res = await fetch(door, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ smoke: "ping" }), signal: AbortSignal.timeout(20_000) });
      const said = (await res.json().catch(() => ({}))) as { ok?: boolean; events?: { status: string }[] };
      must(res.status === 200 && said.ok === true && Array.isArray(said.events), `status ${res.status} ${JSON.stringify(said)}`);
      return said.events!.map((e) => e.status).join(", ");
    });
    // THE CONTRACT ANOTHER PRODUCT'S ADMIN READS, as packages/core/test/http.test.ts pins it.
    await keyed("/view/board keeps the shape another admin draws", env.SMOKE_READ_KEY, async (key) => {
      const res = await get(`${APP}/view/board`, { authorization: `Bearer ${key}` });
      must(res.status === 200, `status ${res.status}`);
      const b = (await res.json()) as Record<string, any>;
      const gone = [
        ...missing(b, ["at", "strip", "columns", "queue", "won", "lost", "counts", "entrances", "owners", "found"]),
        ...missing(b.counts, ["everybody", "dueToday", "overdue", "noNext", "moved", "churnRisk", "toRepair"]).map((k) => `counts.${k}`),
        ...missing(b.strip?.[0], ["column", "title", "rule", "count"]).map((k) => `strip.${k}`),
        ...missing(b.columns?.[0], ["id", "title", "count", "shown", "rest"]).map((k) => `column.${k}`),
        ...[b.won, b.lost].flatMap((end) => missing(end, ["title", "count", "shown", "rest"])).map((k) => `end.${k}`),
      ];
      const cards = ((b.columns ?? []) as { shown: Record<string, unknown>[] }[]).flatMap((c) => c.shown);
      for (const card of cards) gone.push(...missing(card, ["key", "name", "sub", "score", "amount", "proposal", "why", "last", "next", "owner", "moved", "churnRisk", "stage", "top", "later"]).map((k) => `card.${k}`));
      must(gone.length === 0, `missing ${[...new Set(gone)].join(", ")}`);
      must(cards.length > 0, "the test workspace shows no card: the card's shape was not read");
      return `${cards.length} card${cards.length === 1 ? "" : "s"}`;
    });
  },

  async site() {
    const page = (path: string) =>
      check(`${path} is a page`, async () => {
        const res = await get(`${SITE}${path}`, { accept: "text/html" });
        must(res.status === 200 && /supacrm/i.test(await res.text()), `status ${res.status}`);
      });
    for (const path of ["/", "/docs", "/channels"]) await page(path);
    await check("every address of the sitemap answers 200", async () => {
      const map = await (await get(`${SITE}/sitemap.xml`)).text();
      const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!.replace(/^https?:\/\/[^/]+/, SITE));
      must(["", "/docs", "/channels"].every((p) => urls.includes(`${SITE}${p}`)), `the sitemap misses the home, /docs or /channels (${urls.length} addresses)`);
      const bad = (await Promise.all(urls.map(async (u) => ((await get(u)).status === 200 ? null : u)))).filter((u) => u !== null);
      must(bad.length === 0, `not 200: ${bad.join(", ")}`);
      return `${urls.length} pages`;
    });
  },

  async mcp() {
    await check("the worker's /health", async () => must((await get(`${MCP}/health`)).status === 200, "not a 200"));
    for (const doc of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-authorization-server"])
      await check(`${doc} is served`, async () => {
        const res = await get(`${MCP}${doc}`);
        must(res.status === 200 && typeof (await res.json()) === "object", `status ${res.status}`);
      });
    await check("/mcp initialize without a sign-in is a 401 with the challenge", async () => {
      const res = await rpc(MCP, null, "initialize", INIT);
      must(res.status === 401 && /resource_metadata=/.test(res.headers.get("www-authenticate") ?? ""), `status ${res.status}`);
    });
    await keyed("/mcp initialize and the two tools through the worker, as a member", env.SMOKE_KEY, (key) => assistant(MCP, key));
  },
};

const asked = process.argv.slice(2);
if (!asked.length || asked.some((a) => !suites[a])) {
  console.error("usage: node scripts/smoke.ts app|site|mcp …");
  process.exit(2);
}
for (const name of asked) {
  console.log(`smoke: ${name}`);
  await suites[name]!();
}
console.log(failures ? `smoke: ${failures} FAILED` : "smoke: all ok");
process.exit(failures ? 1 : 0);
