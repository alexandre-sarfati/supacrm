import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { ASSISTANTS, SETUP_LINE } from "@/lib/install";
import { isCrawler } from "@/lib/motion";
import { LLMS_FULL_TXT, LLMS_TXT } from "@/lib/llms";
import { BOOK_CALL_URL, FOUNDER_PROFILES, FOUNDER_URL, MCP_URL } from "@/lib/site";
import { PAGES } from "@/lib/pages";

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
