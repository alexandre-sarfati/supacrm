/**
 * ANY CHANNEL: the workspace's generic doors (`POST /in/<workspace>/any/<channel>`). A door takes any JSON a tool
 * pushes, proved by the door's key, and reads it with the mapping saved for it (`connectors/any.ts`; a vendor's is
 * shipped ready, `connectors/presets.ts`). What it writes is what every push writes (`push.ts`): a collected line,
 * and a signal where the rulebook has one, on somebody the book ALREADY holds by an exact key of the event: its
 * email address, phone number, LinkedIn address, or the tool's own handle once it was said theirs. Never a name.
 *
 *   landed     one person holds the event's keys: the line is theirs; a key of the event the book did not hold is
 *              kept as a contact point of theirs, and the tool's handle answers as them from now on
 *   stranger   nobody holds them, or two people do: nothing is written and nobody is let in. The event waits on the
 *              to-confirm list (`ask {lane: "channels"}`), and lands by itself once the book holds one of its keys
 *   unmapped   the door has no mapping yet: the payload waits in the door's inbox, where the assistant reads a
 *              sample and proposes one (`log {source}`); saved, what waited is read with it
 *   skipped    the mapping leaves this kind of event out, or the event names nobody
 *
 * The same event twice is one row and one line (its id in the tool, else the payload's own hash; an event of a kind
 * left out keeps its kind beside the id, so it never hides a later event of the same call). The body is kept
 * for a door's newest `BODIES` events only, never for one the tool marks `private` (a team's own note); the message
 * text never reaches the book, only its first words.
 */
import { createHmac, randomBytes } from "node:crypto";
import { hashKey as sha, phoneOf, secrets, keepSecret } from "@gtmsync/db";
import type { ChannelRow, Db, InboxRow, InboxStatus, Store } from "@gtmsync/db";
import { fence, FENCE_NOTE } from "@gtmsync/rules/fence";
import { PRODUCT } from "@gtmsync/rules/product";
import type { Config } from "../config.ts";
import { publicOrigins } from "../config.ts";
import { DOOR_NAME, eventsOf, mapEvent, mappingOf, parseJson } from "../connectors/any.ts";
import { failed } from "../http/errors.ts";
import type { Mapped, Mapping } from "../connectors/any.ts";
import { memberUrl } from "../connectors/types.ts";
import { followPreset, presetOf, PRESETS } from "../connectors/presets.ts";
import type { Following } from "../connectors/presets.ts";
import { log, refuse } from "./log.ts";
import { takePush } from "./push.ts";

/** Bodies a door keeps, the newest. */
const BODIES = 5;
/** Events a door remembers (a stranger stays until settled). */
const ROWS = 200;
/** Events one request may carry. */
const EVENTS_MAX = 50;
const BODY_MAX = 20_000;
/** The workspace's secret every door's key is made from. */
export const DOORS_SECRET = "CHANNELS_SECRET";

/** A door's own key: the workspace's secret and the door's name, so one tool's address opens no other door. */
export const doorKey = (secret: string, name: string) => `ck_${createHmac("sha256", secret).update(name).digest("base64url").slice(0, 32)}`;
/** Where a person copies a door's whole address: the app's Channels page, by its public origin when the deployment knows it. */
const channelsPage = () => `${publicOrigins()[0] ?? ""}/channels`;

/** The workspace's secret; made on first need when `make`. */
export async function doorsSecret(d: Db, workspace: string, make: boolean): Promise<string | null> {
  const held = (await secrets(d, workspace))[DOORS_SECRET];
  if (held || !make) return held ?? null;
  await keepSecret(d, workspace, DOORS_SECRET, randomBytes(32).toString("base64url"));
  return (await secrets(d, workspace))[DOORS_SECRET]!;
}
/** Where a workspace keeps the secret a tool itself asks to be answered with (a handshake's), per door. */
export const vendorSecretName = (door: string) => `CHANNEL_${door.toUpperCase().replace(/-/g, "_")}_VENDOR`;

type Landed = { status: InboxStatus; person: string | null; why?: string; candidates?: string[] };
export type Taken = Landed & { externalId: string; duplicate?: true };

const savedIn = (door: ChannelRow): Mapping | null => (door.mapping ? (JSON.parse(door.mapping) as Mapping) : null);
/** The mapping a door is read with: what is saved, or today's preset where the saved one follows it. */
function mappingIn(door: ChannelRow): Mapping | null {
  const saved = savedIn(door);
  return saved && (followPreset(saved, door.preset, door.name)?.mapping ?? saved);
}

/**
 * What a person has to know of a door whose tool was set up, or mapping edited, before its preset changed, in one
 * line; null for any other. The event to tick is said until one such event has arrived.
 */
async function noteOf(store: Store, door: ChannelRow, saved: Mapping, f: Following): Promise<string | null> {
  const { preset, behind } = f;
  const added = preset.added && !saved.lines?.[preset.added.line] && (f.earlier || behind.includes(`lines.${preset.added.line}`)) ? preset.added : null;
  const heard = added && (await store.inbox(door.name, ROWS)).some((r) => mappedOf(r)?.kind?.startsWith(added.kind));
  const tick = added && !heard ? `If ${preset.vendor} does not send \`${added.event}\` yet, add it to the webhook's events there.` : null;
  if (!behind.length) return tick;
  return [`Edited by hand, so read as saved: the ready mapping has since changed ${behind.map((k) => `\`${k}\``).join(", ")}; to take that, copy it from docs/channels/${preset.slug}.md into this mapping.`, tick].filter(Boolean).join(" ");
}

/** The exact keys of an event, as the book looks people up. A handle that is LinkedIn's member id is also the address it opens. */
function refsOf(channel: string, m: Mapped): { kind: "email" | "linkedin" | "phone" | "handle"; ref: string }[] {
  const phone = m.phone ? (phoneOf(m.phone) ?? (/^\d[\d .()-]{7,}$/.test(m.phone) ? phoneOf(`+${m.phone}`) : null)) : null;
  const member = memberUrl(m.handle);
  return [
    ...(m.email ? [{ kind: "email" as const, ref: m.email }] : []),
    ...(m.linkedin ? [{ kind: "linkedin" as const, ref: m.linkedin }] : []),
    ...(member && member.toLowerCase() !== m.linkedin?.toLowerCase() ? [{ kind: "linkedin" as const, ref: member }] : []),
    ...(phone ? [{ kind: "phone" as const, ref: phone }] : []),
    ...(m.handle ? [{ kind: "handle" as const, ref: `${channel}:${m.handle}` }] : []),
  ];
}

/**
 * A sender nobody reads: an address of a machine (no-reply, bounces, notifications, a mailing list) or a vendor's
 * bulk sender. Its event never adds anybody: it stays under To confirm, where a person may still settle it.
 */
const MACHINE = /^(no-?reply|do-?not-?reply|donotreply|mailer-daemon|postmaster|bounces?|notifications?|notify|alerts?|news(letter)?|marketing|info|hello|support|billing|invoices?|receipts?|team|updates?|digest|automated|system|admin|root|webmaster)([+._-].*)?@/i;
const BULK_DOMAIN = /@(.+\.)?(mailchimp|mcsv|sendgrid|mailgun|mandrillapp|amazonses|sparkpostmail|mailjet|sendinblue|brevo|hubspot(email)?|intercom(-mail)?|customeriomail|postmarkapp|facebookmail)\.(com|net|io|org)$/i;
export const isMachineSender = (email: string) => MACHINE.test(email.trim()) || BULK_DOMAIN.test(email.trim());

/** Who an event names, added to the book (`Config.autoAdd`): only by a real identity and never a machine's. */
async function addFrom(store: Store, channel: string, externalId: string, m: Mapped, held: { kind: string; ref: string }[], now: Date): Promise<string | null> {
  const id = held.filter((h) => h.kind !== "handle");
  if (!id.length || (m.email && isMachineSender(m.email))) return null;
  const linkedin = held.find((h) => h.kind === "linkedin")?.ref;
  const phone = held.find((h) => h.kind === "phone")?.ref;
  return store.saveLead({ source: channel, sourceId: (m.email?.toLowerCase() ?? linkedin ?? phone ?? externalId), ...(m.name ? { name: m.name } : {}), ...(m.email ? { email: m.email } : {}), ...(linkedin ? { linkedinUrl: linkedin } : {}), ...(phone ? { phone } : {}) }, now.toISOString());
}

/**
 * A `linkedin` source (`webhook: true`): BeReach's push to the source's own address, signed with its secret. It is
 * read as the `bereach` door reads it; its lines keep the ids it always wrote (`linkedin:<event id>`) and are the
 * lines of the source's `owner`.
 */
const linkedinSource = (cfg: Config, channel: string) => cfg.sources.find((s) => s.type === "linkedin" && s.webhook === true && (s.name ?? s.type) === channel);

/** One mapped event to its one person, or said why not. Writes only when exactly one person holds its keys. */
async function land(store: Store, cfg: Config, channel: string, externalId: string, m: Mapped, now: Date): Promise<Landed> {
  if (!m.line) return { status: "skipped", person: null, why: m.kind ? `the mapping leaves \`${m.kind}\` out` : "the mapping leaves this event out" };
  const refs = refsOf(channel, m);
  if (!refs.length) {
    // A national number is somebody: it waits where a person sees it, never dropped, its country never guessed.
    if (m.phone && /^\(?0[\d ().-]{7,}$/.test(m.phone)) return { status: "stranger", person: null, why: "the number has no country code (send it as +33…)" };
    return { status: "skipped", person: null, why: "names nobody: no email, phone, LinkedIn address or handle read" };
  }
  const held = await Promise.all(refs.map(async (r) => {
    const holders = await store.whoHolds(r.ref);
    return { ...r, holders, person: holders.length === 1 ? holders[0]! : null };
  }));
  const people = [...new Set(held.flatMap((h) => (h.person ? [h.person] : [])))];
  // All it says is what several people share (a switchboard's number): it is one of them, never somebody new.
  if (!people.length && !held.some((h) => h.kind !== "handle" && !h.holders.length)) people.push(...new Set(held.flatMap((h) => h.holders)));
  // Nobody holds them and the workspace adds new people: they enter the book, and the event is theirs. Held by
  // several people is never settled here: a person chooses.
  if (!people.length && cfg.autoAdd) {
    const added = await addFrom(store, channel, externalId, m, held, now);
    if (added) {
      people.push(added);
      for (const h of held) if (h.kind !== "handle") h.person = added;
    }
  }
  if (people.length !== 1) return { status: "stranger", person: null, why: people.length ? "held by several people" : "not in the book", ...(people.length ? { candidates: people } : {}) };
  const person = people[0]!;
  const at = m.at ?? now.toISOString();
  const source = linkedinSource(cfg, channel);
  const id = `${source ? "linkedin" : channel}:${externalId}`;
  const { note, signal, says: _says, from: _from, ...line } = m.line;
  // An acceptance a `linkedin` source wrote before it was read as a door was its signal alone: back again, it is not a new line.
  if (source && signal && (await store.signals(at, person)).some((s) => s.source === channel && s.external_id === id)) return { status: "landed", person };
  const taken = await takePush(store, cfg, channel, {
    id: externalId,
    refs: [person],
    name: m.name,
    done: [{ ...line, note, at, externalId: id }],
    ...(signal ? { signal: { kind: signal, at, detail: note, externalId: id } } : {}),
  }, now, m.owner ?? (typeof source?.owner === "string" ? source.owner : undefined));
  if (taken.refused) return { status: "skipped", person, why: taken.refused };
  // What the event knew of them that the book did not: a point of theirs, and the tool's handle as a key.
  const fresh = held.filter((h) => !h.person);
  const points = fresh.flatMap((h) => (h.kind === "handle" ? [] : [{ kind: h.kind, value: h.ref, source: channel, seenAt: at, externalId: `${channel}:id`, confidence: "likely" as const, detail: `on the same ${channel} record as the key that names them` }]));
  if (points.length) await log(store, cfg, { person, contact: points }, cfg.actor, now);
  for (const h of fresh) if (h.kind === "handle") await store.linkHandle(h.ref, person);
  return { status: "landed", person };
}

/** A door by its name: the one saved, else made now (a vendor's name brings its ready mapping, a `linkedin` source BeReach's; any other waits for one). */
async function doorOf(store: Store, cfg: Config, name: string, now: Date): Promise<ChannelRow> {
  const held = await store.door(name);
  if (held) return held;
  const preset = presetOf(linkedinSource(cfg, name) ? "bereach" : name);
  await store.saveDoor({ name, preset: preset?.slug ?? null, mapping: preset?.mapping ?? null }, cfg.actor, now.toISOString());
  return (await store.door(name))!;
}

async function takeEvents(store: Store, cfg: Config, channel: string, mapping: Mapping, body: unknown, now: Date): Promise<Taken[]> {
  const out: Taken[] = [];
  for (const event of eventsOf(body, mapping).slice(0, EVENTS_MAX)) {
    const m = mapEvent(event, mapping, channel);
    const text = JSON.stringify(event) ?? "null";
    const externalId = m.externalId ?? `h:${sha(text).slice(0, 24)}`;
    // The receipt and what it writes are one transaction: a write that fails leaves no receipt, so the tool's retry is
    // taken; the same event arriving meanwhile waits for it, then is a duplicate.
    out.push(await store.tx(async (): Promise<Taken> => {
      // A kind the mapping leaves out does not take the id: a call's `ringing` and its `hangup` carry the same one.
      const seq = await store.takeIn({ channel, externalId: m.line ? externalId : `${externalId}:${m.kind}`, status: "skipped", person: null, mapped: m, payload: (event as { private?: unknown } | null)?.private === true ? null : text.slice(0, BODY_MAX) }, now.toISOString());
      if (seq === null) return { externalId, status: "skipped", person: null, duplicate: true };
      const landed = await land(store, cfg, channel, externalId, m, now);
      await store.settleIn(seq, { status: landed.status, person: landed.person, mapped: { ...m, ...(landed.why ? { why: landed.why } : {}), ...(landed.candidates ? { candidates: landed.candidates } : {}) } });
      return { externalId, ...landed };
    }));
  }
  return out;
}

/** What one request to a door became. */
export async function takeAny(store: Store, cfg: Config, channel: string, body: unknown, raw: string, now: Date): Promise<Taken[]> {
  const mapping = mappingIn(await doorOf(store, cfg, channel, now));
  let taken: Taken[];
  if (!mapping) {
    const externalId = `raw:${sha(raw).slice(0, 24)}`;
    const seq = await store.takeIn({ channel, externalId, status: "unmapped", person: null, mapped: null, payload: raw.slice(0, BODY_MAX) }, now.toISOString());
    taken = [{ externalId, status: "unmapped", person: null, ...(seq === null ? { duplicate: true as const } : {}) }];
  } else taken = await takeEvents(store, cfg, channel, mapping, body, now);
  await store.pruneIn(channel, BODIES, ROWS);
  return taken;
}

/** The strangers that wait, looked up again: one whose key the book holds since lands. Returns how many did. */
export async function settleStrangers(store: Store, cfg: Config, now: Date): Promise<number> {
  let landed = 0;
  for (const row of await store.waitingIn("stranger")) {
    const { why: _why, candidates: _c, ...m } = JSON.parse(row.mapped ?? "{}") as Mapped & { why?: string; candidates?: string[] };
    // A row that cannot land holds up neither the others nor the pages that settle before they show.
    try {
      const status = await store.tx(async () => {
        const got = await land(store, cfg, row.channel, row.external_id, m, now);
        if (got.status !== "stranger") await store.settleIn(row.seq, { status: got.status, person: got.person, mapped: { ...m, ...(got.why ? { why: got.why } : {}) } });
        return got.status;
      });
      if (status === "landed") landed++;
    } catch (err) {
      await failed(`stranger ${row.channel} not settled`, err);
    }
  }
  return landed;
}

/** A door's mapping saved: the payloads that waited for one are read with it. */
async function readWaiting(store: Store, cfg: Config, channel: string, mapping: Mapping, now: Date): Promise<Taken[]> {
  const out: Taken[] = [];
  for (const row of await store.waitingIn("unmapped", channel)) {
    let body: unknown;
    try { body = parseJson(row.payload ?? ""); } catch { continue; }
    out.push(...(await store.tx(async () => {
      await store.dropIn(row.seq);
      return takeEvents(store, cfg, channel, mapping, body, now);
    })));
  }
  return out;
}

export type SourceArgs = { channel: string; preset?: string; mapping?: Record<string, unknown>; handle?: string };

/**
 * `log {source}`: a door made or mapped (`channel`, with `preset` or `mapping`; alone: the door waits for one), or
 * with `person` and `handle`: the tool's own id of somebody (`U024BE7LH`), said theirs, so what that tool pushes
 * about them lands on them.
 */
export async function logSource(store: Store, cfg: Config, a: SourceArgs, person: string | undefined, actor: string, now: Date): Promise<unknown> {
  if (!DOOR_NAME.test(a.channel)) return refuse("channel", "A channel's name is lower case letters, digits and dashes, 40 at most: `typeform`, `crm-export`. Nothing was written.");
  if (a.handle !== undefined) {
    const key = person ? await store.findPerson(person) : null;
    if (!key) return refuse("nobody", "`source.handle` says whose a tool's id is: give `person`, somebody in the book. Nothing was written.");
    if (a.preset !== undefined || a.mapping !== undefined) return refuse("source", "`handle` comes with `channel` and `person` only. Nothing was written.");
    const handle = `${a.channel}:${a.handle}`;
    if (!(await store.linkHandle(handle, key))) return refuse("held", `\`${handle}\` already answers as somebody else (${await store.findPerson(handle)}): one human or two, the user says; \`merge\` if they are one. Nothing was written.`);
    return { ok: true, person: key, handle, landed: await settleStrangers(store, cfg, now) };
  }
  if (person !== undefined) return refuse("source", "A channel's mapping is the workspace's, not one person's: leave `person` out. Nothing was written.");
  if (a.preset !== undefined && a.mapping !== undefined) return refuse("source", "Give `preset` or `mapping`, not both. Nothing was written.");
  const preset = a.preset === undefined ? null : presetOf(a.preset);
  if (a.preset !== undefined && !preset) return refuse("preset", `No preset \`${a.preset}\`.`, { presets: PRESETS.map((p) => p.slug) });
  const mapping = preset ? preset.mapping : a.mapping === undefined ? undefined : mappingOf(a.mapping);
  if (typeof mapping === "string") return refuse("mapping", `${mapping} Nothing was written.`);
  const held = await store.door(a.channel);
  // A door named alone is made as its name says (a vendor's name brings its mapping); one that exists is left as it is.
  if (mapping === undefined && held) return { ok: true, channel: a.channel, mapped: held.mapping !== null, unchanged: true };
  const named = mapping === undefined ? presetOf(a.channel) : null;
  const saved = mapping ?? named?.mapping ?? null;
  await store.saveDoor({ name: a.channel, preset: preset?.slug ?? named?.slug ?? null, mapping: saved }, held?.created_by ?? actor, now.toISOString());
  await doorsSecret(store.db, store.workspace, true);
  const follows = mapping && !preset && saved ? followPreset(saved, null, a.channel) : null;
  const read = saved ? await readWaiting(store, cfg, a.channel, follows?.mapping ?? saved, now) : [];
  return {
    ok: true,
    channel: a.channel,
    mapped: saved !== null,
    ...(follows?.earlier ? { follows: `This is ${follows.preset.vendor}'s ready mapping as an earlier version wrote it, so the channel reads today's. To keep a difference, change a setting (a \`says\`, a path).` } : {}),
    address: `/in/<workspace>/any/${a.channel}`,
    key: `The whole address, key included, is on the app's Channels page (${channelsPage()}): the user copies it from there into the tool's webhook settings. The key is never read here.`,
    ...(read.length ? { read: read.map(({ externalId, status, person: p, why }) => ({ externalId, status, ...(p ? { person: p } : {}), ...(why ? { why } : {}) })) } : {}),
  };
}

const mappedOf = (row: InboxRow) => (row.mapped ? (JSON.parse(row.mapped) as Mapped & { why?: string; candidates?: string[] }) : null);

/** The strangers as one entry per key they came under: who the event said they are, how often, since when. */
export async function toConfirm(store: Store) {
  const by = new Map<string, { channel: string; email?: string; phone?: string; linkedin?: string; handle?: string; name: string | null; why: string; candidates?: string[]; events: number; first: string; last: string; lastLine: string | null }>();
  for (const row of await store.waitingIn("stranger", undefined, 500, true)) {
    const m = mappedOf(row);
    if (!m) continue;
    const key = `${row.channel}\n${m.email ?? m.linkedin ?? m.phone ?? m.handle}`;
    const at = m.at ?? row.received_at;
    const e = by.get(key);
    if (e) { e.events++; e.last = at; e.lastLine = m.line?.note ?? e.lastLine; e.name ??= m.name; continue; }
    by.set(key, { channel: row.channel, ...(m.email ? { email: m.email } : {}), ...(m.phone ? { phone: m.phone } : {}), ...(m.linkedin ? { linkedin: m.linkedin } : {}), ...(m.handle ? { handle: m.handle } : {}), name: m.name, why: m.why ?? "not in the book", ...(m.candidates ? { candidates: m.candidates } : {}), events: 1, first: at, last: at, lastLine: m.line?.note ?? null });
  }
  return [...by.values()];
}

export type DoorView = {
  name: string;
  preset: string | null;
  /** As the door is read (`mappingIn`). */
  mapping: Mapping | null;
  /** What to tick in the tool, or what an edited mapping misses, in one line (`noteOf`). */
  note: string | null;
  counts: Partial<Record<InboxStatus, number>>;
  lastAt: string | null;
  /** The newest events: what became of each, what the mapping read, and the body while the door keeps it. */
  last: { at: string; externalId: string; status: InboxStatus; person: string | null; read: Mapped | null; why: string | null; body: string | null }[];
};

/** Every door of the workspace with what arrived at it. */
export async function doorsView(store: Store): Promise<DoorView[]> {
  const [doors, counts] = await Promise.all([store.doors(), store.inboxCounts()]);
  return Promise.all(
    doors.map(async (d) => {
      const saved = savedIn(d);
      const follows = saved && followPreset(saved, d.preset, d.name);
      const mine = counts.filter((c) => c.channel === d.name);
      return {
        name: d.name,
        preset: d.preset,
        mapping: follows?.mapping ?? saved,
        note: follows ? await noteOf(store, d, saved!, follows) : null,
        counts: Object.fromEntries(mine.map((c) => [c.status, c.n])),
        lastAt: mine.map((c) => c.lastAt).sort().at(-1) ?? null,
        last: (await store.inbox(d.name, BODIES)).map((r) => {
          const m = mappedOf(r);
          const { why = null, candidates: _c, ...read } = m ?? ({} as { why?: string; candidates?: string[] });
          return { at: r.received_at, externalId: r.external_id, status: r.status, person: r.person, read: m ? (read as Mapped) : null, why, body: r.payload };
        }),
      };
    }),
  );
}

/** `ask {lane: "channels"}`: the doors, what waits for a mapping (with a sample to read), who waits to be confirmed, and how each is settled. */
export async function askChannels(store: Store, cfg: Config, now: Date) {
  await settleStrangers(store, cfg, now);
  const [doors, strangers] = [await doorsView(store), await toConfirm(store)];
  const { ask, log: logTool } = PRODUCT.tool;
  return {
    note: FENCE_NOTE,
    address: `POST <the app's address>/in/<workspace>/any/<channel>?key=<the door's key>: any JSON. The user copies each door's whole address, key included, from the app's Channels page (${channelsPage()}); the key is never read here.`,
    channels: doors.map((d) => ({
      channel: d.name,
      ...(d.preset ? { preset: d.preset } : {}),
      mapping: d.mapping ?? "none yet: what arrives waits",
      ...(d.note ? { note: d.note } : {}),
      received: d.counts,
      lastAt: d.lastAt,
      // A sample to propose a mapping from: the payload as the tool sent it, outside text.
      ...(d.mapping ? {} : { samples: d.last.filter((e) => e.body).slice(0, 2).map((e) => fence(e.body!.slice(0, 6000))) }),
      last: d.last.map((e) => ({ at: e.at, status: e.status, ...(e.person ? { person: e.person } : {}), ...(e.read?.kind ? { kind: fence(e.read.kind) } : {}), ...(e.why ? { why: e.why } : {}) })),
    })),
    toConfirm: strangers.map((s) => ({ ...s, name: s.name ? fence(s.name) : null, lastLine: s.lastLine ? fence(s.lastLine) : null })),
    presets: PRESETS.map((p) => ({ preset: p.slug, tool: p.vendor, event: p.event })),
    how: [
      `A new tool: ${logTool} {source: {channel: "<name>", preset: "<preset>"}}, or with no preset {source: {channel}} alone; the founder points the tool's webhook at the door's address (Channels page); once a payload waits, read \`samples\` here and save ${logTool} {source: {channel, mapping}}.`,
      "A mapping: paths written as the payload is, to `email`, `phone`, `linkedin`, `handle` (the tool's own id of the person), `name`, `at`, `kind` (the event's type), `text` (what they wrote: only its first words are kept), `subject` (what it is about), `externalId` (the event's id), `account` (the account of the user's the event came through, when the tool serves several). `owners`: with `account`, each account's value and the key of the member whose account it is; their events are that member's lines. `a.b[0].c`, `list[type=email].value`, ` | ` for the next path to try, ` + ` to join, `\"words\"` as written. `each`: the list of events when a request carries several. `lines`: per kind, {channel, outcome, says, signal?, from?}; `*` for the others; null leaves a kind out. `from` (`them` or `us`) says whose act a call or a meeting was: read the direction into `kind` (`event + data.direction`) and give each direction its line.",
      `toConfirm: an event whose keys nobody in the book holds, or two people do. The same human as somebody in the book: ${logTool} {person, contact: [{kind, value, source: "<channel>", seenAt, confidence: "sure"}]} for an email, a phone or a LinkedIn address, or ${logTool} {person, source: {channel, handle}} for the tool's own id; their events then land by themselves. Somebody new worth the book: ${logTool} {lead: {...}, signal}. Anybody else: leave them; nothing was written about them.`,
      `Read again: ${ask} {lane: "channels"}.`,
    ],
  };
}
