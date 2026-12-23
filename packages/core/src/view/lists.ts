/**
 * THE LISTS (`/people/lists`): every campaign and every list of the user's with what came of it, and one of them open:
 * who was read and set aside, the people a page at a time under the filters, and one of them open beside the list.
 * Counts come from SQL; who met and who pays are the book's own facts.
 */
import type { ListFacet, ListFilter, ListRowRow, ListStanding, Store } from "@gtmsync/db";
import { customerProofOf } from "@gtmsync/rules";
import { listsOf, readBook } from "../book/people.ts";
import type { Config } from "../config.ts";
import { shownOf } from "./board.ts";
import { cell } from "./book.ts";
import { FACT, FACT_KEYS, FACTS, factLabel, missingWords, UNKNOWN } from "./facts.ts";
import type { FactKey } from "./facts.ts";
import { cleanMail } from "./words.ts";
import { FRESH, freshRange, KNOWN, listReport } from "./list-report.ts";
import type { Fresh, ListReport } from "./list-report.ts";

export const LISTS_PAGE = 50;
/** What a count of a list opens: the states it is made of. */
export const LIST_SHOWN = { ready: ["ready"], emailed: ["sending", "finished", "replied", "interested", "no", "bounced", "unsubscribed"], replied: ["replied", "interested", "no"], interested: ["interested"], bounced: ["bounced"] } as const satisfies Record<string, readonly ListStanding[]>;
export type ListShown = keyof typeof LIST_SHOWN;
/** What the rows of an open list can be narrowed to (`?show=`); `null` states: everybody. */
const SHOWS = { ...LIST_SHOWN, waiting: null, aside: ["skipped"], known: ["known"], all: null } satisfies Record<string, readonly ListStanding[] | null>;
export type ListShow = keyof typeof SHOWS;
export const STATE_WORDS: Record<ListStanding, string> = { ready: "Not written to yet", known: "Already one of your people", sending: "Being written to", finished: "No answer", replied: "Replied", interested: "Interested", no: "Said no", bounced: "Bounced", unsubscribed: "Unsubscribed", skipped: "Set aside" };

/** The filters with a value each: `""` asks for the rows that have none. */
export const FACETS = ["persona", "country", "group", "channel", "audit", "email", "source", "site_fit", "site_state", "written"] as const;
export type Facet = (typeof FACETS)[number];
/** Every filter of the address: the facets, the closed facts, and what only the report or a chip sets. */
export const FILTERS = [...new Set<Facet | FactKey>([...FACETS, ...FACT_KEYS]), "theme", "fresh", "has", "reason"] as const;
export type Filter = (typeof FILTERS)[number];
export const SORTS = ["heat", "next", "rank", "fit", "latest"] as const;
export type Sort = (typeof SORTS)[number];
export type ListsQuery = { list: string | null; /** Left out: those waiting for us, else the people ready to be written to, or everybody on a campaign. */ show: ListShow | null; /** The list's report instead of its people. */ report: boolean; /** One person at a time, the whole page theirs. */ work: boolean; sort: Sort | null; q: string; page: number; /** The row open beside the list. */ row: string | null } & Record<Filter, string | null>;
/** Every filter lifted. */
export const UNFILTERED = { ...(Object.fromEntries(FILTERS.map((k) => [k, null])) as Record<Filter, null>), q: "" } satisfies Partial<ListsQuery>;
/** What came of a list, or of one persona of it. `met`, `signedUp` and `paying` count only what came after the list wrote. */
export type ListCounts = { people: number; ready: number; aside: number; /** Who wait for our answer. */ waiting: number; emailed: number; bounced: number; replied: number; interested: number; met: number; signedUp: number; paying: number };
export type ListLine = { id: string; name: string; campaign: boolean; status: string | null; /** When somebody was last added. */ added: string | null; counts: ListCounts };
export type ListStep = { n: number; delay: number; variants: { subject: string; body: string }[]; replies: number };
/** What a row was given about its person (`list_row.data`): text and numbers only; `comment*` of older rows read as `quote*`. */
export type ListData = Record<string, string | number>;
/** A dated reason to write now. */
export type Trigger = { what: string; day: string | null; link: string | null };
export type ListMember = Pick<ListRowRow, "id" | "name" | "email" | "linkedin" | "role" | "company" | "country" | "persona" | "person" | "step"> & { city: string | null; standing: ListStanding; state: string; at: string | null; data: ListData; /** The latest first. */ triggers: Trigger[] };
export type Option = { value: string; n: number };
/** The person open beside the list, where they are in the rows shown, and every list and campaign they are on. */
export type ListSheet = {
  member: ListMember | null;
  position: { at: number; total: number; prev: { row: string; page: number } | null; next: { row: string; page: number } | null } | null;
  on: { id: string; name: string; campaign: boolean; state: string; step: number | null; steps: number | null; at: string | null; mailbox: string | null }[];
};
export type OpenList = {
  line: ListLine;
  steps: ListStep[];
  personas: { persona: string | null; counts: ListCounts }[];
  /** The addresses of ours it was sent from. */
  mailboxes: { mailbox: string; emailed: number; replied: number; bounced: number }[];
  /** A persona's name, for the ids that have a card. */
  names: Record<string, string>;
  show: ListShow;
  /** The whole list: who was read, who was set aside and why, and how those ready divide. */
  sieve: { read: number; aside: number; known: number; written: number; ready: number; reasons: Option[]; split: Record<Facet, Option[]> };
  /** Of those ready: who has an address proven their own, an email written (and safe to send), and only LinkedIn. */
  emails: { safeAddress: number; written: number; safeWritten: number; linkedinOnly: number };
  /** Every value each filter can take on this list; a closed fact's counts are under all the other filters. */
  options: Record<Facet | FactKey, Option[]>;
  /** The keys this list's rows say something for, and how full its records are (those set aside left out). */
  held: string[];
  fill: { rows: number; /** Null: the list does not say how full a record is. */ full: number | null; missing: { label: string; n: number }[] } | null;
  found: number;
  pages: number;
  rows: ListMember[];
  report: ListReport | null;
  sheet: ListSheet | null;
};
export type ListsView = { at: string; timezone: string; query: ListsQuery; lists: ListLine[]; open: OpenList | null };

export function listsQuery(params: URLSearchParams): ListsQuery {
  const show = params.get("show");
  const sort = params.get("sort");
  const one = (k: string) => (params.has(k) ? params.get(k)!.slice(0, 300) : null);
  const filters = Object.fromEntries(FILTERS.map((k) => [k, one(k)])) as Record<Filter, string | null>;
  return {
    ...filters,
    list: params.get("list")?.slice(0, 200) || null,
    show: show !== null && Object.hasOwn(SHOWS, show) ? (show as ListShow) : null,
    report: params.get("view") === "report",
    work: params.get("view") === "work",
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as Sort) : null,
    fresh: (FRESH as readonly string[]).includes(filters.fresh ?? "") ? filters.fresh : null,
    has: (KNOWN as readonly string[]).includes(filters.has ?? "") ? filters.has : null,
    q: (params.get("q") ?? "").trim().slice(0, 100),
    page: shownOf(new URLSearchParams({ shown: params.get("page") ?? "" }), 1, 10_000),
    row: params.get("r")?.slice(0, 300) || null,
  };
}

/** The page's address with this change; `p` is the open person of the book. A change of filter goes back to the first page. */
export function listsHref(q: ListsQuery, patch: Partial<ListsQuery> & { p?: string | null } = {}): string {
  const keeps = Object.keys(patch).every((k) => k === "p" || k === "page" || k === "row");
  const v = { ...q, ...(keeps ? {} : { page: 1, row: null }), ...patch };
  const out = new URLSearchParams();
  if (v.list) out.set("list", v.list);
  if (v.show) out.set("show", v.show);
  if (v.report) out.set("view", "report");
  else if (v.work) out.set("view", "work");
  if (v.sort) out.set("sort", v.sort);
  for (const k of FILTERS) if (v[k] !== null) out.set(k, v[k]!);
  if (v.q) out.set("q", v.q);
  if (v.page > 1) out.set("page", String(v.page));
  if (v.row) out.set("r", v.row);
  if (v.p) out.set("p", v.p);
  return `/people/lists${out.size ? `?${out}` : ""}`;
}

const none = (): ListCounts => ({ people: 0, ready: 0, aside: 0, waiting: 0, emailed: 0, bounced: 0, replied: 0, interested: 0, met: 0, signedUp: 0, paying: 0 });

function dataOf(all: Record<string, unknown>): ListData {
  const data: ListData = {};
  for (const [k, v] of Object.entries(all)) {
    if ((typeof v === "string" && v.trim()) || typeof v === "number") data[k] = v;
    else if (typeof v === "boolean") data[k] = v ? "Yes" : "No";
    else if (Array.isArray(v) && v.length && v.every((x) => typeof x === "string" || typeof x === "number")) data[k] = v.join(", ");
  }
  if (typeof data.answer === "string") data.answer = cleanMail(data.answer);
  for (const [now, before] of [["quote", "comment"], ["quote_day", "comment_day"], ["quote_link", "comment_link"], ["site", "companySite"]] as const) if (data[now] === undefined && data[before] !== undefined) data[now] = data[before]!;
  return data;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
function triggersOf(v: unknown): Trigger[] {
  if (!Array.isArray(v)) return [];
  const found = v.flatMap((t: unknown): Trigger[] => {
    const { what, day, link } = (t ?? {}) as Record<string, unknown>;
    return text(what) ? [{ what: text(what)!, day: text(day), link: text(link) }] : [];
  });
  return found.sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
}

export const member = (r: ListRowRow & { standing: ListStanding }): ListMember => {
  const all = JSON.parse(r.data) as Record<string, unknown>;
  const data = dataOf(all);
  return { id: r.id, name: r.name, email: r.email, linkedin: r.linkedin, role: r.role, company: r.company, country: r.country, persona: r.persona, person: r.person, step: r.step, city: data.city === undefined ? null : String(data.city), standing: r.standing, state: STATE_WORDS[r.standing], at: r.last_at, data, triggers: triggersOf(all.triggers) };
};

/** What of a reply written may be copied: nothing while a `hold` on it is not lifted. */
export const draftToCopy = (draft: string | number | null | undefined, hold: string | number | null | undefined): string | null => (hold || !draft ? null : String(draft));

/** Whose the address of a written email is, as it decides whether to send it: `safe` only when proven their own business. */
export type EmailGate = "safe" | "unproven" | "other";
export const emailGate = (d: ListData): EmailGate | null => (!d.email_text ? null : d.email_at === "Their own business" ? "safe" : d.email_at === "Another company" ? "other" : "unproven");
export const WRITTEN_WORDS: Record<EmailGate | "none", string> = { safe: "Written and safe", unproven: "Written, address not proven", other: "Written, another company’s address", none: "Not written" };

/** A list somebody can write from: how many are ready and how many have their email written. */
export type ListStrip = { id: string; name: string; ready: number; written: number; waiting: number }[];

export type ListFound = Pick<ListRowRow, "list" | "id" | "name" | "email" | "company" | "role"> & { listName: string };
/** Who a search finds on the lists and not in the book, each with the name of their list. */
export async function findOnLists(store: Store, q: string): Promise<ListFound[]> {
  if (!q) return [];
  const [rows, lists] = await Promise.all([store.listPeople(q, 6), store.lists()]);
  return rows.map((r) => ({ ...r, listName: lists.find((l) => l.id === r.list)?.name ?? r.list }));
}
export async function listStrip(store: Store): Promise<ListStrip> {
  const [lists, counts] = await Promise.all([store.lists(), store.listCounts()]);
  return lists
    .map((l) => {
      const own = counts.filter((c) => c.list === l.id);
      const ready = own.filter((c) => c.state === "ready");
      return { id: l.id, name: l.name, ready: ready.reduce((a, c) => a + c.n, 0), written: ready.reduce((a, c) => a + c.written, 0), waiting: own.reduce((a, c) => a + c.waiting, 0) };
    })
    .filter((l) => l.ready || l.written || l.waiting)
    .sort((a, b) => b.written - a.written || b.ready - a.ready);
}

/** Where a row of a list stands, as `Store`'s own reads say it (`STANDING`), for a row read without it. */
export const standingOf = (r: Pick<ListRowRow, "state" | "person" | "data">): ListStanding =>
  (JSON.parse(r.data) as { answer?: unknown }).answer && ["ready", "sending", "finished"].includes(r.state) ? "replied" : r.state === "ready" && r.person ? "known" : r.state;

/** How many of these facets carry each value, the most first; `""` (none) last. */
function tally(facets: ListFacet[], key: Facet | "reason"): Option[] {
  const by = new Map<string, number>();
  for (const f of facets) by.set(f[key] ?? "", (by.get(f[key] ?? "") ?? 0) + f.n);
  // A group is a rank (A first): read in its own order. The rest, the most first.
  return [...by].map(([value, n]) => ({ value, n })).sort((a, b) => Number(a.value === "") - Number(b.value === "") || (key === "group" ? 0 : b.n - a.n) || a.value.localeCompare(b.value));
}
/** What a query narrows a list's rows to. */
function filterOf(q: ListsQuery, show: ListShow, now: Date, timezone: string): ListFilter {
  const facts = Object.fromEntries(FACT_KEYS.flatMap((k) => (q[k] === null ? [] : [[k, q[k]!]])));
  return { states: SHOWS[show], facts, channel: q.channel, reason: q.reason, q: q.q, audit: q.audit, email: q.email, source: q.source, site_fit: q.site_fit, site_state: q.site_state, written: q.written, theme: q.theme, fresh: q.fresh === null ? null : freshRange(q.fresh as Fresh, now, timezone), has: q.has, waiting: show === "waiting", sort: q.sort };
}
/** What an open list shows when the address does not say. */
const showOf = (q: ListsQuery, line: { campaign: boolean; counts: { waiting: number; ready: number } }): ListShow => q.show ?? (line.counts.waiting ? "waiting" : line.campaign || !line.counts.ready ? "all" : "ready");

const splitOf = (facets: ListFacet[]) => Object.fromEntries(FACETS.map((k) => [k, tally(facets, k)])) as Record<Facet, Option[]>;

/** Each closed fact's values with how many each would leave: the rows kept, its own filter lifted. */
function factOptions(counted: { miss: string; key: string; value: string; n: number }[]): Record<FactKey, Option[]> {
  const rows = new Map<string, number>();
  for (const c of counted) if (!c.key) rows.set(c.miss, c.n);
  return Object.fromEntries(
    FACT_KEYS.map((key) => {
      const options = counted.filter((c) => c.key === key && (!c.miss || c.miss === key)).map(({ value, n }) => ({ value, n }));
      const order = FACT.get(key)!.order;
      const place = (v: string) => (order ? (order.indexOf(v) + 1 || order.length + 1) : 0);
      // A group is a rank (A first): read in its own order. The rest, the most first.
      options.sort((a, b) => place(a.value) - place(b.value) || (key === "group" ? 0 : b.n - a.n) || a.value.localeCompare(b.value));
      const none = (rows.get("") ?? 0) + (rows.get(key) ?? 0) - options.reduce((a, o) => a + o.n, 0);
      if (none > 0) options.push({ value: "", n: none });
      return [key, options];
    }),
  ) as Record<FactKey, Option[]>;
}

const COLUMN_WORDS = { email: "Email", linkedin: "LinkedIn", role: "Role", company: "Company", country: "Country" };
/** How full the records are; null for a list whose rows carry none of the facts a full record has. */
function fillOf(counted: { key: string; n: number; unknown: number }[]): { held: string[]; fill: OpenList["fill"] } {
  const by = new Map(counted.map((c) => [c.key, c]));
  const known = (k: string) => (by.get(k)?.n ?? 0) - (by.get(k)?.unknown ?? 0);
  const held = [...by.keys()].filter((k) => k && !k.startsWith("?") && known(k) > 0).map((k) => (k.startsWith(":") ? k.slice(1) : k));
  const rows = by.get("")?.n ?? 0;
  const facts = FACTS.filter((f) => f.record && by.has(f.key));
  const said = by.has("still_missing");
  if (!rows || !(said || facts.length || by.has("complete"))) return { held, fill: null };
  // Rows that say what they miss are taken at their word; else it is counted from the facts a full record has.
  const lacked = said
    ? counted.flatMap((c) => (c.key.startsWith("?") ? [{ label: missingWords(c.key.slice(1)), n: c.n }] : []))
    : [...facts.map((f) => ({ label: f.label, n: rows - known(f.key) })), ...Object.entries(COLUMN_WORDS).map(([k, label]) => ({ label, n: rows - known(`:${k}`) }))];
  const missing = lacked.filter((m) => m.n > 0).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  return { held, fill: { rows, full: by.has("complete") ? by.get("")!.unknown : null, missing } };
}

async function sheetOf(store: Store, list: string, row: string, order: string[]): Promise<ListSheet> {
  const [found] = await store.listRows(list, [row]);
  if (!found) return { member: null, position: null, on: [] };
  const at = order.indexOf(row);
  const step = (i: number) => (at >= 0 && i >= 0 && i < order.length ? { row: order[i]!, page: Math.floor(i / LISTS_PAGE) + 1 } : null);
  const on = await listsOf(store, { person: found.person ?? undefined, email: found.email, linkedinUrl: found.linkedin && `https://www.linkedin.com/in/${found.linkedin}` });
  return {
    member: member(found),
    position: at < 0 ? null : { at: at + 1, total: order.length, prev: step(at - 1), next: step(at + 1) },
    on: on.map(({ row: r, list: l, steps }) => ({ id: l.id, name: l.name, campaign: steps !== null, state: STATE_WORDS[standingOf(r)], step: r.step, steps, at: r.last_at, mailbox: r.mailbox })),
  };
}

export async function listsView(store: Store, cfg: Config, q: ListsQuery, now: Date): Promise<ListsView> {
  const [lists, counts, linked, book] = await Promise.all([store.lists(), store.listCounts(), store.listOutcomes(), readBook(store, cfg, now)]);
  const facts = new Map(book.people.facts.map((f) => [f.key, f]));
  const total = new Map<string, ListCounts>();
  const personas = new Map<string | null, ListCounts>();
  const replies = new Map<number, number>();
  const added = new Map<string, string>();
  const at = <K>(by: Map<K, ListCounts>, key: K) => by.get(key) ?? by.set(key, none()).get(key)!;
  /** Counted on the list, and on the persona too when the list is the open one. */
  const each = (list: string, persona: string | null, add: (c: ListCounts) => void) => {
    add(at(total, list));
    if (list === q.list) add(at(personas, persona));
  };
  for (const c of counts) {
    each(c.list, c.persona, (t) => {
      t.people += c.n;
      t.waiting += c.waiting;
      if (c.state === "skipped") t.aside += c.n;
      for (const [k, states] of Object.entries(LIST_SHOWN)) if ((states as readonly string[]).includes(c.state)) t[k as ListShown] += c.n;
    });
    if (c.added > (added.get(c.list) ?? "")) added.set(c.list, c.added);
    if (c.list === q.list && c.answered !== null && (LIST_SHOWN.replied as readonly string[]).includes(c.state)) replies.set(c.answered, (replies.get(c.answered) ?? 0) + c.n);
  }
  for (const l of linked) {
    const f = l.person && l.first_at ? facts.get(l.person) : undefined;
    const since = new Date(l.first_at ?? 0);
    const met = l.met || f?.touches.some((t) => (t.channel === "meeting" || t.channel === "call") && t.outcome === "talked" && t.at >= since) === true;
    const signedUp = Boolean(f?.signedUpAt && f.signedUpAt >= since);
    const paying = signedUp && customerProofOf(f!, now).verified;
    each(l.list, l.persona, (t) => {
      if (met) t.met++;
      if (signedUp) t.signedUp++;
      if (paying) t.paying++;
    });
  }
  const lines = lists.map((l): ListLine => ({ id: l.id, name: l.name, campaign: l.steps !== null, status: l.status, added: added.get(l.id) ?? null, counts: total.get(l.id) ?? none() }));
  return { at: now.toISOString(), timezone: cfg.timezone, query: q, lists: lines, open: await openList() };

  async function openList(): Promise<OpenList | null> {
    const line = lines.find((l) => l.id === q.list);
    if (!line) return null;
    const steps = lists.find((l) => l.id === line.id)!.steps;
    const show = showOf(q, line);
    const filter = filterOf(q, show, now, cfg.timezone);
    const [order, counted, filled, facets, profiles, cards, mailboxes] = await Promise.all([q.report ? [] : store.listOrder(line.id, filter), q.report ? [] : store.listFactCounts(line.id, filter, FACT_KEYS), store.listFill(line.id), store.listFacets(line.id), q.report ? store.listProfiles(line.id) : null, store.personas(), line.campaign ? store.listMailboxes(line.id) : []]);
    const pages = Math.max(1, Math.ceil(order.length / LISTS_PAGE));
    const from = (Math.min(q.page, pages) - 1) * LISTS_PAGE;
    // Working through them starts with the first.
    const row = q.row ?? (q.work ? (order[0] ?? null) : null);
    const [rows, sheet] = await Promise.all([store.listRows(line.id, order.slice(from, from + LISTS_PAGE)), row ? sheetOf(store, line.id, row, order) : null]);
    const states: readonly ListStanding[] | null = SHOWS[show];
    const sum = (of: ListFacet[]) => of.reduce((a, f) => a + f.n, 0);
    const aside = facets.filter((f) => f.state === "skipped");
    const ready = facets.filter((f) => f.state === "ready");
    const read = sum(facets);
    const known = sum(facets.filter((f) => f.state === "known"));
    return {
      line,
      steps: ((steps ? JSON.parse(steps) : []) as Omit<ListStep, "n" | "replies">[]).map((s, i) => ({ ...s, n: i + 1, replies: replies.get(i + 1) ?? 0 })),
      personas: [...personas].map(([persona, c]) => ({ persona, counts: c })).sort((a, b) => Number(a.persona === null) - Number(b.persona === null) || b.counts.people - a.counts.people),
      mailboxes,
      names: Object.fromEntries(cards.map((c) => [c.id, c.name])),
      show,
      sieve: { read, aside: sum(aside), known, written: read - sum(aside) - known - sum(ready), ready: sum(ready), reasons: tally(aside, "reason"), split: splitOf(ready) },
      emails: { safeAddress: ready.reduce((a, f) => a + f.safe, 0), written: sum(ready.filter((f) => f.written !== "none")), safeWritten: sum(ready.filter((f) => f.written === "safe")), linkedinOnly: ready.reduce((a, f) => a + f.linkedin_only, 0) },
      // A menu says how many each choice would leave in the tab shown.
      options: { ...splitOf(states ? facets.filter((x) => states.includes(x.state)) : facets), ...factOptions(counted) },
      ...fillOf(filled),
      found: order.length,
      pages,
      rows: rows.map(member),
      report: profiles && listReport(profiles, line.counts.ready ? "ready" : "all", now, cfg.timezone),
      sheet,
    };
  }
}

/** A row's facts as a spreadsheet names them. */
const CSV_FACTS = { email_at: "Whose address", email_subject: "Email subject", email_text: "Email text", email_tip: "What they get", email_follow_1: "Email 2", email_follow_2: "Email 3", email_check: "Email check", group: "Group", buyers: "Who could buy from them", rank: "Rank", fit: "Fit", channel: "Channel", why: "Why", aside: "Why set aside", doubt: "What could go wrong", quote: "Their words", quote_day: "Words dated", quote_link: "Words link", opening: "First line", audit: "Second reading", audit_reason: "Second reading reason", source: "Found by", from: "Found from", themes: "Themes", answer: "Their answer", answer_day: "Answered on", asks: "They ask", owes: "Who owes a message", draft: "Reply written", hold: "Hold on the reply", phone: "Phone", talks_about: "Talks about", quality: "Data quality", missing: "Missing", second_line: "Second line", ps: "P.S.", li_note: "LinkedIn invitation note" } as const;
const CSV: [string, (m: ListMember) => string | number | null | undefined][] = [
  ["Name", (m) => m.name],
  ["Role", (m) => m.role],
  ["Company", (m) => m.company],
  ["City", (m) => m.city],
  ["Country", (m) => m.country],
  ["Persona", (m) => m.persona],
  ["State", (m) => m.state],
  ["Email", (m) => m.email],
  ["LinkedIn", (m) => m.linkedin && `https://www.linkedin.com/in/${m.linkedin}`],
  ["Email written", (m) => WRITTEN_WORDS[emailGate(m.data) ?? "none"]],
  ...Object.entries(CSV_FACTS).map(([k, head]): [string, (m: ListMember) => string | number | undefined] => [head, (m) => (k === "email_check" && m.data[k] === "published" ? "On their website" : m.data[k])]),
  ["Reasons to write now", (m) => m.triggers.map((t) => [t.day, t.what, t.link].filter(Boolean).join(" ")).join(" | ")],
];

/** Keys said by a column of its own above, or read into another key (`dataOf`). */
const CSV_SKIPPED = new Set(["city", "country", "persona", "triggers", "comment", "comment_day", "comment_link", "companySite"]);
/** Rows read at once while the file is written. */
const CSV_CHUNK = 500;

/**
 * The people the address shows, every page of them and every fact held, as a spreadsheet opens it, written as it is
 * read (a host refuses a large answer given whole); null: no such list.
 */
export async function listsCsv(store: Store, q: ListsQuery, now: Date, timezone: string): Promise<ReadableStream<Uint8Array> | null> {
  const [lists, counts] = await Promise.all([store.lists(), store.listCounts()]);
  const list = lists.find((l) => l.id === q.list);
  if (!list) return null;
  // The default tab depends on the list's own counts.
  const own = counts.filter((c) => c.list === list.id);
  const show = showOf(q, { campaign: list.steps !== null, counts: { waiting: own.reduce((a, c) => a + c.waiting, 0), ready: own.reduce((a, c) => a + (c.state === "ready" ? c.n : 0), 0) } });
  const [ids, keys] = await Promise.all([store.listOrder(list.id, filterOf(q, show, now, timezone)), store.listKeys(list.id)]);
  // The named facts in the order they are declared, then whatever else a row carries.
  const rank = new Map(FACTS.map((f, i) => [f.key, i]));
  const extra = keys
    .filter((k) => !Object.hasOwn(CSV_FACTS, k) && !CSV_SKIPPED.has(k))
    .sort((a, b) => (rank.get(a) ?? FACTS.length) - (rank.get(b) ?? FACTS.length) || a.localeCompare(b));
  const columns: typeof CSV = [...CSV, ...extra.map((k): (typeof CSV)[number] => [factLabel(k), (m) => m.data[k]])];
  const line = (row: (string | number | null | undefined)[]) => row.map((v) => cell(v === null || v === undefined ? "" : String(v))).join(",") + "\r\n";
  const text = new TextEncoder();
  let at = 0;
  return new ReadableStream({
    start: (c) => c.enqueue(text.encode(line(columns.map(([head]) => head)))),
    async pull(c) {
      if (at >= ids.length) return c.close();
      const rows = await store.listRows(list.id, ids.slice(at, (at += CSV_CHUNK)));
      c.enqueue(text.encode(rows.map((r) => { const m = member(r); return line(columns.map(([, of]) => of(m))); }).join("")));
    },
  });
}
