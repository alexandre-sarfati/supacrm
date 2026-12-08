import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { SourceConfig } from "./types.ts";
import { fence } from "@gtmsync/rules/fence";
import { assertFeed } from "@gtmsync/rules/feed";
import type { Feed, FeedPerson } from "@gtmsync/rules/feed";
import type { Connector, SignalInput } from "./types.ts";

/** The product's door: anything that answers the feed's shape (docs/architecture.md, "The feed"), from a file or an https URL. */
async function readFeed(name: string, location: string, token: string | null): Promise<Feed> {
  if (!location.startsWith("http")) return assertFeed(JSON.parse(await readFile(location, "utf8")), name);
  const res = await fetch(location, { headers: token ? { authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return assertFeed(await res.json(), name);
}

export const feed = (s: SourceConfig): Connector => {
  const name = s.name ?? "feed";
  return { name, pull: async ({ env }) => ({ accounts: await readFeed(name, s.location ?? "", s.tokenEnv ? (env[s.tokenEnv] ?? null) : null), cursor: null }) };
};

/**
 * WHAT AN ACCOUNT PAID, as the feed says it: the plan's last invoice paid and each top-up paid, since `since`. Each is
 * a `payment` signal with its money (what "who paid" reads), written once by its moment: the feed only ever says the
 * last invoice, so the book keeps each one as it passes. Money given back is not a payment.
 */
export function paymentsOf(p: FeedPerson, since: Date): SignalInput[] {
  const plan = p.money.plan;
  const paid = [
    ...(plan?.lastPaid ? [{ at: plan.lastPaid.at, amount: plan.lastPaid.amount, currency: plan.currency, detail: plan.name }] : []),
    ...(p.money.topUps ?? []).filter((t) => t.kind === "paid").map((t) => ({ at: t.at, amount: t.amount, currency: t.currency, detail: "Top-up" })),
  ];
  return paid
    .filter((x) => x.amount > 0 && new Date(x.at) >= since)
    .map((x) => ({ kind: "payment", at: new Date(x.at).toISOString(), amount: x.amount, currency: x.currency.toUpperCase(), ...(x.detail ? { detail: x.detail } : {}), externalId: `${p.id}:payment:${new Date(x.at).toISOString()}` }));
}

/** What only the product's tables hold about one account (docs/architecture.md, "The feed"): named blocks, shown as given. */
type Detail = {
  id: string;
  readAt?: string;
  /** For an answer about the person: shown under `fromTheProduct`, in the product's own names and words. */
  blocks: Record<string, unknown>;
  /** For the person's panel: the product's dated lines (a step reached, an email it sent and what came back). */
  timeline?: { at: string; kind: "step" | "email"; title: string; marks?: { label: string; at: string }[] }[];
};

/**
 * One account's detail: `<feed>/person/<id>` over HTTPS, `person/<id>.json` beside a feed read from a file.
 * Null when the product holds none for this account.
 */
export async function readDetail(location: string, token: string | null, id: string): Promise<Detail | null> {
  let raw: unknown;
  if (location.startsWith("http")) {
    const res = await fetch(`${location.replace(/\/$/, "")}/person/${encodeURIComponent(id)}`, { headers: token ? { authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(10_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    raw = await res.json();
  } else {
    const text = await readFile(join(dirname(location), "person", `${encodeURIComponent(id)}.json`), "utf8").catch((err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") return null;
      throw err;
    });
    if (text === null) return null;
    raw = JSON.parse(text);
  }
  const d = raw as Partial<Detail> | null;
  if (!d || typeof d.blocks !== "object" || d.blocks === null || Array.isArray(d.blocks)) throw new Error("not a detail (blocks{} expected, docs/architecture.md, The feed)");
  return d as Detail;
}

/**
 * A detail as an answer shows it. The product's own words pass as written; what a person typed comes as
 * `{ "theirs": "…", "before"?: "…", "after"?: "…" }` and is fenced here, so a product cannot forget to and a
 * person's text cannot close its own fence.
 */
export function shown(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shown);
  if (!v || typeof v !== "object") return v;
  const o = v as Record<string, unknown>;
  if (typeof o.theirs === "string") return `${typeof o.before === "string" ? o.before : ""}${fence(o.theirs)}${typeof o.after === "string" ? o.after : ""}`;
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, shown(x)]));
}
