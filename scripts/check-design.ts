// Fails (exit 1) when the app names a size, a radius or a colour of its own instead of the design system's
// (apps/app/src/app/tokens.css): an arbitrary Tailwind size or radius, a radius the theme does not have, a literal
// font size or radius in a stylesheet, a hex colour. `pnpm check` runs it. Other brands' colours (marks.tsx), the
// logo's drawing and the browser's theme colour (layout.tsx) are the only hex outside the tokens.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("../apps/app/src/", import.meta.url).pathname;
const HEX_ALLOWED: Record<string, true> = { "app/tokens.css": true, "components/marks.tsx": true, "components/ui/logo.tsx": true, "app/layout.tsx": true };

const CLASS_RULES: [RegExp, string][] = [
  [/\btext-\[\d[^\]]*\]/g, "an arbitrary font size: text-xs, sm, base, lg or xl"],
  [/\b(?:leading|tracking)-\[\d[^\]]*px\]/g, "an arbitrary line height in px: the size's own"],
  [/\brounded(?:-[trblse]{1,2})?-(?:\[[^\]]*\]|xs|xl|2xl|3xl)/g, "a radius off the scale: rounded-sm, md, lg or full"],
  [/\b(?:bg|text|border|fill|stroke|ring|outline|shadow)-\[#[0-9a-f]{3,8}\]/gi, "a hex colour: a colour token"],
  [/\b(?:color|background|fill|stroke|border\w*)\s*[:=]\s*["']#[0-9a-f]{3,8}\b/gi, "a hex colour: a colour token"],
];
const CSS_RULES: [RegExp, string][] = [
  [/font-size:\s*[\d.]+(?:px|rem|em)/g, "a literal font size: var(--text-*)"],
  [/font:\s*(?:\d{3}\s+)?[\d.]+(?:px|rem)/g, "a literal font size: var(--text-*)"],
  [/border(?:-[a-z]+)*-radius:\s*(?!0[;\s}]|50%|999px)[\d.]+px/g, "a literal radius: var(--radius-sm, md or lg)"],
  [/(?<![%\w])#[0-9a-f]{3,8}\b(?![^{]*\{)/gi, "a hex colour: a colour token"],
];

// A box that scrolls sideways is positioned: an absolute child of an unpositioned scroller (a `sr-only` word in a column)
// is laid out against the page, so the page itself grows as wide as the scroller's content and a phone scrolls sideways.
const scrollerFault = (line: string, css: boolean): string | null =>
  css ? (/overflow(?:-x)?:\s*(?:auto|scroll)/.test(line) && /overflow-x:\s*(?:auto|scroll)/.test(line) && !/position:\s*(?:relative|absolute|fixed|sticky)/.test(line) ? "overflow-x" : null)
    : /\boverflow-x-(?:auto|scroll)\b/.test(line) && !/\b(?:relative|absolute|fixed|sticky)\b/.test(line) ? "overflow-x-auto" : null;

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|css)$/.test(e.name) ? [join(dir, e.name)] : []));

const faults = files(ROOT).flatMap((path) => {
  const file = relative(ROOT, path);
  const css = file.endsWith(".css");
  const rules = [...CLASS_RULES.filter(([, why]) => !css || !why.startsWith("a hex")), ...(css ? CSS_RULES : [])]
    .filter(([, why]) => !(why.startsWith("a hex") && HEX_ALLOWED[file]));
  return readFileSync(path, "utf8").split("\n").flatMap((line, i) => [
    ...rules.flatMap(([re, why]) => [...line.matchAll(re)].map((m) => `apps/app/src/${file}:${i + 1}  ${m[0]}  (${why})`)),
    ...(scrollerFault(line, css) ? [`apps/app/src/${file}:${i + 1}  ${scrollerFault(line, css)}  (a sideways scroller with no position: add position: relative, or its hidden words widen the page)`] : []),
  ]);
});

if (faults.length) {
  console.error(`The design system (apps/app/src/app/tokens.css) has a value for each of these:\n${faults.join("\n")}`);
  process.exit(1);
}
