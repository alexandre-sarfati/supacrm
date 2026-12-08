/**
 * RECORDED CALLS A RECORDER PUSHES (`POST /in/<workspace>/<source>`, a source of type `calls` with `webhook: true`) OR A
 * PASS FETCHES (`provider: "earline"`). A call attaches to a person ONLY by an exact participant key: an email or a phone
 * the book holds for them (`Store.findPerson`), never a name, a title or a first name. Matching nobody of the book, it is
 * not kept at all: no stranger, no line, no transcript (a recorder hears private calls too). A call among the team alone
 * matches nobody, so it is never kept; neither is a recording that failed, nor a group call (more than `GROUP_OUTSIDERS`
 * from outside the team: a webinar, a weekly session). A call kept is kept whole (`call`: when, how long, the title, the
 * summary, the transcript, the recording's address, who took part), the evidence of its lines, never shown in a list:
 * `call talked` with the summary's gist and the length, or `call no_answer` when nobody talked, on each person matched;
 * a member of the team is never the one the call was with. The same call twice is one call and one line.
 */
import type { PushedCall } from "../connectors/calls.ts";
import type { Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { log } from "./log.ts";

/** How long the line's words may run: a gist, the transcript stays in the call. */
const GIST_CHARS = 200;

/**
 * The summary's gist: the first sentence of its first real paragraph (a recorder's summary opens with headings,
 * a date, "Meeting report"), markdown taken off; null when it says nothing.
 */
export function callGist(summary: string | null): string | null {
  // A heading is the recorder's own title ("# Meeting report – 7 Dec"), never what was said.
  const lines = (summary ?? "").split("\n").filter((l) => !/^\s*#/.test(l)).map((l) => l.replace(/^[\s>*\-–•\d.)]+/, "").replace(/[*_`]+/g, "").trim());
  const first = lines.find((l) => l.length >= 40 && !/^(date|participants?|attendees?)\b/i.test(l));
  if (!first) return null;
  const sentence = /^.+?[.!?](?=\s|$)/.exec(first)?.[0] ?? first;
  return sentence.length > GIST_CHARS ? `${sentence.slice(0, GIST_CHARS - 1).trimEnd()}…` : sentence.replace(/[.!?]$/, "");
}

/** The line's words: what was said, then how long. */
export function callNote(c: Pick<PushedCall, "summary" | "title" | "durationS">): string | null {
  const said = callGist(c.summary) ?? c.title?.replace(/\s+/g, " ").trim().slice(0, GIST_CHARS) ?? null;
  const long = c.durationS ? `${Math.max(1, Math.round(c.durationS / 60))} min` : null;
  return said && long ? `${said} (${long})` : (said ?? long);
}

/** More people from outside the team than this, and a call is a group's, not a conversation with someone. */
const GROUP_OUTSIDERS = 3;

const teamOf = (cfg: Config) => new Set(cfg.owners.flatMap((o) => o.emails.map((e) => e.toLowerCase())));

/** A call kept nowhere whoever took part: its recording failed, or it was a group's (more outsiders than `GROUP_OUTSIDERS`, the team's names left out). */
function lineless(cfg: Config, c: Pick<PushedCall, "failed" | "participants">): boolean {
  if (c.failed) return true;
  const team = teamOf(cfg);
  const names = new Set(cfg.owners.map((o) => o.name.toLowerCase()));
  return c.participants.filter((p) => !(p.email && team.has(p.email.toLowerCase())) && !(!p.email && p.name && names.has(p.name.toLowerCase()))).length > GROUP_OUTSIDERS;
}

/** Pure: the exact keys a participant brings, an email or a phone, a team member's none; a name alone brings nothing. */
function participantKeys(cfg: Config, participants: PushedCall["participants"]): { ref: string; phone: string | null }[] {
  const team = teamOf(cfg);
  return participants.flatMap((p) => (p.email && team.has(p.email.toLowerCase()) ? [] : [p.email, p.phone].flatMap((ref) => (ref ? [{ ref, phone: p.phone ?? null }] : []))));
}

type TakenCall = { id: string; kept: boolean; new: boolean; people: string[]; refused?: string[] };

/** Every call read, matched by its participants' exact keys, then kept with its lines or dropped; one transaction a call. */
export async function takeCalls(store: Store, cfg: Config, source: string, calls: readonly PushedCall[], now: Date, sourceOwner?: string): Promise<TakenCall[]> {
  const actor = `connector:${source}`;
  const out: TakenCall[] = [];
  for (const c of calls) {
    const externalId = `call:${c.id}`;
    out.push(
      await store.tx(async () => {
        const people = new Map<string, string | null>();
        for (const { ref, phone } of lineless(cfg, c) ? [] : participantKeys(cfg, c.participants)) {
          const key = await store.findPerson(ref);
          if (key && !people.has(key)) people.set(key, phone);
        }
        // Whose call: the recorder's account by its email, else the member the source names (`owner`).
        const owner = (c.by ? cfg.owners.find((o) => o.emails.some((e) => e.toLowerCase() === c.by))?.key : undefined) ?? cfg.owners.find((o) => o.key === sourceOwner)?.key;
        const note = c.answered ? callNote(c) : null;
        const lined: string[] = [];
        const refused: string[] = [];
        for (const [person, phone] of people) {
          const res = (await log(store, cfg, {
            person,
            done: { channel: "call", outcome: c.answered ? "talked" : "no_answer", ...(note ? { note } : {}), at: c.at, ...(owner ? { owner } : {}), externalId },
            ...(phone ? { contact: [{ kind: "phone" as const, value: phone, source, seenAt: c.at, externalId, confidence: "sure" as const }] } : {}),
          }, owner ? actor : cfg.actor, now)) as { ok: boolean; message?: string };
          if (res.ok) lined.push(person);
          else refused.push(`${person}: ${res.message ?? "refused"}`);
        }
        // Kept only behind a line: a call no line names is nobody's evidence.
        const fresh = lined.length ? await store.saveCall({ source, externalId, at: c.at, durationS: c.durationS, answered: c.answered, title: c.title, summary: c.summary, transcript: c.transcript, recording: c.recording, participants: c.participants }, now.toISOString()) : false;
        return { id: c.id, kept: lined.length > 0, new: fresh, people: lined, ...(refused.length ? { refused } : {}) };
      }),
    );
  }
  return out;
}
