import { ask as askBook } from "./ask.ts";
import type { AskArgs } from "./ask.ts";
import type { RecordRow, Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { readDetail, shown } from "../connectors/feed.ts";

/** A person's account in the product and the feed its detail is read from: the feed the account came from, else the workspace's only one. Null without both. */
export async function accountFeedOf(store: Store, cfg: Config, key: string, records?: RecordRow[]) {
  const account = (records ?? (await store.records(key))).find((r) => r.kind === "account");
  const feeds = cfg.sources.filter((s) => s.type === "feed" && s.location);
  const source = account ? (feeds.find((s) => s.name === account.source) ?? (feeds.length === 1 ? feeds[0] : undefined)) : undefined;
  return account && source ? { account, location: source.location!, tokenEnv: source.tokenEnv } : null;
}

/**
 * THE ASK TOOL'S ANSWER, with what only the product holds about one person (the emails it sent, its offers, the
 * person's own words, their answers at onboarding, their money as it was billed): read from the product's feed at
 * ask time, never copied into the book, and shown under `fromTheProduct`. A feed that does not answer is said in
 * the answer; the book's own part is whole either way.
 */
export async function ask(store: Store, cfg: Config, args: AskArgs, actor: string, now: Date, env: Record<string, string | undefined> = process.env): Promise<unknown> {
  const answer = (await askBook(store, cfg, args, actor, now)) as Record<string, unknown>;
  if (args.sql !== undefined || args.person === undefined || typeof answer.key !== "string") return answer;
  const held = await accountFeedOf(store, cfg, answer.key);
  if (!held) return answer;
  let blocks: Record<string, unknown>;
  try {
    const detail = await readDetail(held.location, held.tokenEnv ? (env[held.tokenEnv] ?? null) : null, held.account.source_id);
    if (!detail) return answer;
    blocks = shown(detail.blocks) as Record<string, unknown>;
  } catch (err) {
    blocks = { detail: `not read: ${(err as Error).message}. The emails sent, the offers and the person's own words are missing from this answer: do not conclude there are none.` };
  }
  const { signals, brief, ...head } = answer;
  return { ...head, fromTheProduct: { ...(head.fromTheProduct as object | undefined), ...blocks }, signals, brief };
}
