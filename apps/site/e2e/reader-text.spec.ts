import { expect, test } from "@playwright/test";
import { FOUNDER_URL } from "../lib/site";

// EVERY PAGE AS IT IS SERVED: the words a reader meets on each page of the sitemap and in the two files an assistant
// reads (llms.txt, llms-full.txt). None speaks of cards, next actions, /today, tests or measurement, invented people,
// or another product; the three locked lines stand; the founder is linked and named in the page's Person; the
// founder's calendar loads at the end of the home. Read through the browser, so E2E_RESOLVE reaches the live site too.

const LOCKED = ["The CRM that fills itself. Just ask your AI.", "Give your assistant a memory for people.", "You don't open a CRM. You ask."];
const BANNED =
  /\/today\b|next[ -]actions?\b|\bnext steps?\b|\bcards?\b|\btest(s|ed|ing)?\b|\bmeasur\w*|\bevals?\b|invented|Example, |be[r]ea\.ch|doc[d]uo|\bfol[o]w\b/i;
// The one place a vendor's own button is named, word for word, so a reader finds it on that vendor's screen.
const VENDOR_LABELS = /Send test request|Send Test|Test the action|Test trigger|Test step/gi;

const flat = (s: string) => s.replace(/\s+/g, " ").trim();

test("no page and no file for assistants says a banned word", async ({ page }) => {
  test.setTimeout(240_000);
  const map = await page.request.get("/sitemap.xml").catch(() => null);
  let xml = map?.ok() ? await map.text() : "";
  if (!xml) {
    await page.goto("/sitemap.xml");
    xml = await page.content();
  }
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
  // The sitemap is read whole: one page per topic since 2026-12-08 (the channels and the CRMs compared are one page each).
  expect(paths).toEqual(expect.arrayContaining(["/", "/docs", "/channels", "/compare"]));
  const said: string[] = [];
  for (const path of paths) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const text = flat(await page.locator("body").innerText()).replace(VENDOR_LABELS, "");
    const hit = BANNED.exec(text);
    if (hit) said.push(`${path}: "${text.slice(Math.max(0, hit.index - 40), hit.index + 40)}"`);
  }
  for (const file of ["/llms.txt", "/llms-full.txt"]) {
    await page.goto(file);
    const text = flat(await page.locator("body").innerText());
    if (file === "/llms.txt") for (const line of LOCKED) expect(text, file).toContain(line);
    const hit = BANNED.exec(text.replace(VENDOR_LABELS, ""));
    if (hit) said.push(`${file}: "${text.slice(Math.max(0, hit.index - 40), hit.index + 40)}"`);
  }
  expect(said).toEqual([]);
});

test("the home: the locked lines, the founder linked and in the Person, one way in, the calendar at the end", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  const text = flat(await page.locator("main").innerText());
  for (const line of LOCKED) expect(text.replace(/\s/g, "")).toContain(line.replace(/\s/g, ""));

  await expect(page.locator(`footer a[href^="${FOUNDER_URL}"]`)).toHaveCount(1);
  const people = await page.locator('script[type="application/ld+json"]').evaluateAll((els) =>
    els.flatMap((e) => {
      const json = JSON.parse(e.textContent ?? "{}");
      return (json["@graph"] ?? [json]).filter((n: { "@type"?: string }) => n["@type"] === "Person");
    }),
  );
  expect(people.some((p: { sameAs?: string[] }) => p.sameAs?.some((u) => u.startsWith(FOUNDER_URL)))).toBe(true);

  // One way in: no tabs, and every button that hands over the line is the same kind of button.
  await expect(page.getByRole("tab")).toHaveCount(0);
  expect(await page.locator("[data-setup]").count()).toBeGreaterThanOrEqual(2);

  await page.locator("#call").scrollIntoViewIfNeeded();
  await expect(page.locator('#call iframe[src*="cal.com"]')).toHaveCount(1, { timeout: 20_000 });
});
