/**
 * A LINKEDIN ACCOUNT'S PUSH (`POST /in/<workspace>/<source>`, a source of type `linkedin` with `webhook: true`): the
 * outreach tool the account runs on calls the book when an invitation is accepted, a reply comes in or a message goes
 * out. Each request is signed by the Standard Webhooks scheme (`signed.ts`) with the source's
 * secret, its `tokenEnv`. The body is `{ id, type, timestamp, data }`.
 *
 * A person is named by LinkedIn's member id (`profileUrn`, `urn:li:fsd_profile:ACoA…`), which never changes, and by
 * their profile address, which can. No pass reads this source: the history of the account is read by the founder's
 * kit, and what is pushed between two reads is only a line on somebody the book already holds.
 */
import type { Push } from "../book/push.ts";
import type { Connector, SourceConfig } from "./types.ts";

const NOTE_CHARS = 300;

/** Source options: `tokenEnv` (the signing secret), `owner` (the member whose account it is). Pushed only: no pass reads it. */
export const linkedin = (s: SourceConfig): Connector => ({ name: s.name ?? "linkedin", pull: async () => ({ cursor: null }) });

/** LinkedIn's member id (`ACoA…`) as a profile address: the key a person is found by, whatever their address becomes. */
export function memberUrl(urn: string | null | undefined): string | null {
  const id = /(ACo[A-Za-z0-9_-]{10,})/.exec(urn ?? "")?.[1];
  return id ? `https://www.linkedin.com/in/${id}` : null;
}

/**
 * Pure: one pushed event as what the book keeps. `refs` are the person's handles, the member id first. A reply is
 * `done replied`, a message that went out `done sent` with its first words, an accepted invitation the signal
 * `invitation_accepted`; the event's own id makes each written once. Anything else (the test event) is null.
 */
export function linkedinPush(body: unknown): Push | null {
  const b = (body ?? {}) as { id?: unknown; type?: unknown; timestamp?: unknown; data?: Record<string, unknown> };
  const d = b.data ?? {};
  const c = (d.contact ?? {}) as { name?: unknown; linkedinUrl?: unknown; profileUrn?: unknown };
  if (typeof b.id !== "string" || !b.id) return null;
  const refs = [memberUrl(typeof c.profileUrn === "string" ? c.profileUrn : null), typeof c.linkedinUrl === "string" && /linkedin\.com\/in\//i.test(c.linkedinUrl) ? c.linkedinUrl : null].filter((r): r is string => r !== null);
  if (!refs.length) return null;
  const at = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : typeof b.timestamp === "string" ? new Date(b.timestamp).toISOString() : null);
  const externalId = `linkedin:${b.id}`;
  const base = { id: b.id, refs, name: typeof c.name === "string" ? c.name : null, linkedin: true as const };
  if (b.type === "reply.received") {
    const when = at(d.repliedAt);
    return when ? { ...base, done: [{ channel: "linkedin", outcome: "replied", at: when, externalId }] } : null;
  }
  if (b.type === "message.sent") {
    const when = at(d.sentAt);
    const text = typeof d.text === "string" ? d.text.replace(/\s+/g, " ").trim() : "";
    return when ? { ...base, done: [{ channel: "linkedin", outcome: "sent", ...(text ? { note: text.length > NOTE_CHARS ? `${text.slice(0, NOTE_CHARS - 1).trimEnd()}…` : text } : {}), at: when, externalId }] } : null;
  }
  if (b.type === "invitation.accepted") {
    const when = at(d.acceptedAt);
    return when ? { ...base, signal: { kind: "invitation_accepted", at: when, externalId } } : null;
  }
  return null;
}
