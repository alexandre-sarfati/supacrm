import type { Config } from "../config.ts";
import { fileUrl, rulebookFor } from "../config.ts";
import { factsOfFeed } from "@gtmsync/rules/feed";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { churnRiskOf, closedOf, customerProofOf, emailKindOf, isSupport, pipelineOf, supportCaseOf } from "@gtmsync/rules";
import type { Channel, Identity, Outcome, PersonFacts, Pipeline, Rulebook, ChurnRisk, Signal, SupportCase, Touch } from "@gtmsync/rules";
import { APART_FIELD, MERGE_PLAY, PERSONAL_ALL, PERSONAL_FIELD } from "@gtmsync/db";
import { properCompany, properName } from "./identity.ts";
import type { RecordRow, Store, StoryRow, FactRow } from "@gtmsync/db";

/** A signal older than this is history: the rules do not read it. */
export const SIGNAL_DAYS = 90;

export const IDENTITY_FIELDS = ["name", "email", "country", "city", "language", "linkedinUrl", "role", "company", "companySite", "persona"] as const;

const EMPTY: Identity = { name: null, email: null, emailKind: null, country: null, city: null, language: null, linkedinUrl: null, role: null, company: null, companySite: null, persona: null };

const NO_ACCOUNT: Omit<PersonFacts, "key" | "identity" | "signals" | "touches"> = {
  accountId: null,
  flags: [],
  signedUpAt: null,
  everTrial: false,
  everPaid: false,
  paying: false,
  inTrial: false,
  usage: { lastActiveAt: null, metrics: {} },
  money: { plan: null, topUps: [], mrrEur: 0, wouldPayEur: 0, nextCharge: null, freePeriod: false, trialEndsAt: null, cardFailedAt: null, cancelAt: null, cancelAskedAt: null, stayOfferTakenAt: null, trialCancelling: false },
};

/** Who a line the collector read is written by (`touch.by`), beside `agent` and `human`. */
export const COLLECTOR = "collector";

export const touchOf = (t: StoryRow): Touch => ({
  id: String(t.seq),
  playId: t.play,
  channel: t.channel as Channel,
  outcome: t.outcome as Outcome,
  note: t.note,
  by: t.owner,
  at: new Date(t.at),
  ...(t.written_at ? { createdAt: new Date(t.written_at) } : {}),
  externalId: t.external_id,
  ...(t.by === COLLECTOR ? { collected: true as const } : {}),
});

export type Personal = { channels: string[]; by: string; at: string; because: string | null };
/** A reader's name of a channel (a checkpoint's) as the story's lines name it. */
const LINE_CHANNEL: Record<string, string> = { gmail: "email", campaigns: "email", calls: "call", calendar: "meeting" };
export const personalCovers = (p: Personal | null | undefined, channel: string): boolean => !!p && (p.channels.includes(PERSONAL_ALL) || p.channels.includes(LINE_CHANNEL[channel] ?? channel));

/** What stands of the members' marks (the newest of each, `Store.facts`): everything any of them holds, said by whoever said it first. */
function personalOf(facts: readonly FactRow[]): Personal | null {
  const held = facts.filter((f) => f.field === PERSONAL_FIELD && f.value);
  if (!held.length) return null;
  const words = [...new Set(held.flatMap((f) => f.value!.split(" ")))];
  const channels = words.includes(PERSONAL_ALL) ? [PERSONAL_ALL] : words;
  const first = held.find((f) => f.value!.split(" ").includes(channels[0]!))!;
  return { channels, by: first.actor, at: held.reduce((at, f) => (f.at > at ? f.at : at), first.at), because: first.source };
}
export const whollyPersonal = (p: Personal | null | undefined): boolean => !!p && p.channels.includes(PERSONAL_ALL);

/** What the book knows of one person beyond the rules' facts: where they were seen, and what their sources said. */
type PersonExtra = { sources: string[]; firstSeenAt: Date | null; said: { source: string; facts: unknown }[]; extra: Record<string, unknown>; otherAccounts: OtherAccount[]; merged: string[]; /** The rows a person said are somebody else, whatever their name (`merge` with `apart`). */ apart: string[]; /** What a member said is personal with them; null when nothing is. */ personal: Personal | null; /** Their photo: the workspace's own small copy (`log` `facts.avatar`), as an address a page loads. Null when none is kept, or their profile shows none. */ avatar: string | null };
/** A second account of the product held by the same human (merged by hand): shown, never ranked. */
type OtherAccount = { id: string; email: string | null; paying: boolean; inTrial: boolean; mrrEur: number; lastActiveAt: string | null };

/** The account the rules read when one human holds several: the paying one, else the one in trial, else one that paid, else the last used, else the first seen. */
function mainAccount(accounts: { row: RecordRow; feed: FeedPerson }[]) {
  const weight = (f: FeedPerson) => (f.paying ? 4 : f.inTrial ? 3 : f.everPaid ? 2 : 0);
  return [...accounts].sort((a, b) => weight(b.feed) - weight(a.feed) || (b.feed.usage.lastActiveAt ?? "").localeCompare(a.feed.usage.lastActiveAt ?? ""))[0];
}

/** The oldest moment a loaded signal has. */
const signalsSince = (now: Date) => new Date(now.getTime() - SIGNAL_DAYS * 86_400_000).toISOString();

/** The fact `kept:<field>`: the record whose value of that field a merge kept, read before the others (`recordId`). */
export const KEPT_FIELD = "kept:";
export const recordId = (r: { source: string; source_id: string }) => `${r.source} ${r.source_id}`;

type Lead = { row: RecordRow; data: Record<string, unknown> };
/** A person's leads, the most recently read first. */
export const leadsOf = (records: readonly RecordRow[]): Lead[] => records.filter((r) => r.kind === "lead").sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((row) => ({ row, data: JSON.parse(row.data) as Record<string, unknown> }));

/** The lead a field is read from: the one a merge kept (`kept`, its `recordId`) while it gives the field, else the most recently read that does. */
export function leadFor(leads: readonly Lead[], field: string, kept?: string | null): Lead | undefined {
  const gives = (l: Lead) => typeof l.data[field] === "string" && l.data[field] !== "";
  return (kept ? leads.find((l) => recordId(l.row) === kept && gives(l)) : undefined) ?? leads.find(gives);
}

/** `support`: each person's lines of the play `support`, kept out of `facts.touches` (the sales rules never read them). */
export type People = { facts: PersonFacts[]; extra: Map<string, PersonExtra>; support: Map<string, Touch[]>; leftOut: number };

function group<T extends { person: string }>(rows: T[]): Map<string, T[]> {
  const by = new Map<string, T[]>();
  for (const row of rows) by.get(row.person)?.push(row) ?? by.set(row.person, [row]);
  return by;
}

/** Every list and campaign somebody is on, each row with its list and how many emails it sends (null on a list of the user's). */
export async function listsOf(store: Store, ref: Parameters<Store["onLists"]>[0]) {
  const rows = await store.onLists(ref);
  if (!rows.length) return [];
  const lists = new Map((await store.lists()).map((l) => [l.id, l]));
  return rows.map((row) => {
    const list = lists.get(row.list)!;
    return { row, list, steps: list.steps === null ? null : (JSON.parse(list.steps) as unknown[]).length };
  });
}

/**
 * ONE PERSON, ONE SET OF FACTS, from everything the book holds: the product's account when they have one, the leads
 * the sources saw, the corrections written by hand, the signals and the touches of the ledger.
 *
 *   who they are   a correction wins; then the account; then each lead, the most recently read first, fills what is
 *                  still unknown. Nothing known is ever overwritten by a guess.
 *   two accounts   one human with two accounts of the product (merged by hand): the rules read one (`mainAccount`),
 *                  the other is listed beside it.
 *   as written     a name and a company are read as a person writes them (`identity.ts`): capitals, no mark, no tagline.
 *   left out       a lead tied to an account the feed does not list (staff, a test account): not a person to sell to.
 */
export async function loadPeople(store: Store, now: Date, only?: string): Promise<People> {
  const since = signalsSince(now);
  const [recordRows, signalRows, lines, factRows] = await store.together(() => store.records(only), () => store.signals(since, only), () => store.story(only), () => store.facts(only));
  const records = group(recordRows);
  const signals = group(signalRows);
  const touches = group(lines.filter((t) => t.play !== MERGE_PLAY));
  const merges = group(lines.filter((t) => t.play === MERGE_PLAY));
  const corrections = group(factRows);
  const people: People = { facts: [], extra: new Map(), support: new Map(), leftOut: 0 };

  for (const [key, mine] of records) {
    const accounts = mine.filter((r) => r.kind === "account").map((row) => ({ row, feed: JSON.parse(row.data) as FeedPerson }));
    const main = mainAccount(accounts);
    const account = main?.row;
    const leadData = leadsOf(mine);
    const leads = leadData.map((l) => l.row);
    if (!account && leads.some((l) => l.account_ref)) {
      people.leftOut++;
      continue;
    }
    const feed = main?.feed ?? null;
    const base = feed ? factsOfFeed(feed) : null;

    const corrected = new Map((corrections.get(key) ?? []).map((f) => [f.field, f.value]));
    const personal = personalOf(corrections.get(key) ?? []);
    const identity: Identity = { ...(base?.identity ?? EMPTY) };
    for (const field of IDENTITY_FIELDS) {
      if (corrected.has(field)) identity[field] = corrected.get(field) ?? null;
      else if (identity[field] === null) identity[field] = (leadFor(leadData, field, corrected.get(`${KEPT_FIELD}${field}`))?.data[field] as string | undefined) ?? null;
    }
    // A name and a company as a person writes them (`identity.ts`); what was corrected by hand stands as written.
    // A login is not a name: the lead `github:nora-quill` named `nora-quill` keeps it so.
    const login = leads.some((l) => l.source_id.includes(":") && l.source_id.slice(l.source_id.indexOf(":") + 1) === identity.name);
    if (!corrected.has("name") && !login) identity.name = properName(identity.name);
    if (!corrected.has("company")) identity.company = properCompany(identity.company);
    if (identity.emailKind === null || corrected.has("email")) identity.emailKind = identity.email ? emailKindOf(identity.email) : null;

    const lines = (touches.get(key) ?? []).map(touchOf);
    const outside = (signals.get(key) ?? []).map((s): Signal => ({ kind: s.kind, source: s.source, at: new Date(s.at), ...(s.count === null ? {} : { count: s.count }), ...(s.detail === null ? {} : { detail: s.detail }), ...(s.amount === null ? {} : { amount: Number(s.amount) }), ...(s.currency === null ? {} : { currency: s.currency }) }));
    people.facts.push({
      ...(base ?? NO_ACCOUNT),
      key,
      identity,
      signals: [...outside, ...(base?.signals.filter((s) => s.at.toISOString() >= since) ?? [])].sort((a, b) => b.at.getTime() - a.at.getTime()),
      touches: lines.filter((t) => !isSupport(t)),
    });
    if (lines.some(isSupport)) {
      people.support.set(key, lines.filter(isSupport));
      const helped = lines.filter((t) => isSupport(t) && t.outcome !== "planned" && t.outcome !== "replied").map((t) => t.at.getTime());
      if (helped.length) people.facts.at(-1)!.helpedAt = new Date(Math.max(...helped));
    }
    people.extra.set(key, {
      sources: [...new Set(mine.map((r) => r.source))],
      firstSeenAt: mine.length ? new Date(mine.map((r) => r.first_seen_at).sort()[0]!) : null,
      said: leadData.filter((l) => l.data.facts != null).map((l) => ({ source: l.row.source, facts: l.data.facts })),
      avatar: corrected.get("avatar")?.startsWith("/static/") ? fileUrl(corrected.get("avatar")!) : null,
      extra: feed?.extra ?? {},
      otherAccounts: accounts.filter((a) => a !== main).map(({ row, feed: f }) => ({ id: row.source_id, email: f.identity.email, paying: f.paying, inTrial: f.inTrial, mrrEur: f.money.mrrEur, lastActiveAt: f.usage.lastActiveAt })),
      apart: (corrected.get(APART_FIELD) ?? "").split(" ").filter(Boolean),
      personal,
      merged: (merges.get(key) ?? []).map((t) => `${t.at.slice(0, 10)}: ${t.note ?? ""}`).reverse(),
    });
  }
  return people;
}

/** `support`: everybody with an open support request (`rules/support.ts`), a verified customer or not: all of them off the sales board and the short list. */
export type Book = { rulebook: Rulebook; people: People; pipeline: Pipeline; briefed: Set<string>; /** When each person's newest brief was written. */ briefedAt: Map<string, Date>; support: Map<string, SupportCase> };

/** Everybody with an open request, and everybody who is a churn risk on the board (`rules/support.ts`). */
export function supportOf(rulebook: Rulebook, people: People, now: Date): { cases: Map<string, SupportCase>; churn: Map<string, ChurnRisk> } {
  const [cases, churn] = [new Map<string, SupportCase>(), new Map<string, ChurnRisk>()];
  const watched = new Set(rulebook.churn.signals);
  for (const p of people.facts) {
    const lines = people.support.get(p.key) ?? [];
    if (!lines.length && !(p.paying && p.signals.some((s) => watched.has(s.kind)))) continue;
    const risk = churnRiskOf(rulebook, p, lines, now);
    if (risk) churn.set(p.key, risk);
    const found = supportCaseOf(rulebook, p, lines, now);
    if (found) cases.set(p.key, found);
  }
  return { cases, churn };
}

/**
 * The book read last, per database and workspace, with the revision and the minute it was read at: a page or a call
 * that comes while nothing was written reads no table and ranks nobody again (`Store.revision`). A transaction reads its own.
 */
const KEPT = new WeakMap<object, Map<string, { at: string; book: Promise<Book> }>>();

/** The whole book read and ranked at one instant (within the minute, when nothing was written since it was read). */
export async function readBook(store: Store, cfg: Config, now: Date): Promise<Book> {
  if (store.inTx) return rankBook(store, cfg, now);
  const at = `${await store.revision()}:${Math.floor(now.getTime() / 60_000)}:${JSON.stringify(cfg)}`;
  const kept = KEPT.get(store.db) ?? KEPT.set(store.db, new Map()).get(store.db)!;
  // One book a member: what another marked personal is not in theirs.
  const mine = `${store.workspace}|${store.viewer ?? ""}`;
  const held = kept.get(mine);
  if (held?.at === at) return held.book;
  const book = rankBook(store, cfg, now);
  kept.set(mine, { at, book });
  book.catch(() => kept.get(mine)?.book === book && kept.delete(mine));
  return book;
}

async function rankBook(store: Store, cfg: Config, now: Date): Promise<Book> {
  const rulebook = rulebookFor(cfg);
  const spoke = Object.entries(rulebook.signals).flatMap(([kind, s]) => (s.spoke && kind !== "call_booked" ? [kind] : []));
  const [people, briefs, older] = await store.together(() => loadPeople(store, now), () => store.briefs(), () => store.lastBefore(signalsSince(now), spoke));
  for (const p of people.facts) {
    const at = older.get(p.key);
    if (at) p.wroteAt = new Date(at);
  }
  const briefed = new Set(briefs.map((b) => b.person));
  const { cases: support, churn } = supportOf(rulebook, people, now);
  // Off the short list: whoever has a request open (one person, one place). Closed after their last
  // word (`closedOf`, sales and support lines together): on it only with a next action planned.
  // And whoever a member said is wholly personal: a friend is not worked.
  const apart = new Set([...support.keys(), ...people.facts.filter((p) => whollyPersonal(people.extra.get(p.key)?.personal)).map((p) => p.key)]);
  const closed = new Set(people.facts.filter((p) => closedOf([...p.touches, ...(people.support.get(p.key) ?? [])])).map((p) => p.key));
  return { rulebook, people, pipeline: pipelineOf(rulebook, people.facts, briefed, now, apart, churn, closed), briefed, briefedAt: new Map(briefs.map((b) => [b.person, new Date(b.at)])), support };
}

/** What the repair list reads of one person's support side (`rules/invariants.ts`). */
export const supportSideOf = (book: Book, now: Date) => {
  const facts = new Map(book.people.facts.map((p) => [p.key, p]));
  return (key: string) => {
    const p = facts.get(key);
    return p ? { verified: customerProofOf(p, now).verified, open: book.support.get(key)?.request ?? null, lines: book.people.support.get(key) ?? [] } : undefined;
  };
};
