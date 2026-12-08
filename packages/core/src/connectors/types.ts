import type { LeadInput } from "@gtmsync/db";
import type { PushedCall } from "./calls.ts";
import type { Feed } from "@gtmsync/rules/feed";

/** One entry of a workspace's `sources` (docs/architecture.md, "Connectors"). `tokenEnv` names one of the workspace's secrets. */
export type SourceConfig = {
  /** `feed`: a product's feed (docs/architecture.md, "The feed"), from a file or an https URL. Connectors add their own types. */
  type: string;
  name?: string;
  location?: string;
  tokenEnv?: string;
  /** A connector's own options. */
  [option: string]: unknown;
};

/** What somebody did, as a source saw it. `externalId` is the source's own id of the act: read twice, written once. */
export type SignalInput = { kind: string; at: string; count?: number; detail?: string; externalId: string; amount?: number; currency?: string };

export type Pulled = {
  /** Product connectors only (docs/architecture.md, "The feed"). */
  accounts?: Feed;
  /** Somebody seen outside, with what they did. */
  leads?: { lead: LeadInput; signals: SignalInput[] }[];
  /** What the next pass starts from; null keeps the one before. */
  cursor: string | null;
  /** Recorded calls read, kept and matched as a pushed call is (`core/book/calls.ts`). */
  calls?: PushedCall[];
  /** What the pass wants read in the sync's report (campaigns left out, pages read). */
  note?: Record<string, unknown>;
};

/**
 * ONE OUTSIDE SYSTEM, READ ONLY. A connector never ranks, never sends, never updates what it reads, and writes
 * nothing itself: `pullAll` writes what it gives back through the book's own doors (docs/architecture.md, "Connectors").
 */
export type Connector = {
  /** The `source` of everything it writes. */
  name: string;
  pull(ctx: { cursor: string | null; now: Date; env: Record<string, string | undefined> }): Promise<Pulled>;
};

export type SourceReport = { name: string; people: number; ms: number; error: string | null; signals?: number; note?: Record<string, unknown> };

/** A JSON read with a bearer token; anything but a 2xx is an error that names the call, never the token. */
export async function getJson<T>(url: string | URL, token: string | null, init: { method?: "GET" | "POST"; body?: unknown; headers?: Record<string, string>; fetchFn?: typeof fetch } = {}): Promise<T> {
  const method = init.method ?? "GET";
  const res = await (init.fetchFn ?? fetch)(url, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json", ...init.headers },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${method} ${new URL(url).pathname}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** The token a source's `tokenEnv` names; a connector that needs one refuses to run without it. */
export function tokenOf(env: Record<string, string | undefined>, tokenEnv: string | undefined, name: string): string {
  const token = tokenEnv ? env[tokenEnv] : undefined;
  if (!token) throw new Error(`${name}: no token (set \`tokenEnv\` in its source, and that variable in the environment)`);
  return token;
}
