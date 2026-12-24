/**
 * CHANNELS, for the browser whose session this is (the Next page `/channels` draws `channelsScreen`; its server
 * actions call `channelsAct`): the workspace's generic doors (`book/any.ts`), each with its address and key, what
 * arrived last and how it was read, and its mapping; the ready mappings; who waits to be confirmed. Through the same
 * door as every other request (`ctxOf`). A member connects a channel and edits its mapping; a read key only reads,
 * and is never shown a door's key.
 */
import { db, setSecret } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { doorKey, doorsSecret, doorsView, logSource, settleStrangers, toConfirm, vendorSecretName } from "../book/any.ts";
import type { DoorView } from "../book/any.ts";
import { DOOR_NAME } from "../connectors/any.ts";
import { PRESETS, presetOf } from "../connectors/presets.ts";
import { sourceStates } from "../notify/health.ts";
import { ctxOfCookie } from "./app.ts";
import { loginAt } from "./login.ts";
import { touched } from "./redis.ts";

export type ChannelsView = {
  at: string;
  workspace: { name: string; slug: string; timezone: string; autoAdd: boolean };
  /** A member is looking (a read key's browser changes nothing and sees no key). */
  member: boolean;
  /** The member looking owns the workspace: they decide whether channels add new people. */
  owner: boolean;
  /** Each door, with its key (null for a read key) and whether the tool's own secret is saved (a handshake's). */
  doors: (DoorView & { key: string | null; vendor: string | null; handshake: string | null; signature: string | null; vendorSecretSet: boolean; setup: string[]; docs: string | null; /** The event the tool's own documentation shows (its person invented), to send as a test. */ sample: string | null })[];
  /**
   * Every source of the workspace's own setup, pushed (its tool calls an address of ours) or pulled (read at each
   * pass): its last event as it happened, when it was last heard or read, whether it is late, and why its last read
   * failed (null when it went well).
   */
  sources: { name: string; type: string; how: "pushed" | "pulled" | "both"; owner: string | null; lastEventAt: string | null; readAt: string | null; stale: boolean; error: string | null }[];
  /** What the members' own assistants collect (mailboxes, WhatsApp), by channel. */
  collected: { channel: string; lines: number; lastAt: string }[];
  /** The ready mappings not connected yet. */
  presets: { slug: string; vendor: string; event: string; lands: string }[];
  toConfirm: Awaited<ReturnType<typeof toConfirm>>;
};

/**
 * One row a real channel: a tool set up twice (its campaigns read at each pass as `instantly`, its replies pushed as
 * `instantly-replies`) is one row under the first's name, with the newest event of either, both ways named.
 */
function sourceRows(rows: ChannelsView["sources"]): ChannelsView["sources"] {
  const out: ChannelsView["sources"] = [];
  for (const r of rows) {
    const head = out.find((o) => o.type === r.type && r.name.startsWith(`${o.name}-`));
    if (!head) { out.push({ ...r }); continue; }
    if (r.lastEventAt && (!head.lastEventAt || r.lastEventAt > head.lastEventAt)) head.lastEventAt = r.lastEventAt;
    if (head.how !== r.how) head.how = "both";
    head.readAt ??= r.readAt;
    head.owner ??= r.owner;
    head.stale ||= r.stale;
    head.error ??= r.error;
  }
  return out;
}

export async function channelsScreen(cookie: string | null, d: Db = db(), now = new Date()): Promise<{ redirect: string } | { channels: ChannelsView }> {
  const c = await ctxOfCookie(d, cookie);
  if (!c) return { redirect: loginAt("/channels") };
  const member = Boolean(c.who.member);
  if (await settleStrangers(c.store, c.cfg, now)) await touched(c.w.id);
  const [doors, strangers, env, states, events, collected] = await Promise.all([doorsView(c.store), toConfirm(c.store), c.env(), sourceStates(c.store, c.cfg, now), c.store.sourceEvents(now.toISOString()), c.store.collected(now.toISOString())]);
  const ownerName = (key: unknown) => (typeof key === "string" ? c.w.members.find((m) => m.key === key)?.name ?? key : null);
  const secret = member && doors.length ? await doorsSecret(d, c.w.id, true) : null;
  return {
    channels: {
      at: now.toISOString(),
      workspace: { name: c.w.name, slug: c.w.slug, timezone: c.cfg.timezone, autoAdd: c.cfg.autoAdd },
      member,
      owner: c.w.members.some((m) => m.key === c.who.member && m.role === "owner"),
      doors: doors.map((door) => {
        const preset = door.preset ? presetOf(door.preset) : undefined;
        return { ...door, key: secret ? doorKey(secret, door.name) : null, vendor: preset?.vendor ?? null, handshake: preset?.handshake ?? null, signature: preset?.signature ?? null, vendorSecretSet: Boolean(env[vendorSecretName(door.name)]), setup: preset?.setup ?? [], docs: preset ? preset.slug : null, sample: preset ? JSON.stringify(preset.sample) : null };
      }),
      sources: sourceRows(c.cfg.sources.map((x) => {
        const name = x.name ?? x.type;
        const state = states.find((s) => s.name === name);
        return { name, type: x.type, how: x.webhook === true ? "pushed" as const : "pulled" as const, owner: ownerName(x.owner), lastEventAt: events.find((e) => e.source === name)?.lastAt ?? null, readAt: state?.lastSuccessAt ?? null, stale: state?.stale ?? true, error: state?.lastError && state.lastAt !== state.lastSuccessAt ? state.lastError : null };
      })),
      collected,
      presets: PRESETS.filter((p) => !doors.some((door) => door.name === p.slug)).map((p) => ({ slug: p.slug, vendor: p.vendor, event: p.event, lands: p.lands })),
      toConfirm: strangers,
    },
  };
}

export type ChannelsAction =
  | { do: "connect"; name: string; preset: string | null }
  | { do: "mapping"; name: string; mapping: string }
  | { do: "vendorSecret"; name: string; value: string };
export type ChannelsResult = { ok: true; said: string } | { ok: false; message: string };

/** One change from the Channels page, by the member whose session this is. */
export async function channelsAct(cookie: string | null, a: ChannelsAction, d: Db = db(), now = new Date()): Promise<ChannelsResult> {
  const c = await ctxOfCookie(d, cookie);
  const me = c?.who.member;
  if (!c || !me) return { ok: false, message: c ? "You\u2019re on a read key. Sign in as yourself to change channels." : "Your session ended. Sign in again." };
  const name = a.name.trim().toLowerCase();
  if (!DOOR_NAME.test(name)) return { ok: false, message: "Name the channel in lower case letters, digits and dashes (40 at most): typeform, crm-export." };
  if (a.do === "vendorSecret") {
    const value = a.value.trim();
    const door = await c.store.door(name);
    if (!door) return { ok: false, message: "That channel doesn\u2019t exist any more. Reload the page." };
    if (value.length < 8 || value.length > 200) return { ok: false, message: "Paste the tool's own secret token." };
    await setSecret(d, c.w.id, vendorSecretName(name), value);
    const signs = presetOf(door.preset ?? name)?.signature;
    return { ok: true, said: signs ? `Saved. From now on ${name} takes only the calls its tool signed.` : `Saved. ${name} can now check the address.` };
  }
  let mapping: Record<string, unknown> | undefined;
  if (a.do === "mapping") {
    try { mapping = JSON.parse(a.mapping) as Record<string, unknown>; } catch { return { ok: false, message: "The mapping is not valid JSON." }; }
  }
  const res = (await logSource(c.store, c.cfg, { channel: name, ...(a.do === "connect" && a.preset ? { preset: a.preset } : {}), ...(mapping ? { mapping } : {}) }, undefined, me, now)) as { ok: boolean; message?: string; unchanged?: true; follows?: string; read?: { status: string }[] };
  if (!res.ok) return { ok: false, message: res.message ?? "That didn\u2019t save. Try again." };
  await touched(c.w.id);
  if (a.do === "connect") return { ok: true, said: res.unchanged ? `${name} is connected already.` : `${name.charAt(0).toUpperCase()}${name.slice(1)} is in. Paste its address in the tool, then send a test event.` };
  const read = res.read ?? [];
  return { ok: true, said: `Mapping saved.${read.length ? ` ${read.length} waiting ${read.length === 1 ? "event" : "events"} read with it: ${read.filter((r) => r.status === "landed").length} landed, ${read.filter((r) => r.status === "stranger").length} to confirm.` : ""}${res.follows ? ` ${res.follows}` : ""}` };
}
