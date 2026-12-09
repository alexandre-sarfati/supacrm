// After `next build`: every prerendered page asks for its scripts once its first paint is on screen, not before.
// The page is whole server HTML; the scripts only wake its few moving parts (the copy button, the setup window, the
// story), so a phone draws the words first and fetches the runtime right after, instead of sharing its first second
// between them. Each page's script tags are moved, unchanged and in order, into one small loader at the end of the
// body; the legacy `noModule` file stays where it is. The build fails when a page has none to move, so a change in
// how Next writes its pages is seen at once rather than shipped as a page that never wakes.
// The page's own payload (what React reads to wake it, a second copy of the page Next writes inline) leaves the
// document too: it becomes one static file named by its content, fetched first, the scripts once it has run.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

// Where Next writes a prerendered page: `server` (`app`, its `route-cache` that `next start` serves, and the 404 and 500
// pages, which are the app's own) and `output` (the deployment Vercel's adapter writes during the build).
const NEXT = path.join(import.meta.dirname, "../.next");
const ROOTS = ["server", "output"].map((d) => path.join(NEXT, d));
const SCRIPT = /<script src="(\/_next\/static\/[^"]+\.js)"([^>]*)><\/script>/g;
// The image preloads go too: the hero's portrait is asked for where the page draws it, a line further down.
const PRELOAD = /<link rel="preload"(?=[^>]* as="(?:script|image)")[^>]*\/?>/g;
// The channel marks' sheet (public/channels.svg) waits for the first paint too: its marks are drawn the moment it lands.
const SPRITE = /<use href="\/channels\.svg#/g;
// What Next writes inline for React to wake the page from; nothing in it closes a script (Next escapes every `<`).
const PAYLOAD = /<script>((?:\(self\.__next_f=self\.__next_f\|\|\[\]\)|self\.__next_f)\.push\(.*?\))<\/script>/gs;
// Where a static file is served from: `next start` reads the first, Vercel's deployment the second. Not Next's own
// `immutable` folder, whose files a deployment checks against Next's list.
const CHUNKS = "static/chunks";
const STATIC = [path.join(NEXT, CHUNKS), path.join(NEXT, "output/static/_next", CHUNKS)];

/** The loader: on the first paint the channel marks, then (or two frames when the browser does not report paints) the page's payload, then the scripts, in order. */
const loader = (payload, scripts) =>
  `<script>(function(){var p=${JSON.stringify(payload)},s=${JSON.stringify(scripts)},d=0;function add(x,f){var e=document.createElement("script");e.src=x[0];if(x[1])e.id=x[1];e.async=true;if(f)e.onload=f;document.head.appendChild(e)}function go(){if(d)return;d=1;document.querySelectorAll("use[data-href]").forEach(function(u){u.setAttribute("href",u.getAttribute("data-href"));u.removeAttribute("data-href")});add([p],function(){s.forEach(function(x){add(x)})})}var P=window.PerformanceObserver;if(P&&P.supportedEntryTypes&&P.supportedEntryTypes.indexOf("paint")>-1){new P(function(){setTimeout(go,0)}).observe({type:"paint",buffered:true});setTimeout(go,3000)}else requestAnimationFrame(function(){requestAnimationFrame(go)})})()</script>`;

async function lateScripts(html) {
  const scripts = [];
  const payload = [];
  const out = html
    .replace(SCRIPT, (tag, src, rest) => {
      if (/noModule/i.test(rest)) return tag;
      scripts.push([src, rest.match(/\bid="([^"]+)"/)?.[1] ?? ""]);
      return "";
    })
    .replace(PAYLOAD, (_, js) => {
      payload.push(js);
      return "";
    })
    .replace(PRELOAD, "")
    .replace(SPRITE, '<use data-href="/channels.svg#');
  if (!scripts.length || !payload.length || !out.includes("</body>")) return null;
  const js = `${payload.join(";")};`;
  const name = `page-${createHash("sha256").update(js).digest("hex").slice(0, 16)}.js`;
  for (const dir of STATIC) {
    // Vercel's folder exists only on Vercel; `next start`'s always does.
    if (!(await stat(path.dirname(path.dirname(dir))).catch(() => null))) continue;
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), js);
  }
  return out.replace("</body>", `${loader(`/_next/${CHUNKS}/${name}`, scripts)}</body>`);
}

async function* pages(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* pages(p);
    else if (e.name.endsWith(".html")) yield p;
  }
}

{
  let n = 0;
  let seen = 0;
  for (const root of ROOTS) for await (const file of pages(root)) {
    seen++;
    const html = await readFile(file, "utf8");
    if (html.includes('<script>(function(){var p="/_next/')) continue;
    const out = await lateScripts(html);
    if (!out) throw new Error(`late-scripts: no script or payload to move in ${path.relative(NEXT, file)}`);
    await writeFile(file, out);
    n++;
  }
  if (!seen) throw new Error("late-scripts: no prerendered page found under .next");
  console.log(`late-scripts: ${n} of ${seen} pages wake after their first paint`);
}
