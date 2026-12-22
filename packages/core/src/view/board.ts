/**
 * THE BOARD AS A PAGE DRAWS IT (docs/architecture.md, "The views and the pages"): everything computed, every word chosen, the filters applied. A page
 * (the product's own, or a customer's admin) lays it out and words the dates ("2 days ago") in its reader's day.
 */
import { brokenOf, dueOf } from "../book/ask.ts";
import { readBook, whollyPersonal } from "../book/people.ts";
import type { Book } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import type { Config, Owner } from "../config.ts";
import { BOARD_COLUMNS, ENTRANCES, INVARIANT_WORDS, boardCards, boardOf, boardSince, emailKindOf, isEnd, isOverdue, namedBy, proposalAmount } from "@gtmsync/rules";
import type { BoardCard, BoardColumn, BoardTouch, Channel, Entrance, Invariant, PipelineRow } from "@gtmsync/rules";
import { CHANNEL_WORDS, firstSentence, isTheirs, n, reasonWords, touchWords, vocabularyOf, withoutChannel, withoutIds } from "./words.ts";

/** What the board's address says: the entrance, the owner, the next-action, moved-this-week and churn-risk filters, the search words. */
export type BoardQuery = { e: Entrance | null; owner: string | null; next: "planned" | "missing" | null; moved: boolean; risk: "churn" | null; q: string; repair: boolean };

/** `handle`: what an address calls them (`?owner=`): their first name, or their key when two members share it. */
export type OwnerView = { key: string; name: string; avatar: string | null; handle: string };
const firstName = (name: string) => name.trim().split(/\s+/)[0]!.toLowerCase().normalize("NFD").replace(/[^a-z0-9_-]/g, "");
export const handleOf = (owners: readonly Owner[], o: Owner): string => {
  const first = firstName(o.name);
  return first && !owners.some((x) => x !== o && (firstName(x.name) === first || x.key === first)) ? first : o.key;
};
/** The member an address names, by handle or by key. */
export const ownerKeyOf = (owners: readonly Owner[], said: string | null): string | null => (said ? (owners.find((o) => o.key === said) ?? owners.find((o) => handleOf(owners, o) === said))?.key ?? said : null);
/** What was done or is planned, said: the page adds the day ("…, 2 days ago"). `theirs`: they spoke last (a reply, a no); else we did. */
type DoneView = { words: string; at: string; theirs: boolean };
/** `note` is the whole line, never cut (the panel shows it); `first` its first sentence (a card shows it). Both without the channel's own word at their start (`withoutChannel`): the chip says it. */
export type NextView = { channel: Channel; channelWords: string; at: string; note: string | null; first: string | null; late: boolean };
export type CardView = {
  key: string;
  name: string;
  /** Company, else role, else email. */
  sub: string | null;
  score: number;
  /** The open proposal's amount ("CHF 900 for the first month"), else what they pay or are about to ("99 EUR"). */
  amount: string | null;
  proposal: boolean;
  /** The rule's reason: shown until somebody was contacted. */
  why: string;
  /** The newest thing done, once contacted: shown in place of `why`. */
  last: DoneView | null;
  next: NextView | null;
  owner: OwnerView | null;
  /** Their own photo (a small copy the workspace keeps), when the book holds one: a page draws their initials otherwise. */
  avatar: string | null;
  moved: boolean;
  /** The column they were in a week ago, by its title, when it is another one. */
  movedFrom: string | null;
  /** A customer who may leave after a support case that is closed: the reasons, under the tag "Churn risk". Null for everybody else. */
  churnRisk: string[] | null;
  /** Where they are with the product, in two words ("Paying", "In trial"): the card's chip when nothing graver is said. */
  stage: string;
  /** The first part of the score, in words ("Opened the checkout +30"): what a page says when the number is hovered. */
  top: string | null;
  /** Not for today: the next action is due after today, or it is due but past its owner's daily cap (`config.dailyCap`). A page folds these. */
  later: boolean;
};
export type LineView = { key: string; name: string; score: number };
export type EndLineView = { key: string; name: string; stage: string | null; last: DoneView | null; amount: string | null };
type FoundView = { key: string; name: string; detail: string };
export type BoardView = {
  at: string;
  timezone: string;
  /** The workspace reads a product: its cards carry a priority number and where each person is with the product. */
  product: boolean;
  /** The seven, left to right, with the fact that puts a person there. */
  strip: { column: BoardColumn; title: string; rule: string; count: number }[];
  /** The open ones, left to right; a page draws those somebody is in. */
  columns: { id: BoardColumn; title: string; count: number; /** The amounts its cards carry, added up per currency ("€1,440 · $38,400"); null when none does. */ sum: string | null; shown: CardView[]; rest: LineView[] }[];
  /** Due and nothing done yet, not on the short list: "N waiting" under "To contact". */
  queue: LineView[];
  won: { title: string; count: number; sum: string | null; shown: EndLineView[]; rest: LineView[] };
  lost: { title: string; count: number; shown: EndLineView[]; rest: LineView[] };
  /** `inBook`: everybody the book holds, on the board or not (a list just imported is in the book and on no column). */
  counts: { everybody: number; inBook: number; dueToday: number; overdue: number; noNext: number; moved: number; churnRisk: number; toRepair: number };
  entrances: { id: Entrance; title: string; count: number }[];
  /** Whoever owns a card, in the book's own order. */
  owners: OwnerView[];
  /** `other`: the second row of a `maybe_same` item, the one a "Same person" press merges into `key`. */
  broken: { invariant: Invariant; title: string; key: string; who: string; detail: string; other?: string }[] | null;
  found: FoundView[] | null;
};

/** How many people a search lists. */
const SEARCH_MAX = 30;

/** The value when the list holds it, else null: a filter read from an address. */
export const among = <T extends string>(list: readonly T[], value: string | null): T | null => (list as readonly string[]).includes(value ?? "") ? (value as T) : null;

/** The filters of an address; anything else in it is dropped. */
/** `shown=`: the rows drawn, a whole number of pages, `most` of them at most. */
export function shownOf(params: URLSearchParams, page: number, most: number): number {
  const shown = Number(params.get("shown"));
  return Number.isInteger(shown) && shown > page ? Math.min(Math.ceil(shown / page), most) * page : page;
}

export function boardQuery(params: URLSearchParams): BoardQuery {
  const owner = params.get("owner") ?? "";
  return {
    e: among(ENTRANCES, params.get("e")),
    owner: /^[A-Za-z0-9_-]{1,64}$/.test(owner) ? owner : null,
    next: among(["planned", "missing"] as const, params.get("next")),
    moved: params.get("moved") === "1",
    q: (params.get("q") ?? "").trim().slice(0, 100),
    risk: among(["churn"] as const, params.get("risk")),
    repair: params.get("repair") === "1",
  };
}

type Filter = Pick<BoardQuery, "e" | "owner" | "next" | "moved" | "risk">;
const keep = (cards: readonly BoardCard[], f: Filter) => cards.filter((c) => (!f.e || c.entrance === f.e) && (!f.owner || c.owner === f.owner) && (!f.next || (f.next === "planned") === (c.next !== null)) && (!f.moved || c.movedFrom !== null) && (!f.risk || c.row.churnRisk !== null));

/** A name as people write it: one stored in capitals ("LURME") is shown "Lurme"; two-letter runs stay as they are. */
export const nameOf = (row: { name: string | null; email: string | null; company?: string | null; linkedinUrl?: string | null }) => {
  return personOf(row) || row.email || companyOf(row) || row.name || "No name";
};
/** Somebody's own name: the one the book holds, else the one their address or their profile spells out. An address or a mailbox's word ("info", "mailbox") held as a name is none. */
const personOf = (row: { name: string | null; email: string | null; linkedinUrl?: string | null }): string | null => {
  const name = row.name?.includes("@") || MAILBOX.has(row.name?.trim().toLowerCase() ?? "") ? null : row.name;
  return (name ? properCase(name) : null) || nameInEmail(row.email ?? row.name) || nameInLinkedin(row.linkedinUrl);
};
/**
 * The company a row shows: the one the book holds, unless it only repeats the provider of a personal mailbox
 * ("mailbox" for somebody@mailbox.org). Nobody's name and no company: the domain of a company's address.
 */
export function companyOf(row: { name: string | null; email: string | null; company?: string | null; linkedinUrl?: string | null }): string | null {
  const host = row.email?.trim().toLowerCase().split("@")[1] ?? "";
  const business = host !== "" && emailKindOf(row.email!) === "business";
  const company = row.company?.trim() || null;
  if (!company) return business && !personOf(row) ? host : null;
  return host && !business && [host, host.split(".")[0]].includes(company.toLowerCase()) ? null : company;
}
/** A name a profile's address spells out ("/in/marie-dupont-4a1b2c3" is Marie Dupont); a handle in one word ("/in/mdupont") names nobody. */
function nameInLinkedin(url: string | null | undefined): string | null {
  let slug = /linkedin\.com\/in\/([^/?#]+)/i.exec(url ?? "")?.[1] ?? "";
  try {
    slug = decodeURIComponent(slug);
  } catch {
    return null;
  }
  const parts = slug.split("-").filter(Boolean);
  // The last part is the profile's own id when it holds a digit.
  if (parts.length > 1 && /\d/.test(parts.at(-1)!)) parts.pop();
  if (parts.length < 2 || parts.length > 4 || !parts.every((p) => /^\p{L}{2,}$/u.test(p))) return null;
  return parts.map((p) => p[0]!.toUpperCase() + p.slice(1).toLowerCase()).join(" ");
}
/** A name an address spells out ("marie.dupont@…" is Marie Dupont); a mailbox ("hello@", "j.smith42@") names nobody. */
export function nameInEmail(email: string | null): string | null {
  const parts = email?.split("@")[0]?.split(/[._-]/) ?? [];
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\p{L}{2,}$/u.test(p)) || parts.some((p) => MAILBOX.has(p.toLowerCase()))) return null;
  return parts.map((p) => p[0]!.toUpperCase() + p.slice(1).toLowerCase()).join(" ");
}
const MAILBOX = new Set(["mailbox", "hello", "contact", "info", "team", "sales", "support", "admin", "office", "mail", "no", "reply", "noreply", "billing", "hr", "jobs", "press", "the", "bonjour", "equipe"]);
const properCase = (name: string) => name.replace(/\p{Lu}{3,}/gu, (w) => w[0] + w.slice(1).toLowerCase());
export const ownerView = (owners: readonly Owner[], key: string | null | undefined): OwnerView | null => {
  const o = key ? owners.find((x) => x.key === key) : undefined;
  return o ? { key: o.key, name: o.name, avatar: o.avatar ?? null, handle: handleOf(owners, o) } : null;
};
export const nextView = (t: BoardTouch, now: Date, timeZone: string): NextView => ({ channel: t.channel, channelWords: CHANNEL_WORDS[t.channel] ?? t.channel, at: t.at.toISOString(), note: t.note && withoutChannel(t.note, t.channel), first: t.note ? firstSentence(withoutChannel(t.note, t.channel)) : null, late: isOverdue(t, now, timeZone) });
const done = (t: BoardTouch): DoneView => ({ words: touchWords(t), at: t.at.toISOString(), theirs: isTheirs(t) });
const eur = (v: number) => `${n(Math.round(v))} EUR`;
/** Amounts added up per currency, the largest first: "€1,440 · $38,400". */
export function sumWords(amounts: readonly { currency: string; amount: number; per?: string }[]): string | null {
  return [sumOf(amounts.filter((a) => a.per === "month"), "/mo"), sumOf(amounts.filter((a) => a.per !== "month"), "")].filter(Boolean).join(" · ") || null;
}
/** A month's money is never added to money paid once: each has its own sum. */
function sumOf(amounts: readonly { currency: string; amount: number }[], per: string): string | null {
  const by = new Map<string, number>();
  for (const a of amounts) if (a.amount > 0) by.set(a.currency, (by.get(a.currency) ?? 0) + a.amount);
  const said = [...by].sort((a, b) => b[1] - a[1]).map(([currency, total]) => {
    try {
      return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0, currencyDisplay: "narrowSymbol" }).format(total);
    } catch {
      return `${currency} ${n(Math.round(total))}`;
    }
  }).map((said) => `${said}${per}`);
  return said.length ? said.join(" · ") : null;
}
const amountOf = (c: BoardCard) => (c.proposal ? { currency: c.proposal.currency, amount: c.proposal.amount, per: c.proposal.per } : { currency: "EUR", amount: c.row.charge?.amountEur || c.row.mrrEur });
const line = ({ row }: BoardCard): LineView => ({ key: row.key, name: nameOf(row), score: Math.round(row.score.total) });

const CARDS = new WeakMap<Book, BoardCard[]>();
/** The board's cards, once a book. It reads what was done or briefed since its own horizon (`boardSince`): an older line neither places a card nor is its last word. */
export function cardsOf(book: Book, now: Date): BoardCard[] {
  const held = CARDS.get(book);
  if (held) return held;
  const since = boardSince(now).getTime();
  const touches = new Map(book.people.facts.map((p) => [p.key, p.touches.filter((t) => t.at.getTime() >= since)]));
  const briefed = new Map([...book.briefedAt].filter(([, at]) => at.getTime() >= since));
  const cards = boardCards(book.rulebook, book.pipeline.rows, touches, briefed, now);
  CARDS.set(book, cards);
  return cards;
}

/** The view as a page reads it: no tool's own id in any text. A page that draws more than the board from the book hands it the book it read. */
export const boardView = async (...asked: Parameters<typeof boardViewOf>) => withoutIds(await boardViewOf(...asked));
async function boardViewOf(store: Store, cfg: Config, asked: BoardQuery, now: Date, read: Promise<Book> = readBook(store, cfg, now)): Promise<BoardView> {
  const q = { ...asked, owner: ownerKeyOf(cfg.owners, asked.owner) };
  const book = await read;
  const { rows } = book.pipeline;
  // Support is not sales: whoever has a request open is under the Support tab (`view/support.ts`), not on the board, however long it has waited.
  const all = cardsOf(book, now).filter((c) => !book.support.has(c.row.key) && !whollyPersonal(book.people.extra.get(c.row.key)?.personal));
  const kept = keep(all, q);
  const board = boardOf(kept);
  const due = dueOf(book, cfg, now);
  const isDue = (c: BoardCard, group: 0 | 1) => due.get(c.row.key) === group;
  const later = new Set(kept.filter((c) => c.next && !isDue(c, 0) && !isDue(c, 1)).map((c) => c.row.key));

  const words = vocabularyOf(cfg, rows.some((r) => r.stage !== "cold"));
  const topOf = (parts: readonly { label: string; points: number }[]) => {
    const top = [...parts].sort((a, b) => b.points - a.points)[0];
    return top ? `${top.label} ${top.points > 0 ? "+" : ""}${top.points}` : null;
  };
  const card = (c: BoardCard): CardView => {
    const { row } = c;
    const contacted = c.column !== "to_contact" && c.last !== null;
    const money = row.charge?.amountEur || row.mrrEur;
    return {
      key: row.key,
      name: nameOf(row),
      sub: companyOf(row) || row.role || (personOf(row) ? row.email : null) || null,
      score: Math.round(row.score.total),
      amount: c.proposal ? proposalAmount(c.proposal) : money > 0 ? eur(money) : null,
      proposal: c.proposal !== null,
      // A churn risk's chip says what it is: the card says the rule's reasons, their days in words.
      why: row.churnRisk ? reasonWords(row.churnRisk, now, cfg.timezone) : words.why(row.why),
      last: contacted ? done(c.last!) : null,
      next: c.next ? nextView(c.next, now, cfg.timezone) : null,
      owner: ownerView(cfg.owners, c.owner),
      moved: c.movedFrom !== null,
      movedFrom: c.movedFrom ? words.columns[c.movedFrom].title : null,
      churnRisk: row.churnRisk,
      stage: words.stage(row.stage),
      top: topOf(row.score.parts),
      later: later.has(row.key),
      avatar: book.people.extra.get(row.key)?.avatar ?? null,
    };
  };
  const end = (id: "won" | "lost") => {
    const col = board.columns[id];
    const shown = col.shown.map(({ row, last, accepted }): EndLineView => ({ key: row.key, name: nameOf(row), stage: row.stage === "churned" || row.stage === "trial_ended" ? words.stage(row.stage) : null, last: last ? done(last) : null, amount: accepted ? proposalAmount(accepted) : row.mrrEur > 0 ? eur(row.mrrEur) : null }));
    return { title: words.columns[id].title, count: col.count, sum: sumWords(col.shown.map((c) => (c.accepted ? { currency: c.accepted.currency, amount: c.accepted.amount, per: c.accepted.per } : { currency: "EUR", amount: c.row.mrrEur }))), shown, rest: col.rest.map(line) };
  };
  const broken = brokenOf(book, cfg, now);
  const owning = new Set(all.map((c) => c.owner));
  const found = (row: PipelineRow): FoundView => ({ key: row.key, name: nameOf(row), detail: [companyOf(row), words.why(row.why)].filter(Boolean).join(" · ") });

  return {
    at: now.toISOString(),
    timezone: cfg.timezone,
    product: words.product,
    strip: BOARD_COLUMNS.map((c) => ({ column: c, ...words.columns[c], count: board.columns[c].count })),
    columns: BOARD_COLUMNS.filter((c) => !isEnd(c)).map((c) => ({ id: c, title: words.columns[c].title, count: board.columns[c].count, sum: sumWords(board.columns[c].shown.map(amountOf)), shown: board.columns[c].shown.map(card), rest: board.columns[c].rest.map(line) })),
    queue: board.queue.map(line),
    won: end("won"),
    lost: end("lost"),
    counts: {
      everybody: all.length,
      inBook: book.people.facts.length,
      dueToday: kept.filter((c) => isDue(c, 1)).length,
      overdue: kept.filter((c) => isDue(c, 0)).length,
      // Each count is what its own filter would show, the other filters kept.
      noNext: keep(all, { ...q, next: null }).filter((c) => !isEnd(c.column) && c.row.inFocus && !c.next).length,
      moved: keep(all, { ...q, moved: false }).filter((c) => c.movedFrom !== null).length,
      churnRisk: keep(all, { ...q, risk: null }).filter((c) => c.row.churnRisk !== null).length,
      toRepair: broken.length,
    },
    entrances: ENTRANCES.map((e) => ({ id: e, title: words.lanes[e], count: all.filter((c) => c.entrance === e).length })),
    owners: cfg.owners.flatMap((o) => (owning.has(o.key) ? [ownerView(cfg.owners, o.key)!] : [])),
    broken: q.repair ? broken.map((b) => ({ ...b, title: INVARIANT_WORDS[b.invariant] })) : null,
    found: q.q ? rows.filter(namedBy(q.q)).slice(0, SEARCH_MAX).map(found) : null,
  };
}
