import { expect, test, type Page } from "@playwright/test";
import { SETUP_LINE } from "../lib/install";

// THE HOME AS A PERSON SEES IT. Every width: nothing wider than the screen, nothing of the hero's picture (the ring,
// its orbit and its two circles, the people around, "Your AI", the tags) on the setup panel or the hero's words. The two
// widths the owner reads on (a phone, a desktop): the one way in (press Copy → the line is copied and the window asks
// which assistant → the black panel with the line and three steps), and not one console error.

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];

type Box = { x: number; y: number; width: number; height: number; name: string };

async function load(page: Page, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
  await page.goto("/", { waitUntil: "networkidle" });
}

/** What of the hero's picture touches its words or its panel, at this moment. */
async function heroCollisions(page: Page) {
  return page.evaluate(() => {
    const vis = (e: Element) => {
      const s = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05 && r.width > 0 && r.height > 0;
    };
    const box = (e: Element, name: string) => {
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height, name };
    };
    const hero = document.querySelector('[data-section="hero"]')!;
    const clip = hero.getBoundingClientRect();
    // Only what the hero shows: a part of the picture cut away by the hero's edge is not seen.
    const cut = (b: Box) => {
      const x = Math.max(b.x, clip.left), y = Math.max(b.y, clip.top);
      const r = Math.min(b.x + b.width, clip.right), d = Math.min(b.y + b.height, clip.bottom);
      return r > x && d > y ? { ...b, x, y, width: r - x, height: d - y } : null;
    };
    const words = [
      ...[...hero.querySelectorAll("h1, .lp-panel")].filter(vis).map((e, i) => box(e, i ? "panel" : "title")),
      ...[...hero.querySelectorAll("h1 ~ p, .hero-pill, h1 + * ")].filter((e) => vis(e) && !e.contains(hero.querySelector(".lp-panel"))).map((e) => box(e, "words")),
    ];
    const parts = [
      ...[".halo-orbit-slot .tile", ".halo-side", ".halo-big", ".halo-tag", ".halo-name"].flatMap((sel) =>
        [...hero.querySelectorAll(sel)].filter(vis).map((e) => box(e, sel)),
      ),
    ]
      .map(cut)
      .filter((b): b is Box => b !== null);
    const hit = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const out: string[] = [];
    for (const p of parts) for (const w of words) if (hit(p, w)) out.push(`${p.name} on ${w.name}`);
    // The orbit's two circles (a wide screen's: a phone's picture has no orbit): a circle's line crosses a box when the
    // box's nearest point is inside and its farthest outside.
    const orbit = hero.querySelector(".halo-orbit");
    if (orbit && getComputedStyle(orbit).display !== "none" && vis(hero.querySelector(".halo-wrap")!)) {
      const o = orbit.getBoundingClientRect();
      for (const pseudo of ["::before", "::after"]) {
        const s = getComputedStyle(orbit, pseudo);
        if (s.content === "none" || s.display === "none") continue;
        const r = parseFloat(s.width) / 2;
        for (const w of words) {
          const nx = Math.max(w.x, Math.min(o.left, w.x + w.width)), ny = Math.max(w.y, Math.min(o.top, w.y + w.height));
          const near = Math.hypot(nx - o.left, ny - o.top);
          const far = Math.max(...[[w.x, w.y], [w.x + w.width, w.y], [w.x, w.y + w.height], [w.x + w.width, w.y + w.height]].map(([x, y]) => Math.hypot(x! - o.left, y! - o.top)));
          if (near < r && far > r) out.push(`orbit${pseudo} on ${w.name}`);
        }
      }
    }
    return out;
  });
}

for (const width of WIDTHS) {
  test(`${width}px: nothing wider than the screen, nothing on the setup panel or the hero's words`, async ({ page }) => {
    await load(page, width);
    const wide = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const over = [...document.querySelectorAll("body *")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          if (r.width === 0 || r.right <= vw + 1) return false;
          // Inside something that clips sideways, it is not seen.
          for (let p = e.parentElement; p; p = p.parentElement) if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(p).overflowX)) return false;
          return true;
        })
        .slice(0, 5)
        .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`);
      return { scroll: document.documentElement.scrollWidth - vw, over };
    });
    expect(wide.scroll, `page scrolls sideways by ${wide.scroll}px: ${wide.over.join(", ")}`).toBeLessThanOrEqual(0);
    // The picture moves: read it three times over its first seconds.
    for (let t = 0; t < 3; t++) {
      expect(await heroCollisions(page)).toEqual([]);
      await page.waitForTimeout(1200);
    }
  });
}

for (const width of [390, 1440]) {
  test(`${width}px: the one way in copies the line, asks the assistant, shows the black panel; no console error`, async ({ page, context }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await load(page, width);

    // ONE way in, never tabs: every button that hands over the line opens the same window.
    expect(await page.locator('[role="tablist"], [role="tab"]').count()).toBe(0);
    await page.locator("#install [data-setup]").first().click();
    const dialog = page.locator("dialog.sq");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Which assistant do you use?")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(SETUP_LINE);
    // Each assistant with its mark.
    const rows = dialog.locator(".sq-row");
    expect(await rows.count()).toBeGreaterThanOrEqual(5);
    expect(await dialog.locator(".sq-row img").count()).toBeGreaterThanOrEqual(5);
    await rows.filter({ hasText: /^Claude$/ }).click();

    const ink = dialog.locator(".sq-ink");
    await expect(ink).toBeVisible();
    // The line as shown (a phone drops the scheme from view, never from the copy).
    expect((await ink.locator("code").first().textContent())?.replace(/\s+/g, " ")).toBe(SETUP_LINE);
    await expect(ink.locator(".sq-how li")).toHaveCount(3);
    // Black: every channel of its background under 48.
    const bg = await ink.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bg.match(/\d+/g)!.slice(0, 3).every((c) => Number(c) < 48), `panel background ${bg}`).toBe(true);

    // Closed, the page is as it was; the bar's button and the close's button open the same window, already answered.
    await dialog.locator(".sq-close").click();
    await expect(dialog).toHaveCount(0);
    await page.locator("#add [data-setup]").first().click();
    await expect(page.locator("dialog.sq .sq-ink")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Scroll the whole page so every lazy part (the calendar, the wall) loads and speaks.
    for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });
}
