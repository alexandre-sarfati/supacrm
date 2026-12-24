/**
 * WHAT A SOURCE PUSHES (`POST /in/<workspace>/<source>`, a source with `webhook: true`): cal.com
 * (`connectors/calcom.ts`), Instantly (`connectors/instantly.ts`), and every door's mapped event (`any.ts`). Each event
 * is lines and a signal on somebody the book holds, found by the first of its `refs` (an email address, a person's key)
 * that names them. Two kinds of people enter by themselves: somebody on a list (`list_row`) who answers, with what the
 * list knows of them, and whoever books a meeting. Anybody else the book does not hold gets nothing (a cancellation that
 * arrives before its booking waits for it). Every line is `collected`, a fact that leaves the next action as it is, and the same event pushed twice (or
 * also read by the kit) is one line, by its `externalId`.
 */
import type { Store } from "@gtmsync/db";
import type { Channel } from "@gtmsync/rules";
import type { LineOutcome } from "../connectors/any.ts";
import type { SignalInput } from "../connectors/types.ts";
import type { Config } from "../config.ts";
import { log } from "./log.ts";
import { listsOf } from "./people.ts";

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
/** How a push names the line that cancels another: its number, then this. */
const CANCELLED = ":cancelled";
type TakenPush = { id: string; person: string | null; refused?: string };

/** Somebody on a list who just answered, as a person of the book: their name, company, role and persona come with them. Null when no list holds them. */
async function enterFromList(store: Store, push: Push, now: Date): Promise<string | null> {
  const nowIso = now.toISOString();
  for (const ref of push.refs) {
    const on = ref.includes("@") ? (await listsOf(store, { email: ref }))[0] : undefined;
    if (!on) continue;
    const { row, list } = on;
    const known = Object.fromEntries(Object.entries({ name: row.name ?? push.name, email: row.email, linkedinUrl: row.linkedin && `https://www.linkedin.com/in/${row.linkedin}`, role: row.role, company: row.company, country: row.country, persona: row.persona }).filter(([, v]) => v));
    const person = await store.saveLead({ source: list.source, sourceId: row.id, ...known, facts: { campaign: list.name, campaignId: list.id, step: row.step, ...(row.mailbox ? { mailbox: row.mailbox } : {}) } }, nowIso);
    await store.settleLists(nowIso);
    return person;
  }
  return null;
}

/** One event, one transaction: two deliveries at once would each add the same stranger. */
export function takePush(store: Store, cfg: Config, source: string, push: Push, now: Date, owner?: string): Promise<TakenPush> {
  return store.tx(() => take(store, cfg, source, push, now, owner));
}

async function take(store: Store, cfg: Config, source: string, push: Push, now: Date, owner?: string): Promise<TakenPush> {
  let person: string | null = null;
  for (const ref of push.refs) person ??= await store.findPerson(ref);
  if (!person && (push.done?.length || push.signal)) person = await enterFromList(store, push, now);
  const [email] = push.refs;
  if (!person && email && push.signal?.kind === "call_booked") person = await store.saveLead({ source, sourceId: email, email, ...(push.name ? { name: push.name } : {}) }, now.toISOString());
  if (!person) {
    // A cancellation that overtook its booking lets nobody in: it waits, under its number, for the booking to say who.
    if (!push.signal) for (const d of push.done ?? []) if (d.externalId.endsWith(CANCELLED)) await store.setMeta(`held:${d.externalId}`, JSON.stringify(d));
    return { id: push.id, person: null };
  }
  const done = [...(push.done ?? [])];
  for (const d of push.done ?? []) {
    const waiting = `held:${d.externalId}${CANCELLED}`;
    const late = await store.meta(waiting);
    if (!late) continue;
    done.push(JSON.parse(late) as PushedLine);
    await store.dropMeta(waiting);
  }
  const member = cfg.owners.find((o) => o.key === owner)?.key;
  const res = (await log(store, cfg, {
    person,
    ...(done.length ? { done: done.map((d) => ({ ...d, collected: true as const, ...(member ? { owner: member } : {}) })) } : {}),
    ...(push.signal ? { signal: { source, ...push.signal } } : {}),
  }, member ? `connector:${source}` : cfg.actor, now)) as { ok: boolean; message?: string };
  return { id: push.id, person, ...(res.ok ? {} : { refused: res.message ?? "refused" }) };
}
