import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { shell } from "../src/http/pages.ts";
import { PRODUCT } from "@gtmsync/rules/product";

const repo = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const MARK = repo("apps/site/public/brand/mark.svg").trim();
const drawing = (svg: string) => [...svg.matchAll(/\b(?:d|cx|cy|r|fill|stroke)="([^"]+)"/g)].map((m) => m[1]).join(" ");

test("the app's mark is the site's", async () => {
  assert.equal(repo("apps/app/public/icon.svg").trim(), repo("apps/site/app/icon.svg").trim(), "the favicon is the site's");
  const page = await shell("t", "").text();
  assert.ok(drawing(page.match(/<svg[^]*?<\/svg>/)![0]) === drawing(MARK), "the sign-in pages draw it");
  const jsx = repo("apps/app/src/components/ui/logo.tsx").replace(/strokeWidth/g, "stroke-width").replace(/strokeLinecap/g, "stroke-linecap");
  assert.equal(drawing(jsx.match(/<svg[^]*?<\/svg>/)![0]), drawing(MARK), "the app's header draws it");
  assert.ok(page.includes("<title>t · supacrm</title>") && page.includes(`</svg>${PRODUCT.logo}</a>`) && PRODUCT.logo === "supacrm" && PRODUCT.title === "supacrm");
});

test("the privacy page names one contact, the booking page, and no email", () => {
  const html = repo("apps/app/public/privacy.html");
  assert.ok(html.includes('href="https://cal.com/alexandre-sarfati/supacrm"'));
  assert.doesNotMatch(html, /mailto:|@[a-z0-9-]+\.[a-z]/i);
  assert.doesNotMatch(html, /gtm ?sync/i);
});
