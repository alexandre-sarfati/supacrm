import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { ASSISTANTS, CHATGPT_PLANS, SELF_HOST, SELF_HOST_MCP, SELF_HOST_TRY, SETUP_LINE } from "@/lib/install";
import { isCrawler } from "@/lib/motion";
import { LLMS_FULL_TXT, LLMS_TXT } from "@/lib/llms";
import { BOOK_CALL_URL, FOUNDER_PROFILES, FOUNDER_URL, MCP_URL } from "@/lib/site";
import { PAGES } from "@/lib/pages";
import { guideOf } from "@/lib/guides";

// THE SITE'S NETS, read from the source: the design system, words as HTML, no price, no other product's or customer's
// name, no next-action talk, and one install line per assistant.
const ROOT = join(import.meta.dirname, "..");
const SKIP = new Set(["node_modules", ".next", "__tests__", "e2e", "test-results", "playwright-report", "public", "assets", ".vercel"]);

function files(dir: string, re: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p, re) : re.test(name) ? [p] : [];
  });
}

function hits(re: RegExp, only: RegExp, keep: (f: string) => boolean = () => true) {
  return files(ROOT, only).filter(keep).flatMap((f) =>
    readFileSync(f, "utf8").split("\n").flatMap((line, i) => (re.test(line) ? [`${f.slice(ROOT.length)}:${i + 1}`] : [])),
  );
}

test("stays on the design system: no arbitrary size, radius, white, uppercase class or shadow", () => {
  expect(hits(/\btext-\[|\brounded-\[|\bbg-white\b|className=.*\buppercase\b|\bshadow-/, /\.tsx$/)).toEqual([]);
});

test("every word of a drawing is HTML, never SVG text (the share card excepted, it is an image)", () => {
  expect(hits(/<text\b|<tspan\b/, /\.tsx$/, (f) => !f.includes("share-card") && !f.includes("opengraph"))).toEqual([]);
});

// The board picture (components/home/board.tsx) is excepted: its amounts are invented deals of invented people, not a price of ours.
test("shows no price: the product is free", () => {
  expect(hits(/[$€£]\s?\d|\d\s?[$€£](?!\{)|\/\s?mo(nth)?\b|per month|free forever/i, /\.(tsx?|css)$/, (f) => !f.endsWith("components/home/board.tsx"))).toEqual([]);
});

test("names no other product of the founder's (BeReach, a channel, excepted), no private address and no customer", () => {
  expect(hits(/fol[o]w|be[r]ea\.ch|doc[d]uo|pim[m]s|gtmsync_ask|gtmsync_log/i, /\.(tsx?|css)$/)).toEqual([]);
});

test("names a vendor's tool only where the channels are listed, or on a compare page about it", () => {
  expect(hits(/instant[l]y|lem[l]ist|smart[l]ead|pipe[d]rive|ring[o]ver|air[c]all|cal[e]ndly|type[f]orm|hub[s]pot/i, /\.(tsx?|css)$/, (f) => !/lib\/(channel[\w.-]*|rivals)\.ts$/.test(f))).toEqual([]);
});

test("says nothing of the next-action flow: no /today, no cards, no holdout, no phone queue", () => {
  expect(hits(/\/today|next.action|holdout|held back|\bdrafts?\b|phone queue|\bcards? (of|on|for|per)\b|Go, Sent|Go, Edit|or Skip/i, /\.(tsx?|css)$/)).toEqual([]);
});

test("speaks of what it does for the reader, never of how it was tested", () => {
  expect(hits(/settled by hand|held.out|measured|answer key|\btest(ed|s)? (on|set)\b|\bbenchmark/i, /\.(tsx?)$/, (f) => !f.includes("vitest"))).toEqual([]);
});

test("one setup line for every assistant; one exact line each, naming the MCP server; llms.txt carries them all", () => {
  expect(SETUP_LINE).toBe("set up supacrm - https://supacrm.ai/llms.txt");
  expect(ASSISTANTS.map((a) => a.id)).toEqual(["claude", "chatgpt", "claude-code", "codex", "cursor", "vscode", "windsurf"]);
  for (const a of ASSISTANTS) {
    expect(a.line).toContain(MCP_URL);
    expect(LLMS_TXT).toContain(a.line);
  }
  for (const part of ["**Use supacrm**", "**Already set up?**", "**Set up: first identify where you run.**", "### Hosted assistant", "### Local coding agent", "### Any other client", "## What to ask", "## Pages"]) {
    expect(LLMS_TXT).toContain(part);
  }
  expect(LLMS_FULL_TXT.startsWith(LLMS_TXT.trimEnd())).toBe(true);
});

test("the scroll motion never starts for a crawler", () => {
  expect(isCrawler("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
  expect(isCrawler("Mozilla/5.0 Chrome-Lighthouse")).toBe(true);
  expect(isCrawler("Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131 Safari/537.36")).toBe(false);
});

// THE OWNER'S NETS (7 Dec 2026): the three lines he locked word for word, the one way in, the founder's calendar and
// site, and the words a reader must never meet. The built pages are read by e2e/home.spec.ts too.
const read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const LOCKED = ["The CRM that fills itself. Just ask your AI.", "Give your assistant a memory for people.", "You don't open a CRM. You ask."];

test("the three locked lines stand word for word on the home and in llms.txt", () => {
  const home = read("app/page.tsx");
  // Each line is drawn as its plain half and its red italic half: the two halves, in order, under one name.
  for (const [name, line] of [["HERO", LOCKED[0]], ["MEMORY", LOCKED[1]], ["ASK", LOCKED[2]]] as const) {
    const block = home.slice(home.indexOf(`const ${name} = {`));
    const title = /title: "([^"]+)"/.exec(block)?.[1];
    const accent = /accent: "([^"]+)"/.exec(block)?.[1];
    expect(`${title} ${accent}`, name).toBe(line);
  }
  for (const line of LOCKED) expect(LLMS_TXT).toContain(line);
});

test("no reader-facing word of cards, next actions, /today, tests, measurement or invented people; no other product's name (BeReach, a channel, excepted)", () => {
  // Comments excepted: they speak to the next developer, not the reader.
  const said = (f: string) => !/^\s*(\/\/|\*|\/\*)/.test(f);
  const words = /\/today\b|next[ -]action|\bnext step\b|invented people|Example, invented|\bmeasur(ed|ement)|\bevals?\b|be[r]ea\.ch|doc[d]uo|\bfol[o]w\b/i;
  const found = files(ROOT, /\.(tsx?|txt)$/).flatMap((f) =>
    readFileSync(f, "utf8").split("\n").flatMap((line, i) => (said(line) && words.test(line) ? [`${f.slice(ROOT.length)}:${i + 1}`] : [])),
  );
  expect(found).toEqual([]);
  expect(LLMS_FULL_TXT).not.toMatch(words);
});

test("the founder: built by him, linked to his site, his profiles in the Person sameAs, his calendar embedded last", () => {
  expect(new URL(FOUNDER_URL).hostname).toBe(["ale", "sar", "fati", ".com"].join(""));
  expect(FOUNDER_PROFILES).toContain(FOUNDER_URL);
  expect(BOOK_CALL_URL).toBe("https://cal.com/alexandre-sarfati/supacrm");
  expect(read("components/landing/site-footer.tsx")).toMatch(/Built by\{" "\}\s*<a href=\{FOUNDER_URL\}/);
  const data = read("components/landing/structured-data.tsx");
  expect(data).toMatch(/"@type": "Person"[\s\S]{0,400}sameAs: FOUNDER_PROFILES/);
  const home = read("app/page.tsx");
  expect(home.match(/<CalFrame \/>/g)).toHaveLength(1);
  expect(home.lastIndexOf("<CalFrame />")).toBeGreaterThan(home.lastIndexOf("<SetupPanel"));
  expect(read("components/home/cal.tsx")).toContain("@calcom/embed-react");
});

test("one way in: every button that hands over the line opens the same window, and nothing is a tab", () => {
  const doors = files(ROOT, /\.tsx$/).flatMap((f) => (readFileSync(f, "utf8").match(/data-setup=/g) ?? []).map(() => f.slice(ROOT.length)));
  expect(doors.sort()).toEqual(["/components/home/setup.tsx", "/components/landing/site-bar.tsx"]);
  expect(hits(/role="tab(list)?"|<Tabs\b/, /\.tsx$/)).toEqual([]);
});

test("every page fits a results page: a title of 60 characters at most, a description of 140 to 160", async () => {
  const { PAGES } = await import("@/lib/pages");
  const off = PAGES.flatMap((p) => [
    ...(p.title.length > 60 ? [`${p.path} title ${p.title.length}`] : []),
    ...(p.description.length < 140 || p.description.length > 160 ? [`${p.path} description ${p.description.length}`] : []),
  ]);
  expect(off).toEqual([]);
});

// A meta tag's words are an attribute: Next writes ' as &#x27; and " as &quot;, and a launch board or a chat that reads
// the tag without decoding shows those codes to people. Typographic marks (’ “ ”) pass through as they are.
test("a page's meta words carry no character an attribute escapes: ' \" & < >", () => {
  const off = PAGES.flatMap((p) =>
    Object.entries({ title: p.title, description: p.description, alt: p.card.alt }).flatMap(([k, v]) => (/['"&<>]/.test(v) ? [`${p.path} ${k}`] : [])),
  );
  expect(off).toEqual([]);
});

// THE LAUNCH'S NETS (9 Dec 2026): what a careful first reader looks for before any scroll, and the owner's rule on the
// old addresses.
test("the hero says, beside the setup line: the licence, the repo, self-hosting, and that it never sends", () => {
  const home = read("app/page.tsx");
  const hero = home.slice(home.indexOf("function Hero()"), home.indexOf("export default function Home()"));
  expect(hero).toMatch(/Open source, \{LICENSE\}\. \{HERO\.code\} \{HERO\.safe\}/);
  expect(hero).toContain("href={REPO_URL}");
  expect(/code: "([^"]+)"/.exec(home)?.[1]).toMatch(/Self-host/);
  expect(/safe: "([^"]+)"/.exec(home)?.[1]).toMatch(/never sends/);
});

test("an old /compare/<crm> or /channels/<tool> address answers 301 to its part of the one page; the share card is left alone", async () => {
  const { default: config } = await import("../next.config");
  const all = await config.redirects!();
  expect(all.map((r) => [r.source.split("/")[1], r.destination, "statusCode" in r ? r.statusCode : 308])).toEqual([
    ["compare", "/compare#:crm", 301],
    ["channels", "/channels#:tool", 301],
  ]);
  for (const r of all) expect(r.source).toContain("(?!opengraph-image)");
});

// THE SELF-HOST PATH IS FOLLOWED TO THE LETTER by somebody who has never seen the repo: one wrong script name, port or
// file and they leave. So what the README and the contributing guide name is checked against what the repo holds.
test("the self-host lines name commands, files and ports that exist, and the docs say the README's own lines", () => {
  const repo = join(ROOT, "../..");
  const at = (f: string) => readFileSync(join(repo, f), "utf8");
  const readme = at("README.md");
  const selfHost = at("docs/self-host.md");
  const said = `${readme}\n${selfHost}\n${at("docs/connect.md")}\n${at("CONTRIBUTING.md")}\n${SELF_HOST}`;
  const named = (re: RegExp) => [...new Set([...said.matchAll(re)].map((m) => m[1]!))].sort();

  // `pnpm <script>` is a script of the root, `pnpm cli <command>` a command the CLI answers.
  const scripts = Object.keys((JSON.parse(at("package.json")) as { scripts: Record<string, string> }).scripts);
  const PNPM_OWN = ["install", "approve-builds"];
  expect(named(/(?:^|`|&& |exec \w+ )pnpm (?:-s )?([a-z][\w:-]*)/gm).filter((s) => !scripts.includes(s) && !PNPM_OWN.includes(s))).toEqual([]);
  const cli = at("packages/core/src/cli.ts");
  expect(named(/(?:^|`|&& |exec \w+ )pnpm (?:-s )?cli ([a-z]+)/gm).filter((c) => !cli.includes(`case "${c}"`))).toEqual([]);

  // The files a line reads are there, and the compose file has the services the lines start.
  for (const f of [".env.example", "docker-compose.yml", "Dockerfile", "instances/demo/story.json", "instances/example/config.json", "scripts/local-db.sh"]) expect(statSync(join(repo, f)).isFile(), f).toBe(true);
  const compose = at("docker-compose.yml");
  expect(named(/docker compose up -d --wait ([a-z]+)/g).filter((s) => !new RegExp(`^  ${s}:$`, "m").test(compose))).toEqual([]);
  expect(named(/docker compose exec ([a-z]+)/g).filter((s) => !new RegExp(`^  ${s}:$`, "m").test(compose))).toEqual([]);

  // One port for the app and one for Postgres, the same in every file that names them.
  const appPort = /next dev --port (\d+)/.exec(at("apps/app/package.json"))![1]!;
  expect(new URL(SELF_HOST_MCP).port).toBe(appPort);
  expect(named(/localhost:(3\d{3})\b/g)).toEqual([appPort]);
  expect(compose).toContain(`\${PORT:-${appPort}}:${appPort}`);
  expect(at("Dockerfile")).toContain(`EXPOSE ${appPort}`);
  // The try from Docker alone takes any free port for Postgres: one that is already running must not stop it.
  expect(compose).toContain("${PG_PORT:-0}:5432");
  const pgPort = /^PG_PORT=(\d+) docker compose up/m.exec(SELF_HOST)![1]!;
  const env = at(".env.example");
  expect(env).toMatch(new RegExp(`^DATABASE_URL=postgres://postgres@localhost:${pgPort}/book$`, "m"));
  expect(env).toMatch(/^SECRETS_KEY=\S+$/m);

  // The people the demo is said to hold are the people its story holds.
  const people = (JSON.parse(at("instances/demo/story.json")) as { people: unknown[] }).people.length;
  expect(named(/\b(\d+) (?:invented )?people\b/g).filter((n) => Number(n) !== people && Number(n) !== 500)).toEqual([]);
  expect(readFileSync(join(ROOT, "app/docs/page.tsx"), "utf8")).toContain(`${people} sample people`);

  // The docs page shows the block of docs/self-host.md, line for line, without its comments.
  const block = /## Self-host in a minute[\s\S]*?```bash\n([\s\S]*?)```/.exec(selfHost)![1]!;
  expect(block.trim().split("\n").map((l) => l.replace(/\s+#.*$/, "")).join("\n")).toBe(SELF_HOST);

  // The first thing a visitor pastes is the block llms.txt gives.
  const first = /```bash\n([\s\S]*?)```/.exec(readme)![1]!;
  expect(first.trim().split("\n").map((l) => l.replace(/\s+#.*$/, "")).join("\n")).toBe(SELF_HOST_TRY);
});

// A page in two languages names its other one, and is named back: hreflang holds only both ways.
test("who can add it in ChatGPT is said in one wording, wherever somebody is told to add it", () => {
  const repo = (path: string) => readFileSync(join(ROOT, "../..", path), "utf8");
  for (const path of ["README.md", "docs/connect.md", "apps/app/src/components/connect.tsx"]) expect(repo(path), path).toContain(CHATGPT_PLANS);
  expect(LLMS_TXT).toContain(CHATGPT_PLANS);
  for (const slug of ["chatgpt-contacts-memory", "claude-shared-memory"]) expect(guideOf(slug).sections.flatMap((s) => s.p), slug).toContain(CHATGPT_PLANS);
});

test("every page with a twin in the other language is its twin’s twin", () => {
  const paired = PAGES.filter((p) => p.twin);
  expect(paired.filter((p) => p.lang === "fr").map((p) => p.path)).toEqual(["/fr", "/fr/chatgpt-claude-memoire-clients"]);
  for (const p of paired) {
    const other = PAGES.find((q) => q.path === p.twin)!;
    expect([other.twin, Boolean(other.lang)], p.path).toEqual([p.path, !p.lang]);
  }
});
