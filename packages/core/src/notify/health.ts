/**
 * THE BOOK'S HEALTH, for a doctor script and an uptime check (`GET /health`): what cannot be seen from outside. When
 * each source was last read well and what its last pass said, which channels have a webhook, how many invariants of
 * the to-do are broken, how old the newest read is. `alert` is the one way to say a line on the incidents' channel
 * (`POST /health {"text": "…"}`), at most once per identical text per six hours. Neither reads nor writes a person.
 */
import { createHash } from "node:crypto";
import { askTodo } from "../book/ask.ts";
import type { Store } from "@gtmsync/db";
import { notifyOn } from "../config.ts";
import type { Config } from "../config.ts";
import { PRODUCT } from "@gtmsync/rules/product";
import { webhookPost } from "./notify.ts";
import type { Post } from "./notify.ts";
import { notifyWords } from "./posts.ts";

/** The same line is said again only after this long. */
const SAME_TEXT_MS = 6 * 3_600_000;
/** A chat message holds 2,000 characters. */
const TEXT_MAX = 1900;

type Health = {
  ok: boolean;
  version: string;
  commit: string | null;
  at: string;
  sources: { name: string; lastSuccessAt: string | null; lastAt: string | null; lastError: string | null; stale: boolean }[];
  notify: { team: boolean; alerts: boolean };
  invariants: { broken: number };
  people: number;
};

/** Each source: when it was last read well, its last pass and error, and whether it is stale. */
export async function sourceStates(store: Store, cfg: Config, now: Date): Promise<Health["sources"]> {
  const passes = await store.passes();
  const staleBefore = new Date(now.getTime() - cfg.staleAfterMinutes * 60_000).toISOString();
  // Every configured source is answered, read or not: one never read is the first thing a doctor must see.
  const names = [...new Set([...cfg.sources.map((s) => s.name ?? s.type), ...passes.map((p) => p.source)])];
  return names.map((name) => {
    const p = passes.find((x) => x.source === name);
    return { name, lastSuccessAt: p?.lastSuccessAt ?? null, lastAt: p?.lastAt ?? null, lastError: p?.lastError ?? null, stale: !p?.lastSuccessAt || p.lastSuccessAt < staleBefore };
  });
}

export async function health(store: Store, cfg: Config, now: Date, env: Record<string, string | undefined> = process.env): Promise<Health> {
  const sources = await sourceStates(store, cfg, now);
  const todo = await askTodo(store, cfg, now);
  const set = (name: string | undefined) => notifyOn(cfg) && Boolean(name && env[name]);
  return {
    ok: sources.every((s) => !s.stale),
    version: PRODUCT.version,
    commit: env.VERCEL_GIT_COMMIT_SHA || null,
    at: now.toISOString(),
    sources,
    notify: { team: set(cfg.notify?.webhookEnv), alerts: set(cfg.notify?.alertsWebhookEnv) || set(cfg.notify?.webhookEnv) },
    invariants: { broken: todo.broken?.count ?? 0 },
    people: await store.peopleCount(),
  };
}

/** One line on the incidents' channel. `posted: false`: said in the last six hours, nowhere to post, or refused. */
export async function alert(store: Store, cfg: Config, text: unknown, now: Date, post: Post = webhookPost(cfg)): Promise<{ posted: boolean } | { ok: false; error: string; message: string }> {
  const line = typeof text === "string" ? text.trim() : "";
  if (!line || line.length > TEXT_MAX) return { ok: false, error: "text", message: `\`text\` is one line of 1 to ${TEXT_MAX} characters.` };
  const key = `alert:${createHash("sha256").update(line).digest("hex").slice(0, 32)}`;
  const last = await store.meta(key);
  if (last && now.getTime() - Date.parse(last) < SAME_TEXT_MS) return { posted: false };
  await store.setMeta(key, now.toISOString());
  const posted = await post({ content: `🚨 ${line}` }, "alerts");
  if (!posted) await store.dropMeta(key);
  return { posted };
}

/** What a watch says by itself: a source that stopped being read, once per six hours each. */
export async function alertStale(store: Store, cfg: Config, now: Date, post: Post = webhookPost(cfg)): Promise<number> {
  let said = 0;
  for (const s of (await health(store, cfg, now)).sources) {
    if (!s.stale) continue;
    const res = await alert(store, cfg, `${notifyWords(cfg.notify?.language).w.stale(s.name, s.lastSuccessAt)}${s.lastError ? `: ${s.lastError.slice(0, 300)}` : ""}`, now, post);
    if ("posted" in res && res.posted) said++;
  }
  return said;
}
