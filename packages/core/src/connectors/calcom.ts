/**
 * CAL.COM'S PUSH (`POST /in/<workspace>/<source>`, a source of type `calcom` with `webhook: true`): the account's
 * webhook calls the book when a booking is made, cancelled or moved. Each request is signed with the source's secret
 * (its `tokenEnv`): `X-Cal-Signature-256` is the hex HMAC-SHA256 of the body. The body is
 * `{ triggerEvent, createdAt, payload: { uid, type, title, startTime, organizer, attendees, rescheduleUid?, … } }`;
 * `PING` is the address's test.
 *
 * A booking is the line the founder's kit writes when it reads the bookings itself (`kit/collect.cjs`): the same
 * `calcom:<booking uid>` and the same words, so whichever comes first is the one line. A booking is on its outside
 * guest, somebody the book holds by that exact address; a cancellation is a line of what happened on the booking,
 * never a refusal and never a change of plan.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Push } from "../book/push.ts";
import type { Connector, SourceConfig } from "./types.ts";

/** Source options: `tokenEnv` (the signing secret), `owner` (whose cal.com it is), `exclude` (words of an event type or a title left out, any case). Pushed only. */
export const calcom = (s: SourceConfig): Connector => ({ name: s.name ?? "calcom", pull: async () => ({ cursor: null }) });

/** True when the signature is the body's HMAC under the secret. */
export function calSigned(secret: string, signature: string | null, body: string): boolean {
  const expected = Buffer.from(createHmac("sha256", secret).update(body).digest("hex"));
  const got = Buffer.from(signature ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

type Person = { email?: unknown; name?: unknown };
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * Pure: one pushed booking event as what the book keeps. Made: `meeting booked` "Booked: <day hour> <timezone> with
 * <host> (<event type>, cal.com booking <uid>)" and the signal `call_booked`. Cancelled: `meeting replied`
 * "Cancelled: the meeting of …" (`calcom:<uid>:cancelled`). Moved: the new booking as made, and the old one's line
 * "Rescheduled: …" in place of its cancellation. Null for the test, an excluded booking or one without a guest.
 */
export function calcomPush(body: unknown, o: { timezone: string; exclude: string[] }): Push | null {
  const b = (body ?? {}) as { triggerEvent?: unknown; createdAt?: unknown; payload?: Record<string, unknown> };
  const p = b.payload ?? {};
  const uid = text(p.uid);
  const start = text(p.startTime);
  if (!uid || !start || Number.isNaN(Date.parse(start))) return null;
  const slug = text(p.type);
  const about = `${text(p.title) ?? ""} ${slug ?? ""}`.toLowerCase();
  if (o.exclude.some((w) => about.includes(w.toLowerCase()))) return null;
  const host = (p.organizer ?? {}) as Person;
  const hostEmail = text(host.email)?.toLowerCase();
  const refs = ((p.attendees ?? []) as Person[]).map((a) => text(a.email)?.toLowerCase()).filter((e): e is string => !!e && e !== hostEmail);
  if (!refs.length) return null;
  const at = text(b.createdAt) && !Number.isNaN(Date.parse(String(b.createdAt))) ? new Date(String(b.createdAt)).toISOString() : new Date().toISOString();
  const local = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: o.timezone }).slice(0, 16);
  const what = `${local(start)} ${o.timezone} with ${text(host.name)?.split(" ")[0] ?? "the host"} (${slug ?? "a meeting"}, cal.com booking ${uid})`;
  const name = text(((p.attendees ?? []) as Person[]).find((a) => text(a.email)?.toLowerCase() === refs[0])?.name);
  const booked = { done: [{ channel: "meeting" as const, outcome: "booked" as const, note: `Booked: ${what}`, at, externalId: `calcom:${uid}` }], signal: { kind: "call_booked", at, detail: `Booked ${what}`, externalId: `calcom:${uid}` } };
  if (b.triggerEvent === "BOOKING_CREATED") return { id: uid, refs, name, ...booked };
  if (b.triggerEvent === "BOOKING_CANCELLED") return { id: uid, refs, name, done: [{ channel: "meeting", outcome: "replied", note: `Cancelled: the meeting of ${what}`, at, externalId: `calcom:${uid}:cancelled` }] };
  if (b.triggerEvent === "BOOKING_RESCHEDULED") {
    const old = text(p.rescheduleUid);
    const was = text(p.rescheduleStartTime);
    const moved = old ? [{ channel: "meeting" as const, outcome: "replied" as const, note: `Rescheduled: the meeting${was && !Number.isNaN(Date.parse(was)) ? ` of ${local(was)}` : ""} (cal.com booking ${old}) moved to ${what}`, at, externalId: `calcom:${old}:cancelled` }] : [];
    return { id: uid, refs, name, done: [...moved, ...booked.done], signal: booked.signal };
  }
  return null;
}
