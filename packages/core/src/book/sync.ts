import type { Config } from "../config.ts";
import { pullAll } from "./pull.ts";
import type { SourceReport } from "../connectors/types.ts";
import type { Store } from "@gtmsync/db";

type SyncReport = { at: string; sources: SourceReport[] };

/**
 * One pass of every source (docs/architecture.md, "Connectors"). A source that fails
 * keeps what the book held of it and is said in the report: the book is never emptied by an error.
 */
export async function sync(store: Store, cfg: Config, now: Date = new Date(), env: Record<string, string | undefined> = process.env): Promise<SyncReport> {
  const nowIso = now.toISOString();
  const sources = await pullAll(store, cfg, now, env);
  for (const s of sources) await store.recordSync(s.name, nowIso, s.people, s.ms, s.error);
  return { at: nowIso, sources };
}
