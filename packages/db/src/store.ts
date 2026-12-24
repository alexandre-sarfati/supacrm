import { randomBytes } from "node:crypto";
import type { Duplex } from "node:stream";
import pg from "pg";
import type { PoolClient } from "pg";
import { fence } from "@gtmsync/rules/fence";
import type { Feed, FeedPerson } from "@gtmsync/rules/feed";
import { nameKey, sameHuman } from "@gtmsync/rules/twin";
import { hashKey as sha } from "./accounts.ts";
import { reader, transaction } from "./pool.ts";
import type { Db } from "./pool.ts";
import { BOOK_TABLES } from "./schema.ts";

// THE BOOK OF ONE WORKSPACE, and the ONE place SQL is written for it (`schema.ts` holds the tables). A `Store` is
// made for a workspace and every statement below names it: nothing outside this file reads or writes a book table, so
// a row of another workspace is out of reach by construction. The assistant's own SELECT goes through another door
// (`query`), where the database itself hides the other workspaces.
//   record            what a source says of somebody today (a product account, a lead of a campaign): replaced at each read
//   person, alias     one row a human; several records are one person when they share an email or a LinkedIn address
//   signal, touch, brief, fact   THE LEDGER: what was seen and done. Append-only: a correction is a new row that
//                     supersedes the old one, nothing is updated or deleted. Every row is signed (`actor`) and idempotent (`key`).
// One `Store` serves one request, one call after the other: inside `tx` its statements share a connection.
const UNTRUSTED = ["record.data", "signal.detail", "touch.note", "brief.blocks", "fact.value", "contact.detail", "call.title", "call.summary", "call.transcript", "call.participants"];

/**
 * What the assistant's own SELECT may not name. The database is the wall (the reader's role and row-level security,
 * `schema.ts`); this keeps a statement off what that role still shares with every workspace: the server's own
 * catalogue functions and views (`pg_stat_activity` shows the SELECT another workspace is running, `pg_advisory_lock`
 * holds a lock for the session, `pg_sleep`), the settings, and the functions that run SQL given as text, by which any
 * of these could be named without being written. `U&` escapes write a name without its letters.
 */
const OFF_THE_BOOK = /pg_|set_config|current_setting|_to_xml|ts_stat|ts_rewrite|dblink|U&\s*["']/i;

export type RecordRow = { source: string; source_id: string; person: string; kind: "account" | "lead"; email: string | null; linkedin: string | null; account_ref: string | null; data: string; first_seen_at: string; updated_at: string };
type SignalRow = { seq: number; person: string; kind: string; source: string; at: string; count: number | null; detail: string | null; external_id: string; amount: string | null; currency: string | null };
export type TouchRow = { seq: number; key: string; person: string; play: string; channel: string; outcome: string; note: string | null; owner: string; actor: string; by: string; at: string; written_at: string | null; external_id: string | null; supersedes: number | null; removed: number; logged_at: string };
export type StoryRow = Pick<TouchRow, "seq" | "person" | "play" | "channel" | "outcome" | "note" | "owner" | "by" | "at" | "written_at" | "external_id">;
type BriefRow = { seq: number; person: string; blocks: string; actor: string; by: string; model: string | null; at: string };
/** The accented Latin letters a name is compared without, and what each one reads as. */
const ACCENTS = ["àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ", "aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY"] as const;
export type FactRow = { seq: number; person: string; field: string; value: string | null; source: string | null; actor: string; by: string; at: string };
export type ContactRow = { seq: number; person: string; kind: string; value: string; source: string; external_id: string; confidence: string; detail: string | null; seen_at: string; actor: string; by: string };
export type HistoryRow = { seq: number; person: string; channel: string; account: string; checkpoint: string; through: string; since: string | null; messages: number; logged_at: string };
export type HistoryInput = Omit<HistoryRow, "seq" | "logged_at"> & { actor: string; by: string };
/** A contact point as a source gives it (`core/book/contacts.ts` checks and normalizes it first). */
export type ContactInput = { person: string; kind: string; value: string; source: string; externalId: string; confidence: string; detail?: string | null; seenAt: string };
/** Who took part in a recorded call, as its recorder named them. */
type CallParticipant = { name?: string | null; email?: string | null; phone?: string | null };
/** A recorded call as its recorder gave it (`core/book/calls.ts`): the evidence behind the `call` line of the same `externalId`. */
type CallInput = { source: string; externalId: string; at: string; durationS: number | null; answered: boolean; title: string | null; summary: string | null; transcript: string | null; recording: string | null; participants: CallParticipant[] };
type CallRow = { external_id: string; transcript: string | null; recording: string | null };

/** A generic door of the workspace (`core/book/any.ts`): its mapping as saved, null while none is. */
export type ChannelRow = { name: string; preset: string | null; mapping: string | null; created_by: string; created_at: string; updated_at: string };
/** What arrived at a door and what became of it. */
export type InboxStatus = "landed" | "stranger" | "unmapped" | "skipped";
export type InboxRow = { seq: number; channel: string; external_id: string; received_at: string; status: InboxStatus; person: string | null; mapped: string | null; payload: string | null };

/** A lead as a source gives it: who they are in that source, and anything else it said. */
export type LeadInput = { source: string; sourceId: string; email?: string | null; linkedinUrl?: string | null; facts?: unknown; accountRef?: string | null; firstSeenAt?: string; updatedAt?: string; [field: string]: unknown };

const lower = (s: string | null | undefined) => s?.trim().toLowerCase() || null;
/** Countries whose national numbers start with a trunk 0 that E.164 drops: "06 12 34 56 78" in France is +33 6 12 34 56 78. */
const TRUNK_ZERO: Record<string, string> = { FR: "33", BE: "32", CH: "41", GB: "44", DE: "49", NL: "31", AT: "43" };

/**
 * A phone number as the book keeps it (E.164: `+` and 8 to 15 digits), from an international one (`+`, `00`) or, with
 * the person's `country`, a national one; null for anything else. No country code starts with 0, and the "(0)" people
 * write between the code and the number is not dialled.
 */
export function phoneOf(ref: unknown, country?: string | null): string | null {
  if (typeof ref !== "string" || /[a-z@]/i.test(ref)) return null;
  const s = ref.trim();
  let digits = (/^(\+|00)/.test(s) ? s.replace("(0)", "") : s).replace(/\D/g, "");
  if (!s.startsWith("+")) {
    const cc = country ? TRUNK_ZERO[country.toUpperCase()] : undefined;
    if (digits.startsWith("00")) digits = digits.slice(2);
    else if (cc && /^0\d{8,10}$/.test(digits)) digits = cc + digits.slice(1);
    else return null;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

/** The `/in/<slug>` of a LinkedIn profile address, lower case; null for anything else. */
export function linkedinSlug(ref: string | null | undefined): string | null {
  const m = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(ref ?? "");
  return m ? decodeURIComponent(m[1]!).toLowerCase() : null;
}

/** A list of the user's (no `steps`), or a campaign of an outside tool with its steps. */
export type ListInput = { id: string; name: string; source: string; status?: string | null; steps?: unknown[] | null };
/** Where somebody is in a list: waiting, being written to, or how it ended. */
export type ListState = "ready" | "sending" | "finished" | "replied" | "interested" | "no" | "bounced" | "unsubscribed" | "skipped";
/** Where a row of a list stands on its page: `known` when nobody wrote to them yet and they are already a person of the book. */
export type ListStanding = ListState | "known";
/** One human on one list. `state` is left out by a list of the user's: only a campaign says where they are. */
export type ListRowInput = { list: string; id: string; email?: string | null; linkedinUrl?: string | null; name?: string | null; role?: string | null; company?: string | null; country?: string | null; persona?: string | null; state?: ListState; step?: number | null; firstAt?: string | null; lastAt?: string | null; mailbox?: string | null; data?: Record<string, unknown> };
export type ListRow = { id: string; name: string; source: string; status: string | null; steps: string | null; created_at: string };
export type ListRowRow = { list: string; id: string; email: string | null; linkedin: string | null; name: string | null; role: string | null; company: string | null; country: string | null; persona: string | null; person: string | null; state: ListState; step: number | null; first_at: string | null; last_at: string | null; mailbox: string | null; data: string };
/** What narrows a list's rows; `null` leaves a part open, `""` means those with none. */
export type ListFilter = { states: readonly string[] | null; /** Facts the rows must hold, by key (`persona` and `country` are the columns); `""` asks for the rows that have none. */ facts: Record<string, string>; channel: string | null; reason: string | null; q: string; audit: string | null; email: string | null; source: string | null; site_fit: string | null; site_state: string | null; written: string | null; theme: string | null; /** Words dated from `from` (included) to `until` (excluded); `undated`: words with no date; `silent`: no words at all. */ fresh: { from: string | null; until: string | null; undated: boolean; silent: boolean } | null; /** Only the rows that know this: email, words, dated (a dated reason), sells, site, size. */ has: string | null; /** Only those who wait for our answer. */ waiting: boolean; /** Left out: who answered first, then the latest written to, then by rank. */ sort: "heat" | "next" | "rank" | "fit" | "latest" | null };
/** How many rows of a list share these values. */
export type ListFacet = { persona: string | null; country: string | null; group: string | null; channel: string | null; audit: string | null; email: string | null; source: string | null; /** What reading their website concluded, and whether it could be read. */ site_fit: string | null; site_state: string | null; written: string; reason: string | null; state: ListStanding; n: number; /** Of these `n`: with an address proven their own, and with LinkedIn but no address. */ safe: number; linkedin_only: number };
/** How a list's rows divide by what its report counts; `day` is the date of their words. */
export type ListProfile = { persona: string | null; country: string | null; group: string | null; email: string | null; audit: string | null; source: string | null; themes: string | null; day: string | null; words: boolean; hasEmail: boolean; dated: boolean; sells: boolean; site: boolean; size: boolean; /** Why set aside. */ aside: string | null; /** `quality` (0-100) by twenties, 0 to 4. */ quality: number | null; /** `missing`, as written: comma separated. */ missing: string | null; state: ListStanding; n: number };
export type PersonaRow = { id: string; name: string; data: string; updated_at: string; updated_by: string };

/** The play of the line a merge by hand leaves on the person who stays (`Store.merge`): a line of the ledger no rule reads. */
export const MERGE_PLAY = "merge";

/** The fact that holds the keys a person said are somebody else than this row, a space between two. */
export const APART_FIELD = "not_same_as";

/**
 * WHAT A MEMBER SAID IS PERSONAL (a friend, family): a human decision, never a guess. The fact holds the channels it
 * covers, a space between two, or `all` for the whole person; empty once lifted. The readers never read a covered
 * conversation, nothing collected from it is written, its lines were taken out of the story when it was said (superseded,
 * like any correction), and somebody wholly personal is on no short list and no board.
 */
export const PERSONAL_FIELD = "personal";
export const PERSONAL_ALL = "all";

type Raw = { raw: string };
const raw = (text: string): Raw => ({ raw: text });
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && "raw" in v;
/** A piece of a statement with values of its own, put into another where it is named. */
type Sql = { sql: TemplateStringsArray; values: unknown[] };
const sql = (parts: TemplateStringsArray, ...values: unknown[]): Sql => ({ sql: parts, values });
const isSql = (v: unknown): v is Sql => typeof v === "object" && v !== null && "sql" in v;
const RECORD = raw("source, source_id, person, kind, email, linkedin, account_ref, data::text AS data, first_seen_at, updated_at");
const BRIEF = raw("seq, person, blocks::text AS blocks, actor, by, model, at");
const TOUCH = raw("seq, key, person, play, channel, outcome, note, owner, actor, by, at, written_at, external_id, supersedes, removed, logged_at");
const STORY = raw("seq, person, play, channel, outcome, note, owner, by, at, written_at, external_id");
/** `json` and `jsonb` cells of the assistant's SELECT come as the text the source wrote, to be fenced whole. */
const AS_TEXT = { getTypeParser: (oid: number, format?: string) => (oid === 114 || oid === 3802 ? (v: string) => v : pg.types.getTypeParser(oid, format as "text")) } as pg.CustomTypesConfig;

// `unknown` is how a row says nobody could tell: every read takes it as no persona.
const PERSONA = raw("nullif(persona,'unknown')");
const LIST_ROW = raw("list, id, email, linkedin, name, role, company, country, nullif(persona,'unknown') AS persona, person, state, step, first_at, last_at, mailbox, data::text AS data");
// Who wrote to us (`data.answer`) has answered, whatever the list was told before.
const STANDING = raw("(CASE WHEN coalesce(data->>'answer','')<>'' AND state IN ('ready','sending','finished') THEN 'replied' WHEN state='ready' AND person IS NOT NULL THEN 'known' ELSE state END)");
const EMAIL = raw("nullif(data->>'email_check','')");
const AUDIT = raw("nullif(data->>'audit','')");
/** How they were found: the kind of search (`from`), else who or what led to them (`source`). */
const SOURCE = raw("coalesce(nullif(data->>'from',''), nullif(data->>'source',''))");
const QUALITY = raw("CASE WHEN data->>'quality' ~ '^[0-9]+([.][0-9]+)?$' THEN least(4, floor((data->>'quality')::numeric / 20))::int END");
const DAY = raw("substring(coalesce(data->>'quote_day', data->>'comment_day') from '^[0-9]{4}-[0-9]{2}-[0-9]{2}')");
const WORDS = raw("coalesce(data->>'quote', data->>'comment','')<>''");
/** The day of the latest dated reason to write to them (`triggers` [{what, day, link}]). */
const TRIGGER = raw("(SELECT max(t->>'day') FROM jsonb_array_elements(CASE WHEN jsonb_typeof(data->'triggers')='array' THEN data->'triggers' ELSE '[]'::jsonb END) t WHERE t->>'day' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}')");
const HAS_EMAIL = raw("coalesce(email,'')<>''");
/** An email written for the row, by whose the address is (`emailGate` of the lists view says the same of one row). */
const WRITTEN = raw("(CASE WHEN coalesce(data->>'email_text','')='' THEN 'none' WHEN data->>'email_at'='Their own business' THEN 'safe' WHEN data->>'email_at'='Another company' THEN 'other' ELSE 'unproven' END)");
const SELLS = raw("coalesce(data->>'sells','')<>''");
const SITE = raw("coalesce(data->>'site', data->>'companySite','')<>''");
const SIZE = raw("coalesce(data->>'size','')<>''");
const RANK = raw("CASE WHEN data->>'rank' ~ '^[0-9]+([.][0-9]+)?$' THEN (data->>'rank')::numeric END");
const FIT = raw("CASE WHEN data->>'fit' ~ '^[0-9]+([.][0-9]+)?$' THEN (data->>'fit')::numeric END");
/** The hottest first; rows that do not say, last. */
const HEAT = raw("array_position(ARRAY['Hot, 14 days','Warm, 60 days','Cold'], data->>'heat')");
const COMPLETE = raw("CASE WHEN data->>'complete' ~ '^[0-9]+([.][0-9]+)?$' THEN (data->>'complete')::numeric END");
/** What a row holds for the fact `f.key` of a filter. */
const HELD = raw("coalesce(CASE f.key WHEN 'persona' THEN nullif(persona,'unknown') WHEN 'country' THEN country ELSE data->>f.key END,'')");

/** What one SELECT of an assistant's may bring back from the database, in bytes. */
const SQL_BYTES = 4e6;
export class Store {
  private client: PoolClient | undefined;
  readonly db: Db;
  readonly workspace: string;

  /**
   * The member reading (their key), or null: a connector, a pass, a message to the whole team. It decides what is
   * shown of what a member marked personal (`book_sees_*`, `schema.ts`): null is shown nothing of it.
   */
  readonly viewer: string | null;

  constructor(db: Db, workspace: string, viewer: string | null = null) {
    this.db = db;
    this.workspace = workspace;
    this.viewer = viewer;
  }

  /** The same book as this member reads it; inside `tx`, on the same transaction. */
  as(viewer: string | null): Store {
    if (viewer === this.viewer) return this;
    const store = new Store(this.db, this.workspace, viewer);
    store.client = this.client;
    return store;
  }

  /** `AND` the rows of `alias` (a `table` row) this viewer may read: the database's own rule, which the reader's policies call too. */
  private open(table: "touch" | "brief" | "signal" | "contact" | "history" | "fact", alias: string): Sql {
    return sql`AND (${raw(`${alias}.person`)} NOT IN (SELECT m.person COLLATE "C" FROM book_marks(${this.workspace}) m) OR ${raw(`book_sees_${table}(${alias}`)}, ${this.viewer}::text))`;
  }

  /** As `open`, for the rows a mark reaches without naming their person: a recorded call, a list's row. */
  private reached(table: '"call"' | "list_row", alias: string): Sql {
    return sql`AND (NOT EXISTS (SELECT 1 FROM book_marks(${this.workspace})) OR ${raw(`book_sees_${table.replaceAll('"', "")}(${alias}`)}, ${this.viewer}::text))`;
  }

  /** As `open`, over an inbox row: one column of it, or nothing. */
  private shown(column: string): Sql {
    return sql`CASE WHEN NOT EXISTS (SELECT 1 FROM book_marks(${this.workspace})) OR book_sees_inbox(i, ${this.viewer}::text) THEN ${raw(column)} END`;
  }

  /** Of these members, the one whose hand wrote of this person first; null when none did. */
  async firstWriter(person: string, members: string[]): Promise<string | null> {
    return (await this.q<{ actor: string }>`SELECT actor FROM (
        SELECT actor, logged_at AS written, seq FROM touch WHERE workspace_id=${this.workspace} AND person=${person}
        UNION ALL SELECT actor, logged_at, seq FROM signal WHERE workspace_id=${this.workspace} AND person=${person}
        UNION ALL SELECT actor, at, seq FROM fact WHERE workspace_id=${this.workspace} AND person=${person}
        UNION ALL SELECT actor, logged_at, seq FROM contact WHERE workspace_id=${this.workspace} AND person=${person}
      ) w WHERE actor = ANY(${members}::text[]) ORDER BY written, seq LIMIT 1`)[0]?.actor ?? null;
  }

  /** One statement, its values bound in order. Every caller is in this file and names `this.workspace`. */
  private async q<T = Record<string, unknown>>(parts: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
    const params: unknown[] = [];
    const build = ({ sql: texts, values: held }: Sql): string =>
      texts.reduce((text, part, i) => {
        if (i >= held.length) return text + part;
        const v = held[i];
        return text + part + (isRaw(v) ? v.raw : isSql(v) ? build(v) : `$${params.push(v)}`);
      }, "");
    const text = build({ sql: parts, values });
    return (await (this.client ?? this.db.pool).query(text, params)).rows as T[];
  }

  /** Reads at once, each on its own connection of the pool; inside `tx`, where they share one, one after the other. */
  async together<T extends readonly unknown[]>(...reads: { [K in keyof T]: () => Promise<T[K]> }): Promise<T> {
    if (!this.client) return (await Promise.all(reads.map((read) => read()))) as unknown as T;
    const out: unknown[] = [];
    for (const read of reads) out.push(await read());
    return out as unknown as T;
  }

  async meta(key: string): Promise<string | null> {
    return (await this.q<{ value: string }>`SELECT value FROM meta WHERE workspace_id=${this.workspace} AND key=${key}`)[0]?.value ?? null;
  }

  async setMeta(key: string, value: string) {
    await this.q`INSERT INTO meta(workspace_id,key,value) VALUES(${this.workspace},${key},${value}) ON CONFLICT(workspace_id,key) DO UPDATE SET value=excluded.value`;
  }

  /** Written when nothing was held under this key: true when this call wrote it. */
  async claimMeta(key: string, value: string): Promise<boolean> {
    return (await this.q`INSERT INTO meta(workspace_id,key,value) VALUES(${this.workspace},${key},${value}) ON CONFLICT DO NOTHING RETURNING key`).length === 1;
  }

  async dropMeta(key: string) {
    await this.q`DELETE FROM meta WHERE workspace_id=${this.workspace} AND key=${key}`;
  }

  /** Every key that starts with `prefix` and holds a value below `before`. */
  async dropMetaBefore(prefix: string, before: string) {
    await this.q`DELETE FROM meta WHERE workspace_id=${this.workspace} AND starts_with(key, ${prefix}) AND value COLLATE "C" < ${before}`;
  }

  /**
   * One transaction; a write made inside another joins it. The workspace's writers come one after the other (a lock
   * held to the end of the transaction): two passes of one book never decide who somebody is at the same moment.
   */
  async tx<T>(run: () => Promise<T>): Promise<T> {
    if (this.client) return run();
    return transaction(this.db, async (c) => {
      this.client = c;
      try {
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`book:${this.workspace}`]);
        return await run();
      } finally {
        this.client = undefined;
      }
    });
  }

  /** Inside `tx`: what this store reads there is its own transaction's, not the book as everyone else sees it. */
  get inTx(): boolean {
    return this.client !== undefined;
  }

  /**
   * The books' revision: a number every statement that writes a table a book is read from moves (`book_changed`, a trigger:
   * no writer can forget it). One for every workspace; it moves before the write commits, so a book read at that moment
   * may be one write behind until the next revision.
   */
  async revision(): Promise<number> {
    return (await this.q<{ n: number }>`SELECT last_value AS n FROM book_rev`)[0]!.n;
  }

  // ---- people

  /** The one person behind a key, an address or a number (`whoHolds`); null when nobody holds it, or when several do: never a guess. */
  async findPerson(ref: string): Promise<string | null> {
    const held = await this.whoHolds(ref);
    return held.length === 1 ? held[0]! : null;
  }

  /** Who holds a key, an old key, an email, a LinkedIn address or a phone number: nobody, one person, or the several a shared number was seen on. An account's record wins over a lead's; a record's point said not theirs (`wrong`) finds nobody. */
  async whoHolds(ref: string): Promise<string[]> {
    const r = ref.trim();
    const w = this.workspace;
    const known = await this.q<{ person: string }>`SELECT person FROM (SELECT id AS person, 0 AS o FROM person WHERE workspace_id=${w} AND id=${r} UNION ALL SELECT person, 1 FROM alias WHERE workspace_id=${w} AND alias=${r}) x ORDER BY o LIMIT 1`;
    if (known[0]) return [known[0].person];
    if (r.startsWith("@")) return this.whoUses(r);
    const slug = linkedinSlug(r);
    const phone = !slug && !r.includes("@") && /^[+\d][\d .()-]{7,}$/.test(r) ? phoneOf(r.startsWith("+") || r.startsWith("00") ? r : `+${r}`) : null;
    const [kind, value] = slug ? ["linkedin", slug] : r.includes("@") ? ["email", r.toLowerCase()] : phone ? ["phone", phone] : [null, null];
    if (!kind) return [];
    const hit = await this.q<{ person: string }>`SELECT person FROM record r WHERE workspace_id=${w} AND ${raw(kind)}=${value} AND NOT EXISTS (SELECT 1 FROM contact x WHERE x.workspace_id=${w} AND x.person=r.person AND x.kind=${kind} AND x.value=r.${raw(kind)} AND x.confidence='wrong') ORDER BY kind='account' DESC, first_seen_at, seq LIMIT 1`;
    if (hit[0]) return [hit[0].person];
    // Else whoever a source saw it on (`contact`, sure or likely, not refused by a founder).
    const seen = await this.q<{ person: string }>`SELECT DISTINCT person FROM contact c WHERE workspace_id=${w} AND kind=${kind} AND value=${value} AND confidence IN ('sure','likely')
      AND NOT EXISTS (SELECT 1 FROM contact x WHERE x.workspace_id=c.workspace_id AND x.person=c.person AND x.kind=c.kind AND x.value=c.value AND x.confidence='wrong')`;
    return seen.map((s) => s.person);
  }

  /**
   * Who uses a handle, said as `@x` or bare: the id a channel knows them by (`slack:x`), or their LinkedIn profile's
   * name. The whole handle or nothing: never a part of one.
   */
  async whoUses(handle: string): Promise<string[]> {
    const h = handle.trim().replace(/^@/, "").toLowerCase();
    if (!/^[\p{L}\p{N}_.-]+$/u.test(h)) return [];
    const w = this.workspace;
    const rows = await this.q<{ person: string }>`
      SELECT person FROM alias WHERE workspace_id=${w} AND position(':' IN alias) > 0 AND lower(ltrim(substr(alias, position(':' IN alias) + 1), '@')) = ${h}
      UNION SELECT r.person FROM record r WHERE r.workspace_id=${w} AND lower(r.linkedin) = ${h}
        AND NOT EXISTS (SELECT 1 FROM contact x WHERE x.workspace_id=${w} AND x.person=r.person AND x.kind='linkedin' AND x.value=r.linkedin AND x.confidence='wrong')
      UNION SELECT c.person FROM contact c WHERE c.workspace_id=${w} AND c.kind='linkedin' AND lower(c.value) = ${h} AND c.confidence IN ('sure','likely')
        AND NOT EXISTS (SELECT 1 FROM contact x WHERE x.workspace_id=c.workspace_id AND x.person=c.person AND x.kind=c.kind AND x.value=c.value AND x.confidence='wrong')`;
    return rows.map((r) => r.person);
  }

  /** The person who holds this account of a product (the id its feed gives, which the product's own links carry); null when no feed named it. */
  async findAccount(id: string): Promise<string | null> {
    const rows = await this.q<{ person: string }>`SELECT person FROM record WHERE workspace_id=${this.workspace} AND kind='account' AND source_id=${id.trim()} ORDER BY first_seen_at, seq LIMIT 1`;
    return rows[0]?.person ?? null;
  }

  /** Every key and old key the book answers to → the person. */
  async keys(): Promise<Map<string, string>> {
    const rows = await this.q<{ k: string; person: string }>`SELECT alias AS k, person FROM alias WHERE workspace_id=${this.workspace} UNION ALL SELECT id, id FROM person WHERE workspace_id=${this.workspace}`;
    return new Map(rows.map((r) => [r.k, r.person]));
  }

  /**
   * A phone number learnt by hand about somebody. Whoever else holds it is the same person and the two become one
   * (an account's person stays); two accounts stay two people, as with an email. Returns the person's key after it.
   */
  async setPhone(person: string, ref: string): Promise<string | null> {
    const phone = phoneOf(ref);
    if (!phone) return null;
    return this.tx(async () => {
      const w = this.workspace;
      const account = async (p: string) => (await this.q`SELECT 1 FROM record WHERE workspace_id=${w} AND person=${p} AND kind='account' LIMIT 1`).length > 0;
      const other = (await this.q<{ person: string }>`SELECT person FROM record WHERE workspace_id=${w} AND phone=${phone} AND person<>${person} ORDER BY kind='account' DESC, first_seen_at, seq LIMIT 1`)[0]?.person;
      let keep = person;
      if (other && !((await account(person)) && (await account(other)))) {
        const stays = (await account(other)) ? other : person;
        if (await this.join(stays, stays === person ? other : person, "both hold the same phone number", new Date().toISOString())) keep = stays;
      }
      await this.q`UPDATE record SET phone=${phone} WHERE workspace_id=${w} AND person=${keep} AND phone IS NULL`;
      return keep;
    });
  }

  /**
   * How two rows the sources show to be one (a shared email, LinkedIn address or number) become one. Set by the book
   * (`core/book/log.ts`), which keeps what a bare move of the rows would lose.
   */
  static joiner: ((store: Store, into: string, from: string, because: string, now: Date) => Promise<unknown>) | null = null;

  private async join(into: string, from: string, because: string, nowIso: string): Promise<boolean> {
    // Two rows a member said are two people (`APART_FIELD`) stay two, whatever a source shows them to share. A key
    // named there may since have moved into another row, which carries the mark with it: keys are read through `alias`.
    const apart = (await Promise.all([this.newestFacts(into, raw("")), this.newestFacts(from, raw(""))])).map((facts) => facts.find((f) => f.field === APART_FIELD)?.value?.split(" ").filter(Boolean) ?? []);
    for (const [keys, other] of [[apart[0]!, from], [apart[1]!, into]] as const)
      if (keys.includes(other) || (keys.length && (await this.q`SELECT 1 FROM alias WHERE workspace_id=${this.workspace} AND alias = ANY(${keys}::text[]) AND person=${other} LIMIT 1`).length)) return false;
    await (Store.joiner ? Store.joiner(this, into, from, because, new Date(nowIso)) : this.mergePeople(from, into));
    return true;
  }

  private async addAlias(alias: string, person: string) {
    await this.q`INSERT INTO alias(workspace_id,alias,person) VALUES(${this.workspace},${alias},${person}) ON CONFLICT DO NOTHING`;
  }

  private async newPerson(id: string | undefined, nowIso: string): Promise<string> {
    const taken = id ? (await this.q`SELECT 1 FROM person WHERE workspace_id=${this.workspace} AND id=${id}`).length > 0 : true;
    const key = id && !taken ? id : `p_${randomBytes(6).toString("hex")}`;
    await this.q`INSERT INTO person(workspace_id,id,created_at) VALUES(${this.workspace},${key},${nowIso})`;
    return key;
  }

  /**
   * Everything of `from` becomes `into`'s: two records turned out to be one human. The old key stays an alias, and so
   * does every key that answered to it. A checkpoint both hold is one row.
   *
   * Where both say something of one fact, `into`'s stands (a photo beats `none`). The `APART_FIELD` lists are added
   * up, and so are the two personal marks of one member, written again under that member's own name: a merge lifts no
   * mark and gives nobody another's.
   */
  private async mergePeople(from: string, into: string) {
    if (from === into) return;
    const w = this.workspace;
    const [mine, theirs] = [await this.newestFacts(into, raw("")), await this.newestFacts(from, raw(""))];
    await this.q`DELETE FROM history h WHERE workspace_id=${w} AND person=${from} AND EXISTS (SELECT 1 FROM history x WHERE x.workspace_id=h.workspace_id AND x.person=${into} AND x.account=h.account AND x.checkpoint=h.checkpoint)`;
    for (const table of ["record", "signal", "touch", "brief", "fact", "alias", "contact", "history", "list_row"]) await this.q`UPDATE ${raw(table)} SET person=${into} WHERE workspace_id=${w} AND person=${from}`;
    await this.q`INSERT INTO alias(workspace_id,alias,person) VALUES(${w},${from},${into}) ON CONFLICT(workspace_id,alias) DO UPDATE SET person=excluded.person`;
    await this.q`DELETE FROM person WHERE workspace_id=${w} AND id=${from}`;
    // The newest row of a field is the one read: what stands is written again when the move left another on top.
    for (const other of theirs) {
      const own = mine.find((f) => f.field === other.field && (f.field !== PERSONAL_FIELD || f.actor === other.actor));
      if (!own) continue;
      const newest = own.seq > other.seq ? own : other;
      let stands = own.field === "avatar" && own.value === "none" ? other : own;
      if (own.field === PERSONAL_FIELD || own.field === APART_FIELD) {
        const words = [...new Set(`${own.value ?? ""} ${other.value ?? ""}`.split(" ").filter(Boolean))];
        stands = { ...newest, value: own.field === PERSONAL_FIELD && words.includes(PERSONAL_ALL) ? PERSONAL_ALL : words.join(" ") };
        if (own.field === PERSONAL_FIELD) stands.at = new Date().toISOString();
      }
      if (stands.value !== newest.value) await this.appendFact({ ...stands, person: into });
    }
  }

  /**
   * A MERGE BY HAND: `from` and `into` are one human, on a person's word (`core/book/log.ts`). Unlike the merges the
   * sources make, it holds for two accounts of one product too: both accounts stay, on one person, and each account's
   * record keeps its person at the next read of the feed (`saveFeed`, `upsertRecord`: the person a record already was).
   */
  async merge(from: string, into: string) {
    await this.tx(() => this.mergePeople(from, into));
  }

  /**
   * A PERSON FORGOTTEN, for good, on a member's own word (`core/book/log.ts`, `forget`): the person, every row any table
   * holds under them (their records, lines, reminder, signals, facts, briefs, ways to reach them, checkpoints, what a
   * channel pushed about them, every key that answered to them: each table with a `person` column, so a table added
   * later is emptied too), their photo, and the recorded calls only their lines name. One row is kept in `meta`:
   * when, which member, how many rows went. It names nobody. Answers the sources that still held them (a source
   * read again brings back what it still holds), or null when nobody is under that key.
   */
  async forget(person: string, actor: string, nowIso: string): Promise<{ rows: number; sources: string[] } | null> {
    const w = this.workspace;
    return this.tx(async () => {
      if (!(await this.q`SELECT 1 FROM person WHERE workspace_id=${w} AND id=${person}`).length) return null;
      const sources = (await this.q<{ source: string }>`SELECT DISTINCT source FROM record WHERE workspace_id=${w} AND person=${person} ORDER BY source`).map((r) => r.source);
      await this.savePhoto(person, null);
      await this.q`DELETE FROM call c WHERE c.workspace_id=${w} AND c.external_id IN (SELECT external_id FROM touch WHERE workspace_id=${w} AND person=${person} AND external_id <> '')
        AND NOT EXISTS (SELECT 1 FROM touch t WHERE t.workspace_id=${w} AND t.external_id=c.external_id AND t.person<>${person})`;
      const tables = await this.q<{ table_name: string }>`SELECT a.table_name FROM information_schema.columns a JOIN information_schema.columns b ON b.table_schema=a.table_schema AND b.table_name=a.table_name AND b.column_name='workspace_id'
        JOIN information_schema.tables t ON t.table_schema=a.table_schema AND t.table_name=a.table_name AND t.table_type='BASE TABLE' WHERE a.table_schema=current_schema() AND a.column_name='person' ORDER BY a.table_name`;
      let rows = 0;
      for (const { table_name } of tables) rows += (await this.q<{ n: number }>`WITH gone AS (DELETE FROM ${raw(`"${table_name.replace(/"/g, "")}"`)} WHERE workspace_id=${w} AND person=${person} RETURNING 1) SELECT count(*)::int AS n FROM gone`)[0]!.n;
      await this.q`DELETE FROM person WHERE workspace_id=${w} AND id=${person}`;
      await this.q`INSERT INTO meta(workspace_id,key,value) VALUES(${w},${`forgotten:${nowIso}:${randomBytes(4).toString("hex")}`},${JSON.stringify({ at: nowIso, by: actor, rows })})`;
      return { rows, sources };
    });
  }

  // The candidates are found by the name without its accents (the usual Latin ones); `sameHuman` then decides.
  /** Who the book already holds under this record's full name at this record's company, an account first: the row a new record is attached to. */
  private async twinOf(r: { source: string; sourceId: string; email: string | null; linkedin: string | null; data: unknown }): Promise<string | undefined> {
    const d = r.data as { name?: unknown; company?: unknown; identity?: { name?: unknown; company?: unknown } };
    const str = (v: unknown) => (typeof v === "string" ? v : null);
    const me = { name: str(d.identity?.name ?? d.name), company: str(d.identity?.company ?? d.company), email: r.email, linkedin: r.linkedin };
    if (!nameKey(me.name)) return undefined;
    // Written as the index `record_name` is (`schema.ts`), the accents as text in the statement: the name is found by the index, not by reading every record.
    const plain = raw(`, '${ACCENTS[0]}', '${ACCENTS[1]}'))`);
    const rows = await this.q<{ person: string; name: string | null; company: string | null; email: string | null; linkedin: string | null }>`SELECT person, email, linkedin, coalesce(data->'identity'->>'name', data->>'name') AS name, coalesce(data->'identity'->>'company', data->>'company') AS company
      FROM record WHERE workspace_id=${this.workspace} AND lower(translate(coalesce(data->'identity'->>'name', data->>'name')${plain}=lower(translate(${me.name}::text${plain}
      AND NOT (source=${r.source} AND source_id=${r.sourceId}) ORDER BY kind='account' DESC, first_seen_at, seq`;
    return rows.find((row) => sameHuman(me, row))?.person;
  }

  private async upsertRecord(r: { source: string; sourceId: string; kind: "account" | "lead"; email: string | null; linkedin: string | null; phone: string | null; accountRef: string | null; data: unknown; hash?: string; key?: string; firstSeenAt?: string; updatedAt?: string }, nowIso: string, onNew?: () => void): Promise<string> {
    const w = this.workspace;
    const held = (await this.q<{ person: string }>`SELECT person FROM record WHERE workspace_id=${w} AND source=${r.source} AND source_id=${r.sourceId}`)[0];
    // Who this is: the person the record already was, else whoever holds its email, LinkedIn address or phone number, else somebody new.
    const same = async (column: "email" | "linkedin" | "phone", value: string | null) =>
      value ? (await this.q<{ person: string }>`SELECT person FROM record WHERE workspace_id=${w} AND ${raw(column)}=${value} AND NOT (source=${r.source} AND source_id=${r.sourceId}) ORDER BY kind='account' DESC, first_seen_at, seq LIMIT 1`)[0]?.person : undefined;
    const linked = r.accountRef ? await this.findPerson(r.accountRef) : null;
    let known = linked ?? (await same("email", r.email)) ?? (await same("linkedin", r.linkedin)) ?? (await same("phone", r.phone));
    // Nobody holds one of their handles: the same full name at the same company is still the same human (`rules/twin.ts`).
    if (!known && !held) known = await this.twinOf(r);
    // Two accounts of one product stay two people, whatever they share: each has its own money and its own use.
    if (known && r.kind === "account" && (await this.q`SELECT 1 FROM record WHERE workspace_id=${w} AND person=${known} AND kind='account' AND source=${r.source} AND source_id<>${r.sourceId} LIMIT 1`).length) known = undefined;
    let person = held?.person ?? known;
    if (!person) {
      person = await this.newPerson(r.key, nowIso);
      onNew?.();
    }
    // An account's person is the one that stays: a lead who signs up becomes that account's person.
    if (held && known && known !== held.person) {
      const keep = r.kind === "account" ? held.person : known;
      if (await this.join(keep, keep === known ? held.person : known, "both hold the same email, LinkedIn address or phone number", nowIso)) person = keep;
    }
    await this.q`INSERT INTO record(workspace_id,source,source_id,person,kind,email,linkedin,phone,account_ref,data,hash,first_seen_at,updated_at,read_at)
      VALUES(${w},${r.source},${r.sourceId},${person},${r.kind},${r.email},${r.linkedin},${r.phone},${r.accountRef},${JSON.stringify(r.data)},${r.hash ?? null},${r.firstSeenAt ?? nowIso},${r.updatedAt ?? nowIso},${nowIso})
      ON CONFLICT(workspace_id,source,source_id) DO UPDATE SET person=excluded.person, email=excluded.email, linkedin=excluded.linkedin, phone=coalesce(excluded.phone, record.phone), account_ref=excluded.account_ref, data=excluded.data, hash=excluded.hash, updated_at=excluded.updated_at, read_at=excluded.read_at`;
    if (r.key && r.key !== person) await this.addAlias(r.key, person);
    return person;
  }

  /**
   * One read of a product's feed: every account it lists. An account the feed
   * gives exactly as the book holds it is not written again: a pass over a base that did not move is one read.
   * Who each account is, is decided here in memory by the rule `upsertRecord` applies one row at a time (the same
   * person as before, else whoever holds its email or LinkedIn address, else somebody new; two accounts of one
   * product stay two people), over an index of the workspace's records read once; the rows are then written a few
   * hundred a statement. Two people who turn out to be one (rare) go through `upsertRecord` itself.
   */
  async saveFeed(feed: Feed, nowIso: string): Promise<{ people: number; changed: number }> {
    return this.tx(async () => {
      const w = this.workspace;
      type Row = { source: string; source_id: string; person: string; kind: string; email: string | null; linkedin: string | null; phone: string | null; hash: string | null; first_seen_at: string; seq: number; name: string | null; company: string | null };
      const named = new Map<string, Row[]>();
      let rows: Row[] = [];
      let people = new Set<string>();
      let seq = 0;
      const at = new Map<string, Row>();
      const by = { email: new Map<string, Row[]>(), linkedin: new Map<string, Row[]>(), phone: new Map<string, Row[]>() };
      const KEYS = ["email", "linkedin", "phone"] as const;
      const index = (r: Row) => {
        at.set(`${r.source}\n${r.source_id}`, r);
        for (const column of KEYS) if (r[column]) by[column].get(r[column])?.push(r) ?? by[column].set(r[column], [r]);
        const k = nameKey(r.name);
        if (k && !named.get(k)?.includes(r)) named.get(k)?.push(r) ?? named.set(k, [r]);
      };
      const load = async () => {
        rows = await this.q<Row>`SELECT source, source_id, person, kind, email, linkedin, phone, hash, first_seen_at, seq, coalesce(data->'identity'->>'name', data->>'name') AS name, coalesce(data->'identity'->>'company', data->>'company') AS company FROM record WHERE workspace_id=${w}`;
        people = new Set((await this.q<{ id: string }>`SELECT id FROM person WHERE workspace_id=${w}`).map((r) => r.id));
        at.clear(), by.email.clear(), by.linkedin.clear(), by.phone.clear(), named.clear();
        rows.forEach(index);
        seq = rows.reduce((max, r) => Math.max(max, r.seq), 0);
      };
      await load();
      const same = (column: (typeof KEYS)[number], value: string | null, me: Row | undefined) =>
        value ? by[column].get(value)?.filter((r) => r !== me).sort((a, b) => Number(b.kind === "account") - Number(a.kind === "account") || (a.first_seen_at < b.first_seen_at ? -1 : a.first_seen_at > b.first_seen_at ? 1 : a.seq - b.seq))[0]?.person : undefined;

      const pending = { people: [] as string[], records: [] as unknown[][], aliases: [] as [string, string][] };
      const flush = async () => {
        if (pending.people.length) await this.q`INSERT INTO person(workspace_id,id,created_at) SELECT ${w}, id, ${nowIso} FROM unnest(${pending.people}::text[]) AS id`;
        if (pending.records.length) {
          const col = (i: number) => pending.records.map((r) => r[i]);
          await this.q`INSERT INTO record(workspace_id,source,source_id,person,kind,email,linkedin,phone,account_ref,data,hash,first_seen_at,updated_at,read_at)
            SELECT ${w}, ${feed.source}, t.id, t.person, 'account', t.email, t.linkedin, t.phone, NULL, t.data::json, t.hash, ${nowIso}, ${nowIso}, ${nowIso}
            FROM unnest(${col(0)}::text[], ${col(1)}::text[], ${col(2)}::text[], ${col(3)}::text[], ${col(4)}::text[], ${col(5)}::text[], ${col(6)}::text[]) WITH ORDINALITY AS t(id, person, email, linkedin, data, hash, phone, n) ORDER BY t.n
            ON CONFLICT(workspace_id,source,source_id) DO UPDATE SET person=excluded.person, email=excluded.email, linkedin=excluded.linkedin, phone=coalesce(excluded.phone, record.phone), account_ref=excluded.account_ref, data=excluded.data, hash=excluded.hash, updated_at=excluded.updated_at, read_at=excluded.read_at`;
        }
        if (pending.aliases.length) await this.q`INSERT INTO alias(workspace_id,alias,person) SELECT ${w}, a, p FROM unnest(${pending.aliases.map((x) => x[0])}::text[], ${pending.aliases.map((x) => x[1])}::text[]) AS t(a, p) ON CONFLICT DO NOTHING`;
        pending.people = [], pending.records = [], pending.aliases = [];
      };

      let changed = 0;
      const seen = new Set<string>();
      for (const p of feed.people) {
        const hash = sha(JSON.stringify(p));
        const held = at.get(`${feed.source}\n${p.id}`);
        if (held?.kind === "account" && held.hash === hash) continue;
        changed++;
        const [email, linkedin, phone] = [lower(p.identity.email), linkedinSlug(p.identity.linkedinUrl), phoneOf(p.extra?.phone, p.identity.country)];
        let known = same("email", email, held) ?? same("linkedin", linkedin, held) ?? same("phone", phone, held);
        // A new account nobody's handle names: the same full name at the same company is the same human (`rules/twin.ts`).
        const me = { name: p.identity.name, company: p.identity.company, email, linkedin };
        if (!known && !held) known = (named.get(nameKey(me.name) ?? "") ?? []).find((r) => sameHuman(me, r))?.person;
        if (known && rows.some((r) => r.person === known && r.kind === "account" && r.source === feed.source && r.source_id !== p.id)) known = undefined;
        // Two people become one, or an id the feed gives twice: the one-row door, then the index read again.
        if ((held && known && known !== held.person) || seen.has(p.id)) {
          await flush();
          await this.saveAccount(feed.source, p, nowIso, hash);
          await load();
          continue;
        }
        seen.add(p.id);
        const { key, ...data } = p;
        let person = held?.person ?? known;
        if (!person) {
          person = key && !people.has(key) ? key : `p_${randomBytes(6).toString("hex")}`;
          people.add(person);
          pending.people.push(person);
        }
        pending.records.push([p.id, person, email, linkedin, JSON.stringify(data), hash, phone]);
        if (key && key !== person) pending.aliases.push([key, person]);
        pending.aliases.push([`${feed.source}:${p.id}`, person]);
        // The index as the next account must see it.
        if (held) {
          for (const column of KEYS) if (held[column]) by[column].set(held[column], by[column].get(held[column])!.filter((r) => r !== held));
          Object.assign(held, { person, kind: "account", email, linkedin, phone: phone ?? held.phone, hash, name: p.identity.name, company: p.identity.company });
          index(held);
        } else {
          const row: Row = { source: feed.source, source_id: p.id, person, kind: "account", email, linkedin, phone, hash, first_seen_at: nowIso, seq: ++seq, name: p.identity.name, company: p.identity.company };
          rows.push(row);
          index(row);
        }
        if (pending.records.length >= 500) await flush();
      }
      await flush();
      await this.setMeta(`read:${feed.source}`, nowIso);
      return { people: feed.people.length, changed };
    });
  }

  async saveAccount(source: string, p: FeedPerson, nowIso: string, hash?: string): Promise<string> {
    const { key, ...data } = p;
    const person = await this.upsertRecord({ source, sourceId: p.id, kind: "account", email: lower(p.identity.email), linkedin: linkedinSlug(p.identity.linkedinUrl), phone: phoneOf(p.extra?.phone, p.identity.country), accountRef: null, data, hash, key }, nowIso);
    await this.addAlias(`${source}:${p.id}`, person);
    return person;
  }

  /** Somebody a source saw outside the product. One record per source and source id: a field the source no longer gives keeps its value. `onNew`: nobody held them, a person was made. */
  async saveLead(l: LeadInput, nowIso: string, key?: string, onNew?: () => void): Promise<string> {
    const { source, sourceId, accountRef, firstSeenAt, updatedAt, ...given } = l;
    const held = (await this.q<{ data: string }>`SELECT data::text AS data FROM record WHERE workspace_id=${this.workspace} AND source=${source} AND source_id=${sourceId}`)[0];
    const data = { ...(held ? (JSON.parse(held.data) as Record<string, unknown>) : {}), ...Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined)) } as Record<string, unknown>;
    return this.upsertRecord({ source, sourceId, kind: "lead", email: lower(data.email as string | null), linkedin: linkedinSlug(data.linkedinUrl as string | null), phone: phoneOf(data.phone, data.country as string | null), accountRef: accountRef ?? null, data, key, firstSeenAt, updatedAt }, nowIso, onNew);
  }

  /** The person each of a product's accounts is, by the account's id in that product. */
  async accountPeople(source: string, ids: string[]): Promise<Map<string, string>> {
    const rows = await this.q<{ source_id: string; person: string }>`SELECT source_id, person FROM record WHERE workspace_id=${this.workspace} AND source=${source} AND kind='account' AND source_id = ANY(${ids}::text[])`;
    return new Map(rows.map((r) => [r.source_id, r.person]));
  }

  /** In the order they were first written. */
  async records(person?: string): Promise<RecordRow[]> {
    return this.q<RecordRow>`SELECT ${RECORD} FROM record WHERE workspace_id=${this.workspace} AND (${person ?? null}::text IS NULL OR person=${person ?? null}) ORDER BY seq`;
  }

  // ---- the ledger

  /** One signal per source and external id: seen again, it changes nothing. True when it was new. */
  async saveSignal(s: { person: string; kind: string; source: string; at: string; count?: number | null; detail?: string | null; externalId: string; amount?: number | null; currency?: string | null }, actor: string, nowIso: string): Promise<boolean> {
    const rows = await this.q`INSERT INTO signal(workspace_id,person,kind,source,at,count,detail,external_id,actor,logged_at,amount,currency)
      VALUES(${this.workspace},${s.person},${s.kind},${s.source},${s.at},${s.count ?? null},${s.detail ?? null},${s.externalId},${actor},${nowIso},${s.amount ?? null},${s.currency ?? null}) ON CONFLICT DO NOTHING RETURNING seq`;
    return rows.length === 1;
  }

  async signals(sinceIso: string, person?: string): Promise<SignalRow[]> {
    return this.q<SignalRow>`SELECT seq, person, kind, source, at, count, detail, external_id, amount, currency FROM signal s WHERE workspace_id=${this.workspace} AND at>=${sinceIso}
      AND (${person ?? null}::text IS NULL OR person=${person ?? null}) ${this.open("signal", "s")}
      ORDER BY at DESC, seq DESC`;
  }

  /** Per person, the newest signal of these kinds older than a day: what `signals` leaves out and a reason may still say. */
  async lastBefore(iso: string, kinds: string[]): Promise<Map<string, string>> {
    const rows = await this.q<{ person: string; at: string }>`SELECT person, max(at) AS at FROM signal s WHERE workspace_id=${this.workspace} AND kind = ANY(${kinds}::text[]) AND at<${iso} ${this.open("signal", "s")} GROUP BY person`;
    return new Map(rows.map((r) => [r.person, r.at]));
  }

  /** How many signals of one person are older than a day, and the first of them: what a list of the recent ones leaves out. */
  async signalsBefore(iso: string, person: string): Promise<{ n: number; first: string | null }> {
    return (await this.q<{ n: number; first: string | null }>`SELECT count(*)::int AS n, min(at) AS first FROM signal s WHERE workspace_id=${this.workspace} AND person=${person} AND at<${iso} ${this.open("signal", "s")}`)[0]!;
  }

  /** Every payment the book holds of one person, whatever its age, added up: one row a currency. */
  async paid(person: string): Promise<{ currency: string; total: number; n: number; first: string; last: string }[]> {
    return this.q<{ currency: string; total: number; n: number; first: string; last: string }>`SELECT currency, sum(amount)::float8 AS total, count(*)::int AS n, min(at) AS first, max(at) AS last FROM signal s
      WHERE workspace_id=${this.workspace} AND person=${person} AND kind='payment' AND amount IS NOT NULL AND currency IS NOT NULL ${this.open("signal", "s")} GROUP BY currency ORDER BY n DESC, currency`;
  }

  /** One line of the ledger. The same key twice is one line: null when it was already held. */
  async appendTouch(t: Omit<TouchRow, "seq" | "logged_at" | "removed" | "supersedes"> & { supersedes?: number | null; removed?: boolean }, nowIso: string): Promise<number | null> {
    const rows = await this.q<{ seq: number }>`INSERT INTO touch(workspace_id,key,person,play,channel,outcome,note,owner,actor,by,at,written_at,external_id,supersedes,removed,logged_at)
      VALUES(${this.workspace},${t.key},${t.person},${t.play},${t.channel},${t.outcome},${t.note},${t.owner},${t.actor},${t.by},${t.at},${t.written_at},${t.external_id},${t.supersedes ?? null},${t.removed ? 1 : 0},${nowIso})
      ON CONFLICT DO NOTHING RETURNING seq`;
    return rows[0]?.seq ?? null;
  }

  /**
   * Of these emails and LinkedIn addresses, the ones a record of the book already holds (`findPerson`'s own rule for
   * a record, a point a founder refused left out), read at once: what a long import asks before it looks one by one.
   */
  async heldAddresses(emails: string[], linkedinUrls: string[]): Promise<Set<string>> {
    const w = this.workspace;
    const bySlug = new Map(linkedinUrls.flatMap((u) => { const slug = linkedinSlug(u); return slug ? [[slug, u] as const] : []; }));
    const notRefused = (kind: "email" | "linkedin") => raw(`NOT EXISTS (SELECT 1 FROM contact x WHERE x.workspace_id=r.workspace_id AND x.person=r.person AND x.kind='${kind}' AND x.value=r.${kind} AND x.confidence='wrong')`);
    const rows = await this.q<{ email: string | null; linkedin: string | null }>`SELECT email, NULL AS linkedin FROM record r WHERE workspace_id=${w} AND email = ANY(${emails.map((e) => e.toLowerCase())}::text[]) AND ${notRefused("email")}
      UNION SELECT NULL, linkedin FROM record r WHERE workspace_id=${w} AND linkedin = ANY(${[...bySlug.keys()]}::text[]) AND ${notRefused("linkedin")}`;
    return new Set(rows.flatMap((r) => r.email ?? bySlug.get(r.linkedin ?? "") ?? []));
  }

  async peopleCount(): Promise<number> {
    return (await this.q<{ n: number }>`SELECT count(*) AS n FROM person WHERE workspace_id=${this.workspace}`)[0]!.n;
  }

  /**
   * The lines that stand: not superseded by a correction, not removed. Every line ever written stays in `touch`.
   * Newest first; two lines of the same instant in the order they were written (`seq`), the later one first: every
   * list built from these with a stable sort keeps it, so oldest-first lists read them as they were logged.
   */
  async touches(person?: string): Promise<TouchRow[]> {
    return this.standing<TouchRow>(TOUCH, person, this.open("touch", "t"));
  }
  /** Every standing line of one person, whoever reads: for a write that must move or take out what its author cannot read. Never an answer. */
  async ledger(person: string): Promise<TouchRow[]> {
    return this.standing<TouchRow>(TOUCH, person, raw(""));
  }
  /** The same lines as the book reads them: what each says, not how it was written (its key, its actor, what it replaced). */
  async story(person?: string): Promise<StoryRow[]> {
    return this.standing<StoryRow>(STORY, person, this.open("touch", "t"));
  }
  private standing<T>(columns: ReturnType<typeof raw>, person: string | undefined, open: Sql | Raw): Promise<T[]> {
    return this.q<T>`SELECT ${columns} FROM touch t WHERE workspace_id=${this.workspace} AND removed=0 AND NOT EXISTS (SELECT 1 FROM touch c WHERE c.supersedes=t.seq)
      AND (${person ?? null}::text IS NULL OR person=${person ?? null}) ${open}
      ORDER BY at DESC, seq DESC`;
  }

  async appendBrief(b: Omit<BriefRow, "seq">): Promise<number> {
    return (await this.q<{ seq: number }>`INSERT INTO brief(workspace_id,person,blocks,actor,by,model,at) VALUES(${this.workspace},${b.person},${b.blocks},${b.actor},${b.by},${b.model},${b.at}) RETURNING seq`)[0]!.seq;
  }

  /** Each person's newest brief. */
  async briefs(person?: string): Promise<BriefRow[]> {
    return this.q<BriefRow>`SELECT ${BRIEF} FROM brief b WHERE workspace_id=${this.workspace} AND seq=(SELECT max(seq) FROM brief x WHERE x.workspace_id=b.workspace_id AND x.person=b.person ${this.open("brief", "x")})
      AND (${person ?? null}::text IS NULL OR person=${person ?? null})
      ORDER BY seq`;
  }

  /** Every brief ever written for one person, the newest first. */
  async briefHistory(person: string): Promise<BriefRow[]> {
    return this.q<BriefRow>`SELECT ${BRIEF} FROM brief b WHERE workspace_id=${this.workspace} AND person=${person} ${this.open("brief", "b")} ORDER BY at DESC, seq DESC`;
  }

  /**
   * A person's photo among the workspace's small files (`asset`, served at `/static/<slug>/…` to anybody who has the
   * address): kept under a name nobody can guess or list, and the photo it replaces is deleted. Answers its address;
   * with no photo, only deletes the one held.
   */
  async savePhoto(person: string, photo: { type: string; bytes: Buffer } | null): Promise<string | null> {
    const w = this.workspace;
    await this.q`DELETE FROM asset a USING workspace s WHERE a.workspace_id=${w} AND s.id=${w} AND starts_with(a.path, 'people/')
      AND '/static/' || s.slug || '/' || a.path IN (SELECT value FROM fact WHERE workspace_id=${w} AND person=${person} AND field='avatar')`;
    if (!photo) return null;
    const path = `people/${randomBytes(16).toString("hex")}.${photo.type.slice("image/".length)}`;
    const [row] = await this.q<{ slug: string }>`INSERT INTO asset(workspace_id,path,type,bytes) VALUES(${w},${path},${photo.type},${photo.bytes}) RETURNING (SELECT slug FROM workspace WHERE id=${w}) AS slug`;
    return `/static/${row!.slug}/${path}`;
  }

  async appendFact(f: Omit<FactRow, "seq">) {
    await this.q`INSERT INTO fact(workspace_id,person,field,value,source,actor,by,at) VALUES(${this.workspace},${f.person},${f.field},${f.value},${f.source},${f.actor},${f.by},${f.at})`;
  }

  /** The newest value written for each field of each person; of a personal mark, the newest of each member who holds one. */
  async facts(person?: string): Promise<FactRow[]> {
    return this.newestFacts(person, this.open("fact", "f"));
  }
  private newestFacts(person: string | undefined, open: Sql | Raw): Promise<FactRow[]> {
    return this.q<FactRow>`SELECT seq, person, field, value, source, actor, by, at FROM fact f WHERE workspace_id=${this.workspace} AND seq=(SELECT max(seq) FROM fact x WHERE x.workspace_id=f.workspace_id AND x.person=f.person AND x.field=f.field AND (f.field<>${PERSONAL_FIELD} OR x.actor=f.actor))
      AND (${person ?? null}::text IS NULL OR person=${person ?? null}) ${open}
      ORDER BY seq`;
  }

  /**
   * Contact points as sources saw them. The same person, point, source and event twice is one row; a row is never
   * changed (a founder's verdict is a row of its own). Returns how many were new.
   */
  async saveContacts(points: ContactInput[], actor: string, by: string, nowIso: string): Promise<number> {
    if (!points.length) return 0;
    const col = <K extends keyof ContactInput>(k: K) => points.map((p) => p[k] ?? null);
    const keys = points.map((p) => [p.person, p.kind, p.value, p.source, p.externalId, p.confidence].join("\n"));
    const rows = await this.q`INSERT INTO contact(workspace_id,key,person,kind,value,source,external_id,confidence,detail,seen_at,actor,by,logged_at)
      SELECT ${this.workspace}, t.key, t.person, t.kind, t.value, t.source, t.ext, t.confidence, t.detail, t.seen, ${actor}, ${by}, ${nowIso}
      FROM unnest(${keys}::text[], ${col("person")}::text[], ${col("kind")}::text[], ${col("value")}::text[], ${col("source")}::text[], ${col("externalId")}::text[], ${col("confidence")}::text[], ${col("detail")}::text[], ${col("seenAt")}::text[])
        AS t(key, person, kind, value, source, ext, confidence, detail, seen)
      ON CONFLICT DO NOTHING RETURNING seq`;
    return rows.length;
  }

  /** One person's contact points, or everybody's, oldest first. */
  async contacts(person?: string): Promise<ContactRow[]> {
    return this.q<ContactRow>`SELECT seq, person, kind, value, source, external_id, confidence, detail, seen_at, actor, by FROM contact c WHERE workspace_id=${this.workspace}
      AND (${person ?? null}::text IS NULL OR person=${person ?? null}) ${this.open("contact", "c")} ORDER BY seq`;
  }

  // ---- how far a channel was read

  /** One person's checkpoint on one account of a channel, once per checkpoint: true when it was new. */
  async saveHistory(h: HistoryInput, nowIso: string): Promise<boolean> {
    return (await this.q`INSERT INTO history(workspace_id,person,channel,account,checkpoint,through,since,messages,actor,by,logged_at)
      VALUES(${this.workspace},${h.person},${h.channel},${h.account},${h.checkpoint},${h.through},${h.since},${h.messages},${h.actor},${h.by},${nowIso})
      ON CONFLICT DO NOTHING RETURNING seq`).length === 1;
  }

  /** One person's newest checkpoint on each account. */
  async histories(person: string): Promise<HistoryRow[]> {
    return this.q<HistoryRow>`SELECT seq, person, channel, account, checkpoint, through, since, messages, logged_at FROM history h WHERE workspace_id=${this.workspace} AND person=${person}
      AND seq=(SELECT max(seq) FROM history x WHERE x.workspace_id=h.workspace_id AND x.person=h.person AND x.account=h.account) ${this.open("history", "h")} ORDER BY channel, account`;
  }

  // ---- lists

  /** A list, or a campaign with its steps: the same id again updates it, and nothing is written when nothing changed. */
  async saveList(l: ListInput, nowIso: string) {
    await this.q`INSERT INTO list(workspace_id,id,name,source,status,steps,created_at,updated_at) VALUES(${this.workspace},${l.id},${l.name},${l.source},${l.status ?? null},${l.steps ? JSON.stringify(l.steps) : null},${nowIso},${nowIso})
      ON CONFLICT(workspace_id,id) DO UPDATE SET name=excluded.name, status=excluded.status, steps=excluded.steps, updated_at=excluded.updated_at
      WHERE (list.name, list.status, list.steps::text) IS DISTINCT FROM (excluded.name, excluded.status, excluded.steps::text)`;
  }

  /**
   * People on lists, thousands in one statement: a row read again with nothing new is not written. A row that gives no
   * `state` (a list of the user's) is `ready` when new and keeps the one it has after; a persona once known stays.
   * `byHand` (the user's own write): a `state` given moves a row only between `ready` and `skipped`, never one already
   * written to. A row back to `ready` loses its `aside`.
   */
  async saveListRows(rows: ListRowInput[], nowIso: string, byHand = false): Promise<number> {
    // The same row twice in one statement is refused by Postgres: the last one said wins.
    const once = [...new Map(rows.map((r) => [`${r.list}\n${r.id}`, r])).values()];
    if (!once.length) return 0;
    const given = once.map(({ linkedinUrl, email, data, ...r }) => ({ ...r, email: lower(email), linkedin: linkedinSlug(linkedinUrl), data: JSON.stringify(data ?? {}) }));
    const state = byHand ? "CASE WHEN excluded.state<>'' AND r.state IN ('ready','skipped') THEN excluded.state ELSE r.state END" : "coalesce(nullif(excluded.state,''),r.state)";
    const keep = raw(`coalesce(excluded.email,r.email), coalesce(excluded.linkedin,r.linkedin), coalesce(excluded.name,r.name), coalesce(excluded.role,r.role), coalesce(excluded.company,r.company), coalesce(excluded.country,r.country), coalesce(excluded.persona,r.persona), ${state}, coalesce(excluded.step,r.step), coalesce(excluded.first_at,r.first_at), coalesce(excluded.last_at,r.last_at), coalesce(excluded.mailbox,r.mailbox)`);
    // The same draft said again keeps the date it was first given.
    const said = "(CASE WHEN excluded.data->>'draft'=r.data->>'draft' THEN excluded.data - 'draft_at' ELSE excluded.data END)";
    // A key said as null is taken off the row.
    const merged = raw(`(CASE WHEN excluded.state='ready' AND r.state IN ('ready','skipped') THEN (r.data || ${said}) - 'aside' ELSE r.data || ${said} END) - ARRAY(SELECT e.key FROM jsonb_each(excluded.data) e WHERE e.value='null'::jsonb)`);
    const cols = raw("email, linkedin, name, role, company, country, persona, state, step, first_at, last_at, mailbox");
    const held = raw("r.email, r.linkedin, r.name, r.role, r.company, r.country, r.persona, r.state, r.step, r.first_at, r.last_at, r.mailbox");
    const written = await this.q`INSERT INTO list_row AS r (workspace_id, list, id, ${cols}, data, added_at, updated_at)
      SELECT ${this.workspace}, x.list, x.id, x.email, x.linkedin, x.name, x.role, x.company, x.country, x.persona, coalesce(x.state,''), x.step, x."firstAt", x."lastAt", x.mailbox, x.data::jsonb, ${nowIso}, ${nowIso}
      FROM json_to_recordset(${JSON.stringify(given)}::json) AS x(list text, id text, email text, linkedin text, name text, role text, company text, country text, persona text, state text, step int, "firstAt" text, "lastAt" text, mailbox text, data text)
      ON CONFLICT(workspace_id,list,id) DO UPDATE SET (${cols}, data, updated_at) = (SELECT ${keep}, ${merged}, excluded.updated_at)
      WHERE (${held}, r.data) IS DISTINCT FROM (${keep}, ${merged}) RETURNING 1`;
    await this.q`UPDATE list_row SET state='ready' WHERE workspace_id=${this.workspace} AND state=''`;
    return written.length;
  }

  /**
   * WHAT THE LISTS LEARN FROM EACH OTHER AND FROM THE BOOK, after anything wrote either. A row whose email or LinkedIn
   * address the book holds is that person (a signup, a customer). A human on a list of the user's who is in a campaign
   * is where the campaign has them, and the campaign's row takes the persona the list gave.
   */
  async settleLists(nowIso: string) {
    const w = this.workspace;
    const mine = raw("(SELECT 1 FROM list l WHERE l.workspace_id=r.workspace_id AND l.id=r.list AND l.steps IS NULL)");
    await this.q`UPDATE list_row r SET person=x.person, updated_at=${nowIso} FROM (
        SELECT DISTINCT ON (y.list, y.id) y.list, y.id, y.person FROM (
          SELECT a.list, a.id, b.person, b.kind, b.first_seen_at, b.seq FROM list_row a JOIN record b ON b.workspace_id=a.workspace_id AND b.email=a.email AND NOT EXISTS (SELECT 1 FROM contact c WHERE c.workspace_id=b.workspace_id AND c.person=b.person AND c.kind='email' AND c.value=b.email AND c.confidence='wrong') WHERE a.workspace_id=${w} AND a.person IS NULL
          UNION ALL SELECT a.list, a.id, b.person, b.kind, b.first_seen_at, b.seq FROM list_row a JOIN record b ON b.workspace_id=a.workspace_id AND b.linkedin=a.linkedin AND NOT EXISTS (SELECT 1 FROM contact c WHERE c.workspace_id=b.workspace_id AND c.person=b.person AND c.kind='linkedin' AND c.value=b.linkedin AND c.confidence='wrong') WHERE a.workspace_id=${w} AND a.person IS NULL
        ) y ORDER BY y.list, y.id, y.kind='account' DESC, y.first_seen_at, y.seq
      ) x WHERE r.workspace_id=${w} AND r.list=x.list AND r.id=x.id`;
    await this.q`UPDATE list_row r SET state=s.state, step=s.step, first_at=s.first_at, last_at=s.last_at, mailbox=s.mailbox, updated_at=${nowIso} FROM (
        SELECT DISTINCT ON (c.email) c.email, c.state, c.step, c.first_at, c.last_at, c.mailbox FROM list_row c JOIN list l ON l.workspace_id=c.workspace_id AND l.id=c.list AND l.steps IS NOT NULL WHERE c.workspace_id=${w} AND c.email IS NOT NULL ORDER BY c.email, c.last_at DESC NULLS LAST, c.list
      ) s WHERE r.workspace_id=${w} AND r.email=s.email AND EXISTS ${mine} AND (r.state, r.step, r.last_at) IS DISTINCT FROM (s.state, s.step, s.last_at)
      AND NOT (r.state='skipped' AND s.state='ready')`;
    await this.q`UPDATE list_row r SET persona=s.persona, updated_at=${nowIso} FROM (
        SELECT DISTINCT ON (email) email, persona FROM list_row r WHERE workspace_id=${w} AND email IS NOT NULL AND persona IS NOT NULL AND EXISTS ${mine} ORDER BY email, updated_at DESC
      ) s WHERE r.workspace_id=${w} AND r.email=s.email AND r.persona IS NULL`;
  }

  /** Every list, the newest first. */
  async lists(): Promise<ListRow[]> {
    return this.q<ListRow>`SELECT id, name, source, status, steps::text AS steps, created_at FROM list WHERE workspace_id=${this.workspace} ORDER BY created_at DESC, name`;
  }

  /** How many rows stand where: by list, persona, state and the step they answered. */
  async listCounts(): Promise<{ list: string; persona: string | null; state: ListStanding; answered: number | null; n: number; waiting: number; written: number; added: string }[]> {
    return this.q`SELECT list, ${PERSONA} AS persona, ${STANDING} AS state, (data->>'answeredStep')::int AS answered, count(*)::int AS n, count(*) FILTER (WHERE data->>'owes'='us')::int AS waiting, count(*) FILTER (WHERE data->>'email_text'<>'')::int AS written, max(added_at) AS added FROM list_row WHERE workspace_id=${this.workspace} GROUP BY 1,2,3,4`;
  }

  /** People on a list the book does not hold, by name or company. */
  async listPeople(q: string, limit: number): Promise<Pick<ListRowRow, "list" | "id" | "name" | "email" | "company" | "role">[]> {
    const like = `%${q.trim().replace(/[\\%_]/g, "\\$&")}%`;
    return this.q`SELECT list, id, name, email, company, role FROM list_row WHERE workspace_id=${this.workspace} AND person IS NULL AND concat_ws(' ', name, company) ILIKE ${like} ${this.reached("list_row", "list_row")} ORDER BY name NULLS LAST, list, id LIMIT ${limit}`;
  }

  /** Whose signup, meeting and payment a list is read by: the rows the book holds as people, and those whose campaign says they met (`met`). */
  async listOutcomes(): Promise<{ list: string; persona: string | null; person: string | null; first_at: string | null; met: boolean }[]> {
    return this.q`SELECT DISTINCT ON (list, coalesce(person, id)) list, ${PERSONA} AS persona, person, first_at, coalesce((data->>'met')::boolean, false) AS met FROM list_row WHERE workspace_id=${this.workspace} AND (person IS NOT NULL OR data ? 'met') AND state <> 'ready' ORDER BY list, coalesce(person, id), first_at`;
  }

  /** What each mailbox of ours that wrote to a list got back, the busiest first. */
  async listMailboxes(list: string): Promise<{ mailbox: string; emailed: number; replied: number; bounced: number }[]> {
    return this.q`SELECT mailbox, count(*)::int AS emailed, count(*) FILTER (WHERE state IN ('replied','interested','no'))::int AS replied, count(*) FILTER (WHERE state='bounced')::int AS bounced FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} AND mailbox IS NOT NULL AND state NOT IN ('ready','skipped') GROUP BY 1 ORDER BY 2 DESC, 1`;
  }

  /** Which row of a list each of these email addresses is. */
  async listIds(list: string, emails: string[]): Promise<Map<string, string>> {
    return new Map((await this.q<{ email: string; id: string }>`SELECT email, id FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} AND email=ANY(${emails.map((e) => lower(e))}::text[])`).map((r) => [r.email, r.id]));
  }

  /** How many people of one list the book holds. */
  async listInBook(list: string): Promise<number> {
    return (await this.q<{ n: number }>`SELECT count(DISTINCT person)::int AS n FROM list_row WHERE workspace_id=${this.workspace} AND list=${list}`)[0]!.n;
  }

  /** What a filter narrows one list's rows to, its facts left to the caller. */
  private kept(list: string, f: ListFilter): Sql {
    const q = f.q.trim() ? `%${f.q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;
    return sql`workspace_id=${this.workspace} AND list=${list}
      AND (${f.channel}::text IS NULL OR coalesce(data->>'channel','')=${f.channel})
      AND (${f.reason}::text IS NULL OR coalesce(data->>'aside','')=${f.reason})
      AND (${f.states}::text[] IS NULL OR ${STANDING}=ANY(${f.states}))
      AND (${f.audit}::text IS NULL OR coalesce(${AUDIT},'')=${f.audit})
      AND (${f.email}::text IS NULL OR coalesce(${EMAIL},'')=${f.email})
      AND (${f.source}::text IS NULL OR coalesce(${SOURCE},'')=${f.source})
      AND (${f.site_fit}::text IS NULL OR coalesce(data->>'site_fit','')=${f.site_fit})
      AND (${f.site_state}::text IS NULL OR coalesce(data->>'site_state','')=${f.site_state})
      AND (${f.written}::text IS NULL OR ${WRITTEN}=${f.written})
      AND (${f.theme}::text IS NULL OR ${f.theme}=ANY(regexp_split_to_array(trim(coalesce(data->>'themes','')), '\\s*,\\s*')))
      AND (${f.fresh === null}::boolean OR CASE WHEN ${f.fresh?.silent ?? false}::boolean THEN NOT ${WORDS} WHEN ${f.fresh?.undated ?? false}::boolean THEN ${WORDS} AND ${DAY} IS NULL ELSE ${WORDS} AND (${f.fresh?.from ?? null}::text IS NULL OR ${DAY}>=${f.fresh?.from ?? null}) AND (${f.fresh?.until ?? null}::text IS NULL OR ${DAY}<${f.fresh?.until ?? null}) AND ${DAY} IS NOT NULL END)
      AND (${f.has}::text IS NULL OR CASE ${f.has}::text WHEN 'email' THEN ${HAS_EMAIL} WHEN 'words' THEN ${WORDS} WHEN 'dated' THEN ${TRIGGER} IS NOT NULL WHEN 'sells' THEN ${SELLS} WHEN 'site' THEN ${SITE} WHEN 'size' THEN ${SIZE} END)
      AND (NOT ${f.waiting}::boolean OR coalesce(data->>'owes','')='us')
      AND (${q}::text IS NULL OR concat_ws(' ', name, email, company, role, data->>'headline', data->>'city', data->>'why', data->>'sells', coalesce(data->>'quote', data->>'comment'), data->>'answer', data->>'asks') ILIKE ${q}) ${this.reached("list_row", "list_row")}`;
  }

  /**
   * The ids of one list's rows the filters keep, in the order they are read: those who answered first, then the latest
   * written to, then the hottest and fullest record, then by `rank`. The page slices it and reads only its own rows.
   */
  async listOrder(list: string, f: ListFilter): Promise<string[]> {
    const facts = Object.keys(f.facts).length ? sql`AND NOT EXISTS (SELECT 1 FROM jsonb_each_text(${JSON.stringify(f.facts)}::jsonb) f WHERE ${HELD}<>f.value)` : raw("");
    return (await this.q<{ id: string }>`SELECT id FROM list_row WHERE ${this.kept(list, f)} ${facts}
      ORDER BY CASE WHEN ${f.waiting}::boolean AND ${f.sort}::text IS NULL THEN CASE WHEN coalesce(data->>'hold','')<>'' THEN 1 WHEN coalesce(data->>'draft','')<>'' THEN 0 ELSE 2 END END,
        CASE WHEN ${f.sort}::text='next' THEN data->>'group' END NULLS LAST, CASE WHEN ${f.sort}::text='next' THEN ${TRIGGER} END DESC NULLS LAST, CASE WHEN ${f.sort}::text='next' THEN ${FIT} END DESC NULLS LAST,
        CASE WHEN ${f.sort}::text='heat' THEN ${HEAT} END NULLS LAST, CASE WHEN ${f.sort}::text='heat' THEN ${COMPLETE} END DESC NULLS LAST,
        CASE WHEN ${f.sort}::text IS NULL THEN coalesce(data->>'owes','')<>'us' END, CASE WHEN ${f.sort}::text IS NULL THEN array_position(ARRAY['interested','replied','no'], ${STANDING}) END NULLS LAST,
        CASE WHEN ${f.sort}::text='fit' THEN ${FIT} END DESC NULLS LAST, CASE WHEN ${f.sort}::text='latest' THEN ${DAY} END DESC NULLS LAST, CASE WHEN ${f.sort}::text IS NULL THEN last_at END DESC NULLS LAST,
        CASE WHEN ${f.sort}::text IS NULL THEN ${HEAT} END NULLS LAST, CASE WHEN ${f.sort}::text IS NULL THEN ${COMPLETE} END DESC NULLS LAST,
        ${RANK} NULLS LAST, data->>'group' NULLS LAST, name, id`).map((r) => r.id);
  }

  /**
   * How many of the rows kept hold each value of these facts, each fact counted as if its own filter were lifted.
   * `miss`: the one filter these rows fail ("" none); `key` "": the rows themselves.
   */
  async listFactCounts(list: string, f: ListFilter, keys: readonly string[]): Promise<{ miss: string; key: string; value: string; n: number }[]> {
    const miss = Object.keys(f.facts).length ? sql`ARRAY(SELECT f.key FROM jsonb_each_text(${JSON.stringify(f.facts)}::jsonb) f WHERE ${HELD}<>f.value)` : raw("'{}'::text[]");
    return this.q`WITH k AS MATERIALIZED (SELECT persona, country, data, ${miss} AS miss FROM list_row WHERE ${this.kept(list, f)})
      SELECT coalesce(miss[1],'') AS miss, e.key, e.value, count(*)::int AS n
      FROM k, LATERAL (
        SELECT d.key, d.value FROM jsonb_each_text(k.data) d WHERE d.key=ANY(${keys as string[]}::text[])
        UNION ALL VALUES ('persona', nullif(k.persona,'unknown')), ('country', k.country), ('', '-')
      ) e
      WHERE cardinality(miss)<=1 AND coalesce(e.value,'')<>'' AND (cardinality(miss)=0 OR e.key='' OR e.key=miss[1])
      GROUP BY 1,2,3`;
  }

  /**
   * How full one list's records are, those set aside left out: under `""` the rows (`n`) and the full ones
   * (`unknown`: `complete` 100); then for each key of `data` how many rows say something (`n`), of which `Not known`; a
   * column is named `:email`, `:country`, …; each thing `still_missing` names (a comma list, `Nothing` when full) is
   * `?` and its name, `n` the rows that lack it.
   */
  async listFill(list: string): Promise<{ key: string; n: number; unknown: number }[]> {
    return this.q`WITH r AS MATERIALIZED (SELECT data, email, linkedin, role, company, country, nullif(persona,'unknown') AS persona FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} AND state<>'skipped')
      SELECT '' AS key, count(*)::int AS n, count(*) FILTER (WHERE data->>'complete'='100')::int AS unknown FROM r
      UNION ALL SELECT d.key, count(*)::int, count(*) FILTER (WHERE d.value='Not known')::int FROM r, jsonb_each_text(r.data) d WHERE d.value<>'' GROUP BY 1
      UNION ALL SELECT c.key, count(*) FILTER (WHERE c.value<>'')::int, 0 FROM r, LATERAL (VALUES (':email', r.email), (':linkedin', r.linkedin), (':role', r.role), (':company', r.company), (':country', r.country), (':persona', r.persona)) c(key, value) GROUP BY 1
      UNION ALL SELECT '?' || m.item, count(*)::int, 0 FROM r, regexp_split_to_table(r.data->>'still_missing', '\\s*,\\s*') m(item) WHERE m.item NOT IN ('', 'Nothing') GROUP BY 1`;
  }

  /** Every key any row of a list carries. */
  async listKeys(list: string): Promise<string[]> {
    return (await this.q<{ key: string }>`SELECT DISTINCT k AS key FROM list_row, jsonb_object_keys(data) k WHERE workspace_id=${this.workspace} AND list=${list} ORDER BY 1`).map((r) => r.key);
  }

  /** These rows of one list, in the order asked. */
  async listRows(list: string, ids: string[]): Promise<(ListRowRow & { standing: ListStanding })[]> {
    if (!ids.length) return [];
    const rows = await this.q<ListRowRow & { standing: ListStanding }>`SELECT ${LIST_ROW}, ${STANDING} AS standing FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} AND id=ANY(${ids}::text[]) ${this.reached("list_row", "list_row")}`;
    const by = new Map(rows.map((r) => [r.id, r]));
    return ids.flatMap((id) => by.get(id) ?? []);
  }

  /** How a list's rows divide, over the whole list: what its sieve and its filters are made of. */
  async listFacets(list: string): Promise<ListFacet[]> {
    return this.q<ListFacet>`SELECT ${PERSONA} AS persona, country, data->>'group' AS "group", data->>'channel' AS channel, ${AUDIT} AS audit, ${EMAIL} AS email, ${SOURCE} AS source, data->>'site_fit' AS site_fit, data->>'site_state' AS site_state, ${WRITTEN} AS written, CASE WHEN state='skipped' THEN data->>'aside' END AS reason, ${STANDING} AS state, count(*)::int AS n, count(*) FILTER (WHERE data->>'email_at'='Their own business' AND ${HAS_EMAIL})::int AS safe, count(*) FILTER (WHERE NOT ${HAS_EMAIL} AND linkedin IS NOT NULL)::int AS linkedin_only
      FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} GROUP BY 1,2,3,4,5,6,7,8,9,10,11,12`;
  }

  /** What a list's report is made of. */
  async listProfiles(list: string): Promise<ListProfile[]> {
    return this.q<ListProfile>`SELECT ${PERSONA} AS persona, country, data->>'group' AS "group", ${EMAIL} AS email, ${AUDIT} AS audit, ${SOURCE} AS source, data->>'themes' AS themes, ${DAY} AS day, ${WORDS} AS words, ${HAS_EMAIL} AS "hasEmail", ${TRIGGER} IS NOT NULL AS dated, ${SELLS} AS sells, ${SITE} AS site, ${SIZE} AS size, CASE WHEN state='skipped' THEN data->>'aside' END AS aside, ${QUALITY} AS quality, data->>'missing' AS missing, ${STANDING} AS state, count(*)::int AS n
      FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} GROUP BY 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18`;
  }

  /** Of these rows of a list, those already written to (their state is not the user's to change). */
  async listWritten(list: string, ids: string[]): Promise<Set<string>> {
    return new Set((await this.q<{ id: string }>`SELECT id FROM list_row WHERE workspace_id=${this.workspace} AND list=${list} AND id=ANY(${ids}::text[]) AND state NOT IN ('ready','skipped')`).map((r) => r.id));
  }

  /** How many rows each persona has on each list. */
  async personaCounts(): Promise<{ persona: string; list: string; state: ListStanding; n: number; verified: number }[]> {
    return this.q`SELECT ${PERSONA} AS persona, list, ${STANDING} AS state, count(*)::int AS n, count(*) FILTER (WHERE ${EMAIL}='verified')::int AS verified FROM list_row WHERE workspace_id=${this.workspace} AND ${PERSONA} IS NOT NULL GROUP BY 1,2,3`;
  }

  /** The themes of one persona's people, those set aside left out. */
  async personaThemes(persona: string): Promise<{ themes: string | null; n: number }[]> {
    return this.q`SELECT data->>'themes' AS themes, count(*)::int AS n FROM list_row WHERE workspace_id=${this.workspace} AND ${PERSONA}=${persona} AND state<>'skipped' GROUP BY 1`;
  }

  /** The first of one persona still to write to, on every list: group, then rank. */
  async personaReady(persona: string, limit: number): Promise<(ListRowRow & { standing: ListStanding })[]> {
    return this.q<ListRowRow & { standing: ListStanding }>`SELECT ${LIST_ROW}, ${STANDING} AS standing FROM list_row WHERE workspace_id=${this.workspace} AND ${PERSONA}=${persona} AND ${STANDING}='ready' ORDER BY data->>'group' NULLS LAST, ${RANK} NULLS LAST, name, list, id LIMIT ${limit}`;
  }

  /** Persona cards, each replaced whole by the same id; a card said again as it is, is not written. */
  async savePersonas(cards: { id: string; name: string; data: unknown }[], actor: string, nowIso: string): Promise<number> {
    const once = [...new Map(cards.map((c) => [c.id, c])).values()].map((c) => ({ id: c.id, name: c.name, data: JSON.stringify(c.data) }));
    return (await this.q`INSERT INTO persona AS p (workspace_id, id, name, data, updated_at, updated_by)
      SELECT ${this.workspace}, x.id, x.name, x.data::jsonb, ${nowIso}, ${actor} FROM json_to_recordset(${JSON.stringify(once)}::json) AS x(id text, name text, data text)
      ON CONFLICT(workspace_id,id) DO UPDATE SET name=excluded.name, data=excluded.data, updated_at=excluded.updated_at, updated_by=excluded.updated_by
      WHERE (p.name, p.data) IS DISTINCT FROM (excluded.name, excluded.data) RETURNING 1`).length;
  }

  async personas(): Promise<PersonaRow[]> {
    return this.q<PersonaRow>`SELECT id, name, data::text AS data, updated_at, updated_by FROM persona WHERE workspace_id=${this.workspace} ORDER BY name, id`;
  }

  /** Every list somebody is on: by their key, and by an email address or a LinkedIn one. */
  async onLists(ref: { person?: string; email?: string | null; linkedinUrl?: string | null }): Promise<ListRowRow[]> {
    return this.q<ListRowRow>`SELECT ${LIST_ROW} FROM list_row WHERE workspace_id=${this.workspace} AND (person=${ref.person ?? null} OR email=${lower(ref.email)} OR linkedin=${linkedinSlug(ref.linkedinUrl)}) ${this.reached("list_row", "list_row")} ORDER BY last_at DESC NULLS LAST, list`;
  }

  /** Every list row holding a draft or a hold on one, for a page that says who has them; matched to a person as `onLists` does. */
  async replyRows(): Promise<ListRowRow[]> {
    return this.q<ListRowRow>`SELECT ${LIST_ROW} FROM list_row WHERE workspace_id=${this.workspace} AND (data->>'draft' <> '' OR data->>'hold' <> '') ${this.reached("list_row", "list_row")} ORDER BY last_at DESC NULLS LAST, list`;
  }

  // ---- recorded calls

  /** A call as its recorder gave it, once per `externalId`: true when it was new. */
  async saveCall(c: CallInput, nowIso: string): Promise<boolean> {
    return (await this.q`INSERT INTO call(workspace_id,source,external_id,at,duration_s,answered,title,summary,transcript,recording,participants,logged_at)
      VALUES(${this.workspace},${c.source},${c.externalId},${c.at},${c.durationS},${c.answered ? 1 : 0},${c.title},${c.summary},${c.transcript},${c.recording},${JSON.stringify(c.participants)},${nowIso})
      ON CONFLICT DO NOTHING RETURNING seq`).length === 1;
  }

  /** The recording and transcript of the calls behind these external ids (`call:<id>`). */
  async calls(externalIds: string[]): Promise<CallRow[]> {
    if (!externalIds.length) return [];
    return this.q<CallRow>`SELECT external_id, transcript, recording FROM call c WHERE workspace_id=${this.workspace} AND external_id = ANY(${externalIds}::text[]) ${this.reached('"call"', "c")} ORDER BY at`;
  }

  /** Who else holds these phones, emails or LinkedIn profiles, in a record or as a sure or likely point, unless said not theirs (`wrong`): `kind\nvalue` → people. */
  async holders(points: { kind: string; value: string }[], except: string): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    if (!points.length) return out;
    // Each kind is asked of its own index (the records' email, LinkedIn address and phone, a point's kind and value): never every record of the book.
    const of = (kind: string) => points.filter((p) => p.kind === kind).map((p) => p.value);
    const rows = await this.q<{ k: string; person: string }>`SELECT DISTINCT k, person FROM (
        SELECT 'phone' || chr(10) || phone AS k, person FROM record WHERE workspace_id=${this.workspace} AND phone IS NOT NULL AND phone = ANY(${of("phone")}::text[])
        UNION ALL SELECT 'email' || chr(10) || email, person FROM record WHERE workspace_id=${this.workspace} AND email = ANY(${of("email")}::text[])
        UNION ALL SELECT 'linkedin' || chr(10) || linkedin, person FROM record WHERE workspace_id=${this.workspace} AND linkedin = ANY(${of("linkedin")}::text[])
        UNION ALL SELECT c.kind || chr(10) || c.value, c.person FROM unnest(${points.map((p) => p.kind)}::text[], ${points.map((p) => p.value)}::text[]) AS p(kind, value)
          JOIN contact c ON c.workspace_id=${this.workspace} AND c.kind=p.kind AND c.value=p.value WHERE c.confidence IN ('sure','likely')
      ) x WHERE person<>${except}
      AND NOT EXISTS (SELECT 1 FROM contact w WHERE w.workspace_id=${this.workspace} AND w.person=x.person AND w.kind || chr(10) || w.value = x.k AND w.confidence='wrong')`;
    for (const r of rows) out.get(r.k)?.push(r.person) ?? out.set(r.k, [r.person]);
    return out;
  }

  // ---- passes

  async recordSync(source: string, at: string, people: number, ms: number, error: string | null) {
    await this.q`INSERT INTO sync(workspace_id,source,at,people,ms,error) VALUES(${this.workspace},${source},${at},${people},${ms},${error})`;
  }

  /** Each source's last pass, its last pass without an error, and its last error. */
  async passes(): Promise<{ source: string; lastAt: string | null; lastSuccessAt: string | null; lastError: string | null }[]> {
    return this.q`SELECT source, max(at) AS "lastAt", max(CASE WHEN error IS NULL THEN at END) AS "lastSuccessAt",
      (SELECT error FROM sync x WHERE x.workspace_id=s.workspace_id AND x.source=s.source ORDER BY seq DESC LIMIT 1) AS "lastError"
      FROM sync s WHERE workspace_id=${this.workspace} GROUP BY workspace_id, source`;
  }

  /**
   * Each source's last event, as it happened (never later than now: a planned day is not an event): the newest signal
   * it gave, line its connector wrote, call it recorded or record it first showed. A source's own name, as configured.
   */
  async sourceEvents(nowIso: string): Promise<{ source: string; lastAt: string }[]> {
    return this.q`SELECT source, max(at) AS "lastAt" FROM (
        SELECT source, at FROM signal WHERE workspace_id=${this.workspace}
        UNION ALL SELECT substr(actor, 11), at FROM touch WHERE workspace_id=${this.workspace} AND removed=0 AND actor LIKE 'connector:%'
        UNION ALL SELECT source, at FROM call WHERE workspace_id=${this.workspace}
        UNION ALL SELECT source, first_seen_at FROM record WHERE workspace_id=${this.workspace}
      ) e WHERE at <= ${nowIso} GROUP BY source`;
  }

  /** What the members' own assistants collected (a mailbox, WhatsApp), by channel: lines and the newest as it happened. */
  async collected(nowIso: string): Promise<{ channel: string; lines: number; lastAt: string }[]> {
    return this.q`SELECT channel, count(*)::int AS lines, max(at) AS "lastAt" FROM touch t WHERE workspace_id=${this.workspace} AND removed=0 AND by='collector' AND actor NOT LIKE 'connector:%' AND at <= ${nowIso}
      AND NOT EXISTS (SELECT 1 FROM touch c WHERE c.supersedes=t.seq) GROUP BY channel ORDER BY 3 DESC`;
  }

  // ---- any channel (`core/book/any.ts`)

  async doors(): Promise<ChannelRow[]> {
    return this.q<ChannelRow>`SELECT name, preset, mapping::text AS mapping, created_by, created_at, updated_at FROM channel WHERE workspace_id=${this.workspace} ORDER BY created_at, name`;
  }

  async door(name: string): Promise<ChannelRow | null> {
    return (await this.q<ChannelRow>`SELECT name, preset, mapping::text AS mapping, created_by, created_at, updated_at FROM channel WHERE workspace_id=${this.workspace} AND name=${name}`)[0] ?? null;
  }

  /** A door made, or its mapping replaced (`mapping` null: none yet, what arrives waits). */
  async saveDoor(c: { name: string; preset: string | null; mapping: unknown | null }, actor: string, nowIso: string) {
    const mapping = c.mapping === null ? null : JSON.stringify(c.mapping);
    await this.q`INSERT INTO channel(workspace_id,name,preset,mapping,created_by,created_at,updated_at) VALUES(${this.workspace},${c.name},${c.preset},${mapping},${actor},${nowIso},${nowIso})
      ON CONFLICT(workspace_id,name) DO UPDATE SET preset=excluded.preset, mapping=excluded.mapping, updated_at=excluded.updated_at`;
  }

  /** One event that arrived: its row's seq, or null when the door already took this `externalId`. */
  async takeIn(r: { channel: string; externalId: string; status: InboxStatus; person: string | null; mapped: unknown | null; payload: string | null }, nowIso: string): Promise<number | null> {
    const rows = await this.q<{ seq: number }>`INSERT INTO inbox(workspace_id,channel,external_id,received_at,status,person,mapped,payload)
      VALUES(${this.workspace},${r.channel},${r.externalId},${nowIso},${r.status},${r.person},${r.mapped === null ? null : JSON.stringify(r.mapped)},${r.payload}) ON CONFLICT DO NOTHING RETURNING seq`;
    return rows[0]?.seq ?? null;
  }

  /** What became of an event that waited (a stranger since found). */
  async settleIn(seq: number, r: { status: InboxStatus; person: string | null; mapped: unknown | null }) {
    await this.q`UPDATE inbox SET status=${r.status}, person=${r.person}, mapped=${r.mapped === null ? null : JSON.stringify(r.mapped)} WHERE workspace_id=${this.workspace} AND seq=${seq}`;
  }

  /** A payload that waited for a mapping and was read again as its events: the waiting row goes. */
  async dropIn(seq: number) {
    await this.q`DELETE FROM inbox WHERE workspace_id=${this.workspace} AND seq=${seq}`;
  }

  /** A door's newest events, the newest first. */
  async inbox(channel: string, limit: number): Promise<InboxRow[]> {
    return this.q<InboxRow>`SELECT seq, channel, external_id, received_at, status, person, ${this.shown("mapped::text")} AS mapped, ${this.shown("payload")} AS payload FROM inbox i WHERE workspace_id=${this.workspace} AND channel=${channel} ORDER BY seq DESC LIMIT ${limit}`;
  }

  /** The events that wait because several people hold their only key, this person one of them; the newest first. */
  async sharedWith(person: string, limit: number): Promise<{ channel: string; received_at: string; mapped: string; others: string[] }[]> {
    return this.q`SELECT i.channel, i.received_at, i.mapped::text AS mapped, ARRAY(SELECT c FROM jsonb_array_elements_text(i.mapped::jsonb->'candidates') c WHERE c <> ${person}) AS others
      FROM inbox i WHERE i.workspace_id=${this.workspace} AND i.status='stranger' AND i.mapped::jsonb->'candidates' @> to_jsonb(${person}::text)
      AND ${this.shown("true")} ORDER BY i.seq DESC LIMIT ${limit}`;
  }

  /** The events that wait, the oldest first: strangers (nobody holds their keys) or payloads no mapping read yet. */
  async waitingIn(status: "stranger" | "unmapped", channel?: string, limit = 200, asked = false): Promise<InboxRow[]> {
    // The work of settling reads every event whole; an answer (`asked`) only what its reader may.
    const mapped = asked ? this.shown("mapped::text") : raw("mapped::text");
    const payload = asked ? this.shown("payload") : raw("payload");
    return this.q<InboxRow>`SELECT seq, channel, external_id, received_at, status, person, ${mapped} AS mapped, ${payload} AS payload FROM inbox i WHERE workspace_id=${this.workspace} AND status=${status}
      AND (${channel ?? null}::text IS NULL OR channel=${channel ?? null}) ORDER BY seq LIMIT ${limit}`;
  }

  /** Per door: how many events by what became of them, and the newest. */
  async inboxCounts(): Promise<{ channel: string; status: InboxStatus; n: number; lastAt: string }[]> {
    return this.q`SELECT channel, status, count(*)::int AS n, max(received_at) AS "lastAt" FROM inbox WHERE workspace_id=${this.workspace} GROUP BY channel, status`;
  }

  /** Whether any door of the workspace has received an event yet. */
  async inboxEver(): Promise<boolean> {
    return (await this.q<{ one: number }>`SELECT 1 AS one FROM inbox WHERE workspace_id=${this.workspace} LIMIT 1`).length > 0;
  }

  /** A door keeps the body of its newest `bodies` events (and of what still waits for a mapping, among its newest `rows`), and `rows` events in all; a stranger stays until settled. */
  async pruneIn(channel: string, bodies: number, rows: number) {
    const w = this.workspace;
    await this.q`UPDATE inbox SET payload=NULL WHERE workspace_id=${w} AND channel=${channel} AND payload IS NOT NULL
      AND seq NOT IN (SELECT seq FROM inbox WHERE workspace_id=${w} AND channel=${channel} ORDER BY seq DESC LIMIT ${bodies})
      AND (status<>'unmapped' OR seq NOT IN (SELECT seq FROM inbox WHERE workspace_id=${w} AND channel=${channel} ORDER BY seq DESC LIMIT ${rows}))`;
    await this.q`DELETE FROM inbox WHERE workspace_id=${w} AND channel=${channel} AND status<>'stranger' AND seq NOT IN (SELECT seq FROM inbox WHERE workspace_id=${w} AND channel=${channel} ORDER BY seq DESC LIMIT ${rows})`;
  }

  /** A handle of a channel (`slack:U123`) is this person's from now on: an exact key like any other (`findPerson`). Held by somebody else, it stays theirs: false. */
  async linkHandle(handle: string, person: string): Promise<boolean> {
    await this.addAlias(handle, person);
    return (await this.findPerson(handle)) === person;
  }


  // ---- the assistant's own SELECT

  /**
   * One SELECT of the assistant's, as the role that only reads, on its own connection: the database shows it the
   * book tables and, of them, this workspace's rows alone (`schema.ts`, "The SQL door"). It runs as a cursor, so
   * it is one SELECT or nothing, and only `limit` rows are ever read. Rows alone bound nothing (one cell can be a
   * gigabyte), so the bytes are counted as they arrive and past `SQL_BYTES` the connection is dropped, before the
   * answer is ever held. A cell read from outside text (or computed, so its origin is unknown) comes back fenced.
   */
  async query(sql: string, limit: number): Promise<{ columns: string[]; rows: Record<string, unknown>[]; truncated: boolean }> {
    if (!/^(\s|--[^\n]*\n|\/\*[\s\S]*?\*\/)*(select|with|values|table|\()/i.test(sql)) throw new Error("only a SELECT reads the book: this statement is not one");
    if (OFF_THE_BOOK.test(sql)) throw new Error("this SELECT names something outside the book (a `pg_` name, a setting, a function that runs SQL from text, a `U&` escape)");
    const door = await reader(this.db);
    const origin = (await this.catalogue()).origins;
    const c = await door.pool.connect();
    const { stream } = (c as unknown as { connection: { stream: Duplex } }).connection;
    let read = 0;
    const count = (chunk: Buffer) => {
      if ((read += chunk.length) <= SQL_BYTES || stream.destroyed) return;
      // The client says so as an event too, which would end the process unheard. It is discarded below.
      c.on("error", () => {});
      stream.destroy();
    };
    try {
      await c.query("BEGIN READ ONLY");
      stream.on("data", count);
      await c.query("SELECT set_config('book.scope', $1, true), set_config('book.viewer', $2, true)", [door.sign(this.workspace), this.viewer ? door.signViewer(this.workspace, this.viewer) : ""]);
      await c.query("SAVEPOINT asked");
      // The extended protocol takes one statement: a second one after a `;` is refused by the server.
      await c.query({ text: `DECLARE book_q NO SCROLL CURSOR FOR ${sql}`, queryMode: "extended" } as pg.QueryConfig);
      const res = await c.query({ text: `FETCH ${limit + 1} FROM book_q`, rowMode: "array", types: AS_TEXT });
      const origins = res.fields.map((f) => origin.get(`${f.tableID}.${f.columnID}`));
      // The workspace's own id is the same on every row and names nothing an assistant may use: a `SELECT *` leaves it out.
      const shown = res.fields.map((_, i) => i).filter((i) => !origins[i]?.endsWith(".workspace_id"));
      const columns = shown.map((i) => res.fields[i]!.name);
      const fenced = origins.map((o) => o === undefined || UNTRUSTED.includes(o));
      const rows = (res.rows as unknown[][]).slice(0, limit).map((row) => Object.fromEntries(shown.map((i) => [res.fields[i]!.name, typeof row[i] === "string" && fenced[i] ? fence(row[i] as string) : row[i]])));
      return { columns, rows, truncated: res.rows.length > limit };
    } catch (err) {
      if (read > SQL_BYTES) throw new Error(`the answer is over ${SQL_BYTES / 1e6} MB: select fewer or shorter columns (\`left(text, 500)\`), or add a LIMIT`);
      throw err;
    } finally {
      stream.off("data", count);
      // The reader's connections are shared by every workspace: nothing a statement took for the session (an advisory
      // lock outlives a rollback) is left on one. Released in the same transaction, so on the same server connection
      // behind a pooler; a connection that cannot answer is closed, which releases them too.
      const clean = await c.query("ROLLBACK TO SAVEPOINT asked; SELECT pg_advisory_unlock_all(); ROLLBACK").then(() => true, () => false);
      c.release(clean ? undefined : true);
    }
  }

  /** A line's id as an assistant reads it: this workspace's own, saying nothing of how many lines every book holds. */
  lineOf(seq: string | number): string {
    return `l${sha(`${this.workspace}:${seq}`).slice(0, 10)}`;
  }

  /** The book's tables and their columns, in order: what an assistant's SELECT may name, told when one names something else. */
  async bookColumns(): Promise<Record<string, string[]>> {
    return (await this.catalogue()).columns;
  }

  /** The book's columns, read once a pool. */
  private async catalogue(): Promise<{ columns: Record<string, string[]>; origins: Map<string, string> }> {
    const held = this.db as Db & { catalogue?: { columns: Record<string, string[]>; origins: Map<string, string> } };
    if (held.catalogue) return held.catalogue;
    const rows = (await this.db.pool.query<{ t: number; n: number; relname: string; attname: string }>(
      "SELECT c.oid::int AS t, a.attnum::int AS n, c.relname, a.attname FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid WHERE c.relname = ANY($1) AND c.relnamespace = current_schema()::regnamespace AND a.attnum > 0 AND NOT a.attisdropped ORDER BY c.relname, a.attnum",
      [[...BOOK_TABLES]],
    )).rows;
    const columns: Record<string, string[]> = {};
    for (const r of rows) if (r.attname !== "workspace_id") (columns[r.relname] ??= []).push(r.attname);
    return (held.catalogue = { columns, origins: new Map(rows.map((r) => [`${r.t}.${r.n}`, `${r.relname}.${r.attname}`])) });
  }
}

/**
 * A WORKSPACE DELETED, every row of it: the book, its channels, its keys (so no key opens anything again), its
 * members, secrets, files, grants, aliases and the workspace itself, in one transaction. Here because the book's
 * tables are this file's; every table that carries `workspace_id` is emptied of it, so a table added later is too.
 */
export async function eraseWorkspace(d: Db, workspaceId: string): Promise<boolean> {
  return transaction(d, async (c) => {
    const tables = (await c.query<{ table_name: string }>("SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t ON t.table_schema=c.table_schema AND t.table_name=c.table_name WHERE c.table_schema=current_schema() AND t.table_type='BASE TABLE' AND c.column_name='workspace_id' ORDER BY c.table_name")).rows;
    for (const { table_name } of tables) await c.query(`DELETE FROM "${table_name.replace(/"/g, "")}" WHERE workspace_id=$1`, [workspaceId]);
    await c.query("DELETE FROM login_link WHERE email=$1", [`open:${workspaceId}`]);
    return (await c.query("DELETE FROM workspace WHERE id=$1", [workspaceId])).rowCount === 1;
  });
}
