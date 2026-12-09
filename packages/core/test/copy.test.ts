import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { shell } from "../src/http/pages.ts";
import { agoWords, amountWords, cardAmount, count, deadlineWords, momentWords, shortAmount } from "../src/view/words.ts";

// THE WORDS A PERSON READS, held by a net: a count agrees with its noun, a day is written one way on every page, an
// amount one way, no page shows an entity where a letter should be, and the signed-out pages follow the night.
const TZ = "Europe/Paris";
const NOW = new Date("2026-12-09T14:00:00Z");

test("a count agrees with its noun", () => {
  assert.equal(count(1, "person", "people"), "1 person");
  assert.equal(count(0, "person", "people"), "0 people");
  assert.equal(count(1204, "line", "lines"), "1,204 lines");
  assert.equal(deadlineWords(new Date("2026-12-08T10:00:00Z"), NOW, TZ).short, "1 day late");
  assert.equal(deadlineWords(new Date("2026-12-06T10:00:00Z"), NOW, TZ).short, "3 days late");
  assert.equal(agoWords(new Date("2026-12-08T10:00:00Z"), NOW, TZ), "yesterday", "never \"1 days ago\"");
});

test("an instant is said the way every page writes a day: the day before the month", () => {
  assert.equal(momentWords(null, TZ, NOW), "never");
  assert.equal(momentWords("2026-12-09T13:59:45Z", TZ, NOW), "just now");
  assert.equal(momentWords("2026-12-09T13:48:00Z", TZ, NOW), "12 min ago");
  assert.equal(momentWords("2026-12-09T08:57:00Z", TZ, NOW), "today 09:57");
  assert.equal(momentWords("2026-12-08T18:01:00Z", TZ, NOW), "yesterday 19:01");
  assert.equal(momentWords("2026-12-02T08:10:00Z", TZ, NOW), "2 Dec, 09:10");
  assert.equal(momentWords("2025-12-02T08:10:00Z", TZ, NOW), "2 Dec 2025, 09:10");
  // Late in the evening in Paris is already tomorrow in UTC: the day is the team's.
  assert.equal(momentWords("2026-12-08T23:30:00Z", TZ, new Date("2026-12-09T23:30:00Z")), "yesterday 00:30");
});

test("an amount is written one way: a sign, then short on a card and in words in a panel", () => {
  assert.equal(shortAmount("EUR 520 a month"), "€520/mo");
  assert.equal(amountWords("EUR 520 a month"), "€520 a month");
  assert.equal(amountWords("38,400 USD"), "$38,400");
  assert.equal(cardAmount("EUR 1,440 a month for 12 seats"), "€1,440");
  assert.equal(amountWords("CHF 900 for the first month"), "CHF 900 for the first month");
  assert.equal(amountWords("Booked Thursday 15:00 with his two partners."), "Booked Thursday 15:00 with his two partners.");
});

const APP = new URL("../../../apps/app/src/", import.meta.url).pathname;
const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
/** A file's lines without its comments (a comment may say "the page's"). */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[^]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).split("\n").map((l, i) => [i + 1, l.replace(/(^|\s)\/\/.*$/, "")] as const);

test("no page of the app shows an entity or a typewriter apostrophe where a letter should be", () => {
  const faults = sources(APP).flatMap((path) =>
    code(path).flatMap(([line, text]) => [
      // An entity typed in the source is shown as typed inside a string, and is noise in a text.
      ...(text.match(/&(?:#x?[0-9a-f]+|amp|apos|quot|nbsp|rsquo|lsquo);/gi) ?? []),
      // "don't", "the page's": the app writes ’ (React writes ' as &#x27; in every attribute and meta tag).
      ...(text.match(/[A-Za-z]'(?:s|t|re|ll|ve|d|m)\b/g) ?? []),
    ].map((found) => `${path.slice(APP.length)}:${line}  ${found}`)),
  );
  assert.deepEqual(faults, []);
});

test("the signed-out pages follow the night like the app: no colour outside their tokens", async () => {
  const page = await shell("t", "<h1>x</h1>").text();
  const css = page.match(/<style>([^]*?)<\/style>/)![1]!;
  const [tokens, rest] = [css.slice(0, css.indexOf("*{box-sizing")), css.slice(css.indexOf("*{box-sizing"))];
  assert.match(tokens, /html\[data-theme=dark\]\{color-scheme:dark;--paper:/);
  assert.deepEqual(rest.match(/#[0-9a-f]{3,8}\b|rgb\(\d[^)]*\)/gi) ?? [], [], "a colour written in a rule stays the day's at night");
  // Every token the rules read has a day and a night value.
  const day = new Set([...tokens.match(/:root\{[^}]*\}/)![0].matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));
  const night = new Set([...tokens.match(/html\[data-theme=dark\]\{[^}]*\}/)![0].matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]));
  for (const used of new Set([...rest.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]!).filter((name) => name !== "--i"))) assert.ok(day.has(used) && night.has(used), `${used} has a day and a night value`);
  assert.match(page, /<script>try\{var t=localStorage\.getItem\("theme"\)/, "the choice kept in this browser is read before the first paint");
  assert.equal(page.includes("&#x27;"), false);
});
