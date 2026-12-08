/**
 * PRODUCT EVENTS, sent by the host when it installs a sink (`apps/app`'s route, only with
 * `NEXT_PUBLIC_VERCEL_ANALYTICS=1`): with none installed, `measure` does nothing, so a self-hosted copy and the tests
 * send nothing anywhere. An event names a step and at most two words about it (how someone signed in, which assistant,
 * which ready mapping), never a person, an email, a workspace or a key. The vocabulary is `docs/analytics.md`.
 */
export type MeasureProps = Record<string, string | number | boolean | null>;
export type MeasureSink = (name: string, props?: MeasureProps) => void;

// On globalThis, not in a module variable: a bundler may emit this module once per chunk that imports it, and the
// copy the route installs into must be the copy `handle` reads.
const SINK = Symbol.for("gtmsync.measure");
type Held = { [SINK]?: MeasureSink };

export function installMeasure(sink: MeasureSink | undefined) {
  (globalThis as Held)[SINK] = sink;
}

/** Best effort: an event that cannot leave never breaks the request it describes. */
export function measure(name: string, props?: MeasureProps) {
  try {
    (globalThis as Held)[SINK]?.(name, props);
  } catch {
    // nothing: measuring is never worth an error
  }
}

/**
 * The session recording (Microsoft Clarity), on only when the host sets `NEXT_PUBLIC_CLARITY_ID`: an inline script for
 * the app's pages. Its queue at once and without cookies (`consentv2` denied); its script only at the visitor's first
 * pointer, key, scroll or touch, so a page loads as it would without it. Every page that carries it is also masked
 * whole (`data-clarity-mask` on the body): a recording shows where people press, never a word of anybody's book.
 */
export function clarityScript(id = process.env.NEXT_PUBLIC_CLARITY_ID): string {
  if (!id || !/^[a-z0-9]+$/i.test(id)) return "";
  return `(function(w,d,id){if(navigator.globalPrivacyControl||navigator.doNotTrack==="1")return;w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};w.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"denied"});var on=["pointermove","pointerdown","keydown","scroll","touchstart"],go=function(){on.forEach(function(e){removeEventListener(e,go)});var s=d.createElement("script");s.async=1;s.src="https://www.clarity.ms/tag/"+id;d.head.appendChild(s)};on.forEach(function(e){addEventListener(e,go,{passive:true})})})(window,document,"${id}")`;
}

/** An assistant's name as its MCP client gives it at `initialize` (`clientInfo.name`), cut to a short label; else "unknown". */
export function mcpClientOf(body: string): string {
  let msg: unknown;
  try {
    msg = JSON.parse(body);
  } catch {
    return "unknown";
  }
  const isObject = (v: unknown): v is object => typeof v === "object" && v !== null;
  const init = (Array.isArray(msg) ? msg : [msg]).find((m) => isObject(m) && "method" in m && m.method === "initialize");
  const info = isObject(init) && "params" in init && isObject(init.params) && "clientInfo" in init.params ? init.params.clientInfo : null;
  const name = isObject(info) && "name" in info && typeof info.name === "string" ? info.name : "";
  return name.toLowerCase().replace(/[^a-z0-9 ._-]/g, "").trim().slice(0, 40) || "unknown";
}
