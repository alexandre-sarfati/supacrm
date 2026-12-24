/**
 * ANY CHANNEL, the pure part: one JSON payload of any tool, read with a small MAPPING the workspace saved for that
 * door (`POST /in/<workspace>/any/<channel>`, `book/any.ts`). A mapping names where the payload says who (email,
 * phone, LinkedIn address, the tool's own handle), when, what kind of event, and what it was about. Nothing here
 * knows a vendor: a vendor is a mapping shipped ready (`presets.ts`).
 *
 * A PATH is written as the payload is: `data.customer.email`, `answers[0].text`, `fields[type=INPUT_EMAIL].value`
 * (the first item of a list whose `type` is that; on an object, a condition: `data[direction=inbound].from_number`),
 * `items[].email` (the first item that has one). In a condition, `null` fits a value that is null or absent
 * (`data[answered_at=null].status`) and `@path` is the value at that path of the whole event
 * (`message.contact[user_id=@message.from.id].phone_number`). ` | ` tries the
 * next path when one finds nothing; ` + ` joins pieces with a space; `"words"` is said as written:
 * `data.first_name + data.last_name`, `"Call" + data.direction`.
 *
 * What is kept of a message is a GIST, its first words: the text itself never reaches the book.
 */
import { CHANNELS, isEmail } from "@gtmsync/rules";
import type { Channel } from "@gtmsync/rules";
import { momentOf, profileUrl } from "./types.ts";

/** The outcomes a pushed event may have: what they did, or what was done with them, as a fact. */
const LINE_OUTCOMES = ["replied", "sent", "booked", "talked", "no_answer"] as const;
export type LineOutcome = (typeof LINE_OUTCOMES)[number];
export type LineSpec = {
  channel: Channel;
  outcome: LineOutcome;
  /** The line's first words: "Booked a meeting", "Form submitted". */
  says: string;
  /** The signal this event also is (`call_booked`, `payment`): any kind is kept; one of the rulebook also moves their standing. */
  signal?: string;
  /** Whose act the event is, when the outcome does not say it (a call they made, a meeting they joined): `them` or `us`. */
  from?: "them" | "us";
};

/**
 * A line a channel wrote, read back with the channel's mapping (then its ready mapping, which may say more than the
 * one saved before it did): whose act it was: what the longest matching kind says, else its outcome (they replied,
 * they booked; the rest is ours). The line starts with its kind's `says`, and the kind is where the payload's
 * direction was read (`kind: "event + data.direction"`).
 */
export function pushedFrom(mappings: (Mapping | null | undefined)[], line: { outcome: string; note: string | null }): "them" | "us" {
  const specs = mappings.flatMap((m) => Object.values(m?.lines ?? {})).filter((s): s is LineSpec => s !== null && s.outcome === line.outcome && (line.note ?? "").startsWith(s.says)).sort((a, b) => b.says.length - a.says.length);
  return specs.find((s) => s.from)?.from ?? (line.outcome === "replied" || line.outcome === "booked" ? "them" : "us");
}

const PATH_FIELDS = ["email", "phone", "linkedin", "handle", "name", "at", "kind", "text", "subject", "externalId", "account"] as const;
type PathField = (typeof PATH_FIELDS)[number];
export type Mapping = Partial<Record<PathField, string>> & {
  /** The list of events when one request carries several: a path to it, or `.` when the body itself is the list. */
  each?: string;
  /** What each kind of event is in the book; `*` is every other kind; `null` leaves a kind out. None: every event is `chat replied`. */
  lines?: Record<string, LineSpec | null>;
  /**
   * Whose each account of ours is, when the tool serves several (`account`: the path to the account the event came
   * through, a LinkedIn account's id, a mailbox, a line): its value, then the member's key. An event of an account
   * named here is that member's line; any other is the workspace's own.
   */
  owners?: Record<string, string>;
};

/** What a mapping read in one event. `ids` are exact keys; `handle` is the tool's own id of them, said with the channel. */
export type Mapped = {
  externalId: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  handle: string | null;
  name: string | null;
  at: string | null;
  kind: string | null;
  /** The account of ours the event came through, and the member the mapping says it is (`owners`). */
  account: string | null;
  owner: string | null;
  /** The line the book would keep, or null when the mapping leaves this kind out. */
  line: (LineSpec & { note: string }) | null;
};

const GIST_WORDS = 12;
const SUBJECT_MAX = 90;
const VALUE_MAX = 300;

const scalar = (v: unknown): string | null => (typeof v === "string" ? v.trim() || null : typeof v === "number" && Number.isFinite(v) ? String(v) : typeof v === "boolean" ? String(v) : null);

type Step = { key: string } | { index: number } | { where: [string, string] } | { any: true };

/** `a.b[0].c[k=v].d[]` as steps; null when it is not a path. */
function stepsOf(path: string): Step[] | null {
  const steps: Step[] = [];
  const re = /\.?([^.[\]]+)|\[(\d+)\]|\[([^=\]]+)=([^\]]*)\]|\[\]/y;
  let at = 0;
  while (at < path.length) {
    re.lastIndex = at;
    const m = re.exec(path);
    if (!m) return null;
    if (m[1] !== undefined) steps.push({ key: m[1] });
    else if (m[2] !== undefined) steps.push({ index: Number(m[2]) });
    else if (m[3] !== undefined) steps.push({ where: [m[3], m[4]!] });
    else steps.push({ any: true });
    at = re.lastIndex;
  }
  return steps;
}

function walk(value: unknown, steps: Step[], root: unknown, i = 0): unknown {
  if (i === steps.length) return value;
  if (value === null || value === undefined) return undefined;
  const step = steps[i]!;
  if ("key" in step) return typeof value === "object" && !Array.isArray(value) ? walk((value as Record<string, unknown>)[step.key], steps, root, i + 1) : undefined;
  const fits = (item: unknown, [key, want]: [string, string]) =>
    (scalar(walk(item, stepsOf(key) ?? [], root)) ?? "null") === (want.startsWith("@") ? scalar(walk(root, stepsOf(want.slice(1)) ?? [], root)) : want);
  // On an object, `[k=v]` is a condition: the object itself when it fits (`data[direction=inbound].from_number`).
  if (!Array.isArray(value)) return "where" in step && typeof value === "object" && fits(value, step.where) ? walk(value, steps, root, i + 1) : undefined;
  if ("index" in step) return walk(value[step.index], steps, root, i + 1);
  for (const item of value) {
    if ("where" in step && !fits(item, step.where)) continue;
    const found = walk(item, steps, root, i + 1);
    if (found !== undefined && found !== null && found !== "") return found;
  }
  return undefined;
}

/** What one path finds in a payload, as it is there (a list, an object, a value); undefined for nothing. `.` is the payload. */
export function at(payload: unknown, path: string): unknown {
  const p = path.trim();
  if (p === ".") return payload;
  const steps = stepsOf(p);
  return steps ? walk(payload, steps, payload) : undefined;
}

/**
 * A request's JSON, with an integer too big for a number kept as its digits (Ringover's `call_id` is a uint64): read
 * as a number, two different ids would be one and the second event dropped as a repeat.
 */
export function parseJson(text: string): unknown {
  // The text is rewritten, never a reviver's `context.source`: Next replaces `JSON.parse` and drops it. A string is
  // matched whole, so digits inside one are left alone; one that never closes is taken to the end, or every quote after
  // it would be tried against the rest of the text again (half a megabyte took a minute).
  return JSON.parse(/\d{16}/.test(text) ? text.replace(/"[^"\\]*(?:\\[\s\S][^"\\]*)*"?|(?<![\w.+-])-?\d{16,}(?![\d.eE])/g, (m) => (m[0] === '"' || Number.isSafeInteger(Number(m)) ? m : `"${m}"`)) : text);
}

/** What a path expression says of a payload, as one line of text; null for nothing. */
export function read(payload: unknown, expression: string | undefined): string | null {
  if (!expression?.trim()) return null;
  for (const alternative of expression.split(" | ")) {
    const pieces = alternative.split(" + ").map((piece) => {
      const p = piece.trim();
      const said = /^"(.*)"$/.exec(p);
      return said ? { said: said[1]! } : { found: scalar(at(payload, p)) };
    });
    // Words alone are an answer; words beside paths that found nothing are not.
    if (pieces.some((p) => "found" in p) && !pieces.some((p) => "found" in p && p.found)) continue;
    const line = pieces.map((p) => ("said" in p ? p.said : p.found)).filter(Boolean).join(" ").trim();
    if (line) return line.slice(0, 4000);
  }
  return null;
}

/** Text as words: tags and entities out, whitespace as one space. */
const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_, e: string) => ({ nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[e]!).replace(/\s+/g, " ").trim();

/** The first words of what was written. */
export function gistOf(text: string | null): string | null {
  const words = text ? plain(text).split(" ").filter(Boolean) : [];
  return words.length ? `"${words.slice(0, GIST_WORDS).join(" ")}${words.length > GIST_WORDS ? "…" : ""}"` : null;
}

/** An event no line of the mapping names: something that happened in that tool, said with the tool's own name. */
const defaultLine = (door: string, kind: string | null): LineSpec => ({ channel: "event", outcome: "replied", says: `${door}${kind ? ` ${kind}` : ""}` });

/** The events of one request: the list `each` names, else the body alone. */
export function eventsOf(body: unknown, mapping: Pick<Mapping, "each"> | null): unknown[] {
  if (mapping?.each) {
    const list = at(body, mapping.each);
    return Array.isArray(list) ? list : [];
  }
  return Array.isArray(body) ? body : [body];
}

/** One event as the mapping reads it. Pure. */
export function mapEvent(event: unknown, mapping: Mapping, door: string): Mapped {
  const get = (f: PathField) => read(event, mapping[f]);
  const email = get("email")?.toLowerCase() ?? null;
  const kind = get("kind")?.slice(0, 120) ?? null;
  const lines = mapping.lines;
  // The sender writes the kind: `constructor` is not a line of the mapping because every object has one.
  const listed = kind !== null && lines && Object.hasOwn(lines, kind) ? kind : lines && Object.hasOwn(lines, "*") ? "*" : null;
  const spec = listed === null ? defaultLine(door, kind) : lines![listed]!;
  const subject = get("subject");
  const gist = gistOf(get("text"));
  const account = get("account")?.slice(0, 120) ?? null;
  return {
    externalId: get("externalId")?.slice(0, 200) ?? null,
    email: email && isEmail(email) ? email : null,
    phone: get("phone")?.slice(0, 40) ?? null,
    linkedin: profileUrl(get("linkedin")),
    handle: get("handle")?.slice(0, 120) ?? null,
    name: get("name")?.slice(0, VALUE_MAX) ?? null,
    at: momentOf(get("at")),
    kind,
    account,
    owner: (account !== null && Object.hasOwn(mapping.owners ?? {}, account) ? mapping.owners![account] : null) ?? null,
    line: spec ? { ...spec, note: `${spec.says}${subject ? ` (${plain(subject).slice(0, SUBJECT_MAX)})` : ""}${gist ? `: ${gist}` : ""}` } : null,
  };
}

/** A mapping as a workspace may save it, or what is wrong with it in one sentence. */
export function mappingOf(given: unknown): Mapping | string {
  if (typeof given !== "object" || given === null || Array.isArray(given)) return "A mapping is an object of paths: { \"email\": \"data.email\", \"at\": \"created_at\", … }.";
  const g = given as Record<string, unknown>;
  const out: Mapping = {};
  for (const [k, v] of Object.entries(g)) {
    if (k === "lines" || k === "owners") continue;
    if (k !== "each" && !(PATH_FIELDS as readonly string[]).includes(k)) return `No field \`${k}\` in a mapping: ${PATH_FIELDS.join(", ")}, each, lines, owners.`;
    if (typeof v !== "string" || !v.trim() || v.length > 400) return `\`${k}\` is a path of at most 400 characters.`;
    for (const piece of v.split(" | ").flatMap((a) => a.split(" + "))) if (!/^".*"$/.test(piece.trim()) && piece.trim() !== "." && !stepsOf(piece.trim())?.length) return `\`${k}\`: \`${piece.trim()}\` is not a path (written as the payload is: \`data.customer.email\`, \`answers[0].text\`, \`fields[type=email].value\`).`;
    out[k as PathField | "each"] = v.trim();
  }
  if (!out.email && !out.phone && !out.linkedin && !out.handle) return "A mapping says who: give a path for `email`, `phone`, `linkedin` or `handle`.";
  if (g.lines !== undefined) {
    if (typeof g.lines !== "object" || g.lines === null || Array.isArray(g.lines)) return "`lines` is an object: the event's kind, then { channel, outcome, says }.";
    const lines: Record<string, LineSpec | null> = {};
    for (const [kind, spec] of Object.entries(g.lines as Record<string, unknown>)) {
      if (spec === null) { lines[kind] = null; continue; }
      const s = spec as Partial<LineSpec>;
      if (typeof spec !== "object" || !(CHANNELS as readonly string[]).includes(s.channel as string)) return `\`lines.${kind}.channel\` is one of ${CHANNELS.join(", ")}.`;
      if (!(LINE_OUTCOMES as readonly string[]).includes(s.outcome as string)) return `\`lines.${kind}.outcome\` is one of ${LINE_OUTCOMES.join(", ")}.`;
      if (typeof s.says !== "string" || !s.says.trim() || s.says.length > 80) return `\`lines.${kind}.says\` is the line's first words, at most 80 characters.`;
      if (s.signal !== undefined && (typeof s.signal !== "string" || !/^[a-z_]{2,40}$/.test(s.signal))) return `\`lines.${kind}.signal\` is a signal kind of the rulebook.`;
      if (s.from !== undefined && s.from !== "them" && s.from !== "us") return `\`lines.${kind}.from\` is \`them\` or \`us\`: whose act the event is.`;
      lines[kind] = { channel: s.channel!, outcome: s.outcome!, says: s.says.trim(), ...(s.signal ? { signal: s.signal } : {}), ...(s.from ? { from: s.from } : {}) };
    }
    if (Object.keys(lines).length > 60) return "`lines` holds at most 60 kinds.";
    out.lines = lines;
  }
  if (g.owners !== undefined) {
    const owners = Object.entries(typeof g.owners === "object" && g.owners !== null && !Array.isArray(g.owners) ? g.owners : { "": null });
    if (!out.account || owners.length > 40 || owners.some(([id, member]) => !id || id.length > 120 || typeof member !== "string" || !/^[a-z0-9_-]{1,40}$/.test(member))) return "`owners` goes with `account` (the path to the account of yours an event came through): each account's value, then the key of the member whose account it is.";
    out.owners = Object.fromEntries(owners) as Record<string, string>;
  }
  return out;
}

/** A door's name: lower case letters, digits and dashes. */
export const DOOR_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
