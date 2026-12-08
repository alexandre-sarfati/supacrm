// Tells Bing, Yandex and the other IndexNow engines (the index behind several AI answer engines) which pages of the
// site changed: every address in the live sitemap whose lastmod is within the last N days (default 2), in one call.
// Run it after a deploy that changed words: `node scripts/site-indexnow.ts [days]`. The key file is
// apps/site/public/<key>.txt, served at the site's root; the key is public by design.
import { readdirSync, readFileSync } from "node:fs";

const SITE = "https://supacrm.ai";
// The key is the one file in apps/site/public whose name is its own content (IndexNow's key file).
const PUBLIC = new URL("../apps/site/public/", import.meta.url);
const KEY = readdirSync(PUBLIC).flatMap((f) => (/^[0-9a-f]{32}\.txt$/.test(f) && readFileSync(new URL(f, PUBLIC), "utf8").trim() === f.slice(0, -4) ? [f.slice(0, -4)] : []))[0];
if (!KEY) throw new Error("no IndexNow key file in apps/site/public");
const days = Number(process.argv[2] ?? 2);

const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
const since = Date.now() - days * 86_400_000;
const urlList = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map((m) => ({ loc: m[1]!.match(/<loc>([^<]+)<\/loc>/)?.[1], lastmod: m[1]!.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] }))
  .filter((u): u is { loc: string; lastmod: string } => Boolean(u.loc && u.lastmod) && Date.parse(u.lastmod!) >= since)
  .map((u) => u.loc);
if (!urlList.length) {
  console.log(`nothing changed in the last ${days} days`);
  process.exit(0);
}
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
});
console.log(res.status, res.statusText, `${urlList.length} addresses`);
