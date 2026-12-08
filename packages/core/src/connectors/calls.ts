import { getJson, tokenOf } from "./types.ts";
import type { Connector, SourceConfig } from "./types.ts";

/**
 * Source options: `tokenEnv`, `owner` (the member whose calls they are). Pushed (`webhook: true`, `POST /in/…`): `tokenEnv`
 * is the secret the recorder sends as its bearer, and no pass reads it. `provider: "earline"`: each pass reads `location`,
 * Earline's finished calls (`GET …/api/calls/recorded?since=`), with a key that reads calls as `tokenEnv`; the cursor is
 * the end of the last call read (read again next pass, it is the same call and the same line).
 */
export const calls = (s: SourceConfig): Connector => {
  const name = s.name ?? "calls";
  return {
    name,
    pull: async ({ cursor, env }) => {
      if (s.provider !== "earline") return { cursor: null };
      const url = new URL(s.location ?? "");
      if (cursor) url.searchParams.set("since", cursor);
      const got = await getJson<{ calls?: unknown[] }>(url, tokenOf(env, s.tokenEnv, name));
      const read = (got.calls ?? []).map(earlineCall).filter((c) => c !== null);
      return { calls: read, cursor: read.at(-1)?.at ?? null };
    },
  };
};

/**
 * A CALL A RECORDER PUSHES (`POST /in/<workspace>/<source>`, `core/book/calls.ts`): the whole call, kept as the
 * evidence of its line. `id` is the recorder's own; `participants` are who took part, matched by email and phone.
 *
 *   { "calls": [{ "id", "at", "durationS", "answered", "title", "summary", "transcript", "recording", "failed", "by", "participants": [{ "name", "email", "phone" }] }] }
 */
export type PushedCall = {
  id: string;
  at: string;
  durationS: number | null;
  answered: boolean;
  /** The recorder failed to record it: nobody knows whether anybody talked. */
  failed: boolean;
  title: string | null;
  summary: string | null;
  transcript: string | null;
  recording: string | null;
  by: string | null;
  participants: { name?: string | null; email?: string | null; phone?: string | null }[];
};

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Pure: a call in the book's own shape, read defensively; null when it has no id or no moment. */
export function pushedCall(raw: unknown): PushedCall | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = str(typeof o.id === "number" ? String(o.id) : o.id);
  const at = typeof o.at === "string" && !Number.isNaN(Date.parse(o.at)) ? new Date(o.at).toISOString() : null;
  if (!id || !at) return null;
  const participants = (Array.isArray(o.participants) ? o.participants : []).flatMap((p) => {
    if (!p || typeof p !== "object") return [];
    const q = p as Record<string, unknown>;
    const one = { name: str(q.name), email: str(q.email)?.toLowerCase() ?? null, phone: str(q.phone) };
    return one.name || one.email || one.phone ? [one] : [];
  });
  const transcript = str(o.transcript);
  const durationS = typeof o.durationS === "number" && Number.isFinite(o.durationS) && o.durationS >= 0 ? Math.round(o.durationS) : null;
  return { id, at, durationS, answered: typeof o.answered === "boolean" ? o.answered : Boolean(transcript), failed: o.failed === true, title: str(o.title), summary: str(o.summary), transcript, recording: /^https:\/\//i.test(str(o.recording) ?? "") ? str(o.recording) : null, by: str(o.by)?.toLowerCase() ?? null, participants };
}

/**
 * Pure: one call of Earline's feed (`{ id, at, number, answered, summary, by, contactName, durationSec, page }`, `at` its
 * end). The one it was with is the number dialled, never the name typed: Earline leaves out calls to the account's own
 * numbers, and a number the book does not hold matches nobody.
 */
export function earlineCall(raw: unknown): PushedCall | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  return pushedCall({ id: o.id, at: o.at, durationS: o.durationSec, answered: o.answered === true, title: o.contactName, summary: o.summary, recording: o.page, by: o.by, participants: [{ name: o.contactName, phone: o.number }] });
}

/**
 * Pure: what UpMeet's webhook brings, once the meeting is read back with the account's token (the product's
 * own backend does it): `{ meeting, attendees, speakers, transcript }`, `meeting` as `GET /meetings/{id}`
 * answers it, `attendees` and `speakers` as `GET /meetings/{id}/attendees` and `/speakers`, `transcript` the
 * transcription's text. A speaker is only a name: one no attendee has, and not the recorder's own, is kept as such. A meeting
 * not finished yet is no call (null); a failed one is kept, `failed`: a recording that failed says nothing of who talked. The recording stays at UpMeet: its
 * address is the meeting's page there.
 */
export function upmeetCall(body: unknown): PushedCall | null {
  const b = (body ?? {}) as { meeting?: Record<string, unknown>; attendees?: unknown; speakers?: unknown; transcript?: unknown };
  const m = b.meeting;
  if (!m || typeof m !== "object" || (typeof m.id !== "number" && typeof m.id !== "string")) return null;
  if (m.status !== "finished" && m.status !== "failed") return null;
  const summary = (m.summary as { text?: unknown } | null | undefined)?.text;
  const user = (m.user ?? {}) as Record<string, unknown>;
  const transcript = m.status === "finished" ? str(b.transcript) : null;
  const attendees = (Array.isArray(b.attendees) ? b.attendees : []).map((a: { name?: unknown; emailAddress?: unknown }) => ({ name: a?.name, email: a?.emailAddress }));
  const own = [user.firstName, user.lastName].map(str).filter(Boolean).join(" ").toLowerCase();
  const named = new Set(attendees.map((a) => str(a.name)?.toLowerCase()));
  const speakers = (Array.isArray(b.speakers) ? b.speakers : []).flatMap((sp: { name?: unknown }) => {
    const name = str(sp?.name);
    return name && !named.has(name.toLowerCase()) && !(own && name.toLowerCase().startsWith(own)) ? [{ name }] : [];
  });
  return pushedCall({
    id: `upmeet:${m.id}`,
    at: m.actuallyStartedAt ?? m.joinedAt ?? m.createdAt,
    durationS: (m.statistics as { duration?: unknown } | undefined)?.duration ?? null,
    answered: Boolean(transcript),
    failed: m.status === "failed",
    title: m.name,
    summary: m.status === "finished" ? summary : null,
    transcript,
    recording: `https://app.upmeet.ai/meetings/${m.id}`,
    by: user.email,
    participants: [...attendees, ...speakers],
  });
}
