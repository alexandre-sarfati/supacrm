/**
 * WHAT A SOURCE PUSHES (`POST /in/<workspace>/<source>`, a source with `webhook: true`): cal.com
 * (`connectors/calcom.ts`), Instantly (`connectors/instantly.ts`), and every door's mapped event (`any.ts`). Each event
 * is lines and a signal on somebody the book holds, found by the first of its `refs` (an email address, a person's key)
 * that names them. Somebody the book does not hold gets nothing: who enters is the founder's kit's decision, never a
 * push's. Every line is `collected`, a fact that leaves the next action as it is, and the same event pushed twice (or
 * also read by the kit) is one line, by its `externalId`.
 */
import type { Store } from "@gtmsync/db";
import type { Channel } from "@gtmsync/rules";
import type { LineOutcome } from "../connectors/any.ts";
import type { SignalInput } from "../connectors/types.ts";
import type { Config } from "../config.ts";
import { log } from "./log.ts";

export type PushedLine = { channel: Channel; outcome: LineOutcome; note?: string; at: string; externalId: string };
export type Push = {
  id: string;
  refs: string[];
  name: string | null;
  done?: PushedLine[];
  signal?: SignalInput;
  /** The mailbox of ours the event went through (a campaign tool's): whose it is decides the lines' owner (`ownerByMailbox`). */
  mailbox?: string;
};
type TakenPush = { id: string; person: string | null; refused?: string };

export async function takePush(store: Store, cfg: Config, source: string, push: Push, now: Date, owner?: string): Promise<TakenPush> {
  let person: string | null = null;
  for (const ref of push.refs) person ??= await store.findPerson(ref);
  if (!person) return { id: push.id, person: null };
  const member = cfg.owners.find((o) => o.key === owner)?.key;
  const res = (await log(store, cfg, {
    person,
    ...(push.done?.length ? { done: push.done.map((d) => ({ ...d, collected: true as const, ...(member ? { owner: member } : {}) })) } : {}),
    ...(push.signal ? { signal: { source, ...push.signal } } : {}),
  }, member ? `connector:${source}` : cfg.actor, now)) as { ok: boolean; message?: string };
  return { id: push.id, person, ...(res.ok ? {} : { refused: res.message ?? "refused" }) };
}
