import type { Config } from "../config.ts";
import { fence, fenceDeep, FENCE_NOTE } from "@gtmsync/rules/fence";
import { dealOf } from "./deal.ts";
import type { Refusal } from "@gtmsync/rules/fence";
import { askChannels } from "./any.ts";
import type { Mapped } from "../connectors/any.ts";
import { PRODUCT } from "@gtmsync/rules/product";
import { brokenInvariants, channelsRead, customerProofOf, INVARIANT_WORDS, PLAIN_BROKEN, closestTo, dayIn, isCurrentBrief, localDay, named, needsDecision, nextActionOf, openDealOf, personUrl, planWords, playById, proposalAmount, rank, sideOf, supportLane, topUpWords } from "@gtmsync/rules";
import type { PipelineRow, Ranked, Rulebook, Score, Signal, SupportCase, Touch } from "@gtmsync/rules";
import { listsOf, loadPeople, readBook, SIGNAL_DAYS, supportSideOf, whollyPersonal } from "./people.ts";
import type { Book } from "./people.ts";
import { readContacts } from "./contacts.ts";
import type { ContactPoint } from "./contacts.ts";
import { linkedinSlug } from "@gtmsync/db";
import type { HistoryRow, Store } from "@gtmsync/db";

/** People one to-do lists: more than a day's work for two, and an answer a model still reads whole. */
const TODO_SIZE = 60;
/** Open proposals one to-do names. */
const OPEN_DEALS_SHOWN = 5;
const INVARIANTS_SHOWN = 5;
export const NAMESAKES_SHOWN = 10;
const TODO_GROUPS = ["overdue", "due today", "no next action", "later"] as const;
/** The same groups as a workspace with no ranking of its own reads them. */
const PLAIN_GROUPS = ["overdue", "due today", "no reminder", "later"] as const;

/** A moment to the minute, UTC. */
export const iso = (d: Date | string) => `${new Date(d).toISOString().slice(0, 16)}Z`;
/** The calendar day of a moment, UTC: what a due date and a deadline are compared on. */
export const dayOf = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
/** An answer without the keys that hold nothing: a model reads what is there, never a row of nulls. */
export function held<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== "")) as Partial<T>;
}

// One line each: a model reads a dated line faster than an object, and an answer stays a screen long.
const signalOut = (s: Signal) => `${iso(s.at)} ${s.kind} (${s.source})${s.count && s.count > 1 ? ` ${s.count} times` : ""}${s.amount !== undefined ? ` ${s.amount}${s.currency ? ` ${s.currency.toUpperCase()}` : ""}` : ""}${s.detail ? `: ${fence(s.detail)}` : ""}`;
const nextOut = (t: Touch | null | undefined, owners: Config["owners"]) => (t ? { channel: t.channel, due: dayOf(t.at), what: t.note ?? "", owner: owners.find((o) => o.key === t.by)?.key ?? t.by } : "none");
const doneOut = (t: Touch) => `${iso(t.at)} ${t.channel} ${t.outcome}${t.note ? `: ${t.note}` : ""}`;
/** Whose line it is, where the workspace holds more than one member (a removed one keeps their name). */
const wrote = (cfg: Config, by: string) => {
  const name = cfg.owners.length + (cfg.former?.length ?? 0) > 1 ? [...cfg.owners, ...(cfg.former ?? [])].find((o) => o.key === by)?.name : null;
  return name ? ` (${name.split(/\s+/)[0]}'s line)` : "";
};
const isNext = (t: Touch) => t.outcome === "planned";
/** A contact point in one line: the value, then each source with its day and how sure; who else holds it. */
const pointOut = (p: ContactPoint) =>
  `${p.kind} ${p.kind === "linkedin" ? p.href : p.value}${p.whatsapp ? " (on WhatsApp)" : ""}: ${p.seen.map((s) => `${s.source} ${dayOf(s.at)} ${s.confidence}${s.detail ? ` (${fence(s.detail)})` : ""}`).join("; ")}${p.heldBy.length ? `; also held by ${p.heldBy.join(", ")}` : ""}`;
/** Who a row is about in one line: name and company, or the email address when the book holds neither. */
export const whoOut = (r: { name: string | null; company: string | null; email: string | null }) => {
  const said = [r.name, r.company].filter(Boolean).join(", ");
  return said ? fence(said) : (r.email ?? "unknown");
};
/** One of several people a saying names: enough to tell them apart, and the key to ask or log again with. */
export const namesake = (r: PipelineRow, cfg: Config) => held({ key: r.key, who: whoOut(r), country: r.country, ...(cfg.ranks ? { stage: r.stage } : {}) });
/** Said of a book with nobody in it, so that no count of zero and no "nobody" reads as an answer about somebody. */
export const EMPTY_BOOK = `Nobody is in this book yet. Add the first person: ${PRODUCT.tool.log} {"lead": {"name": "…", "company": "…"}, "done": {"channel": "call", "outcome": "talked", "note": "what was said"}}. Or plug in a channel that fills it: ${PRODUCT.tool.ask} {"lane": "channels"}.`;
/** What follows a saying that names nobody: who it may have meant (never taken for them), and how somebody new enters. */
export function nobodyFix(said: string, rows: readonly PipelineRow[], cfg: Config) {
  const near = closestTo(said, rows);
  return { ...(rows.length ? {} : { empty: EMPTY_BOOK }), ...(near.length ? { closest: near.map((r) => namesake(r, cfg)) } : {}), new: `${PRODUCT.tool.log} {"lead": {"name": "…", "email": "…", "company": "…"}} adds somebody the book does not hold.` };
}
const reasonsOut = (score: Score) => score.parts.slice(0, 2).map((p) => `${p.label} (+${p.points})`);
const chargeOut = (c: NonNullable<PipelineRow["charge"]>) => `${Math.round(c.amountEur)} EUR on ${dayOf(c.at)}${c.plan ? ` (${c.plan})` : ""}`;
/** An open support request as an answer says it: what they asked is their words, fenced. */
const requestOut = (c: SupportCase, ranks = true) => ({ asked: fence(c.request.asked), channel: c.request.channel, severity: c.request.severity, kind: c.request.kind, ...(ranks && needsDecision(c.request) ? { needsYourDecision: "a member decides before anything is planned or answered: ask the owner, then log `decision`" } : {}), ...(c.request.decision ? { decision: `${c.request.decision.verdict} by ${c.request.decision.by} on ${dayOf(c.request.decision.at)}: ${fence(c.request.decision.what)}` } : {}), since: iso(c.request.since), waitingOn: c.request.waitingOn, hoursWaiting: c.hoursWaiting, late: c.late, ...(c.request.next ? { next: { due: dayOf(c.request.next.due), what: fence(c.request.next.what) } } : {}) });

function playOut(book: Rulebook, id: string | null) {
  const p = id ? playById(book, id) : undefined;
  return p ? { label: p.label, ask: p.ask, channel: p.channel, stop: p.stop, briefDepth: p.briefDepth } : "none";
}

export type AskArgs = { person?: string; sql?: string; lane?: "later" | "support" | "repair" | "channels" | "payments"; after?: string };

/**
 * THE DAY'S LIST, one rule for the to-do and the board's "today" and "late": everybody on the list (`focus`), but a
 * followed member's people; a reminder groups them by the team's day (`config.timezone`): before it overdue, on it
 * due today, after it later. A day holds what its owner can do: past their cap (`config.dailyCap`), what is due
 * waits as later, the longest due first. `asker` owns the rows with nothing planned. Worked out once a book and asker.
 */
const DAYS = new WeakMap<Book, Map<string, ReturnType<typeof dayListOf>>>();
export function dayList(book: Book, cfg: Config, now: Date, asker: string) {
  const mine = DAYS.get(book) ?? DAYS.set(book, new Map()).get(book)!;
  return mine.get(asker) ?? mine.set(asker, dayListOf(book, cfg, now, asker)).get(asker)!;
}
function dayListOf(book: Book, cfg: Config, now: Date, asker: string) {
  const today = localDay(now, cfg.timezone);
  const touchesOf = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  const follow = new Set(Object.keys(cfg.follow ?? {}));
  const people = book.pipeline.rows.flatMap((r) => {
    if (!r.focus) return [];
    const mine = touchesOf.get(r.key) ?? [];
    const next = nextActionOf(mine);
    // A followed member's people are on nobody's to-do: he works outside the book.
    if (follow.has(sideOf(next, mine.find((t) => !isNext(t))) ?? "")) return [];
    const day = next ? localDay(next.at, cfg.timezone) : 0;
    const group = !next ? 2 : day < today ? 0 : day === today ? 1 : 3;
    return [{ r, why: r.focus, next, last: mine.find((t) => !isNext(t)), group, day }];
  });
  // What is due first; among equals, and with nothing planned, the highest score.
  people.sort((a, b) => a.group - b.group || a.day - b.day || b.r.score.total - a.r.score.total);
  const taken = new Map<string, number>();
  const over: Record<string, number> = {};
  for (const p of people) {
    const owner = p.next?.by ?? asker;
    const cap = cfg.dailyCap?.[owner];
    if (p.group === 3 || cap === undefined) continue;
    taken.set(owner, (taken.get(owner) ?? 0) + 1);
    if (taken.get(owner)! > cap) (p.group = 3), (over[owner] = (over[owner] ?? 0) + 1);
  }
  people.sort((a, b) => Number(a.group === 3) - Number(b.group === 3));
  return { touchesOf, follow, people, over };
}

/** WHO IS DUE, one definition for every screen and the assistant: 0 late, 1 today, past an owner's daily cap neither (`dayList`). */
export const dueOf = (book: Book, cfg: Config, now: Date) => new Map<string, 0 | 1>(dayList(book, cfg, now, cfg.actor).people.flatMap((p) => (p.group <= 1 ? [[p.r.key, p.group as 0 | 1]] : [])));

const BROKEN = new WeakMap<Book, ReturnType<typeof brokenInvariants>>();
/** Everything broken in the book now (`rules/invariants.ts`), as the to-do, the repair list and the board say it: worked out once a book. */
export function brokenOf(book: Book, cfg: Config, now: Date) {
  const held = BROKEN.get(book);
  if (held) return held;
  const touchesOf = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  const broken = brokenInvariants({ apart: (key) => book.people.extra.get(key)?.apart ?? [], rows: book.pipeline.rows, touchesOf: (key) => touchesOf.get(key) ?? [], briefed: book.briefed, owners: new Set(cfg.owners.map((o) => o.key)), support: supportSideOf(book, now), follow: new Set(Object.keys(cfg.follow ?? {})), now, timeZone: cfg.timezone }).filter((b) => cfg.ranks || PLAIN_BROKEN.has(b.invariant));
  BROKEN.set(book, broken);
  return broken;
}

/** Everybody on the to-do, in its order, each in its group, and how to say a row. */
async function shortList(store: Store, cfg: Config, now: Date, asker: string) {
  const book = await readBook(store, cfg, now);
  const { rows } = book.pipeline;
  const today = dayIn(now, cfg.timezone);
  const { touchesOf, people, over } = dayList(book, cfg, now, asker);
  const groups = cfg.ranks ? TODO_GROUPS : PLAIN_GROUPS;
  const rowOut = ({ r, why, next, last, group }: (typeof people)[number]) => {
    const row = {
      key: r.key,
      who: whoOut(r),
      status: groups[group],
      onTheList: why === "new" ? "new today" : why === "talking" ? "they answered" : "action planned",
      next: nextOut(next, cfg.owners),
      lastDone: last ? doneOut(last) : "nothing",
      why: r.why,
      score: r.score.total,
      reasons: reasonsOut(r.score),
      charge: r.charge ? chargeOut(r.charge) : null,
      deadline: r.deadline ? dayOf(r.deadline) : null,
      hasBrief: r.hasBrief,
      churnRisk: r.churnRisk,
    };
    if (cfg.ranks) return held(row);
    const { why: _w, score: _s, reasons: _r, hasBrief: _b, churnRisk: _c, ...plain } = row;
    return held(plain);
  };
  return { book, rows, today, touchesOf, people, over, groups, rowOut };
}

/** What is planned for a later day, in the to-do's order: the rows the short list counts and leaves out, a page at a time after the key `after` names. */
async function askLater(store: Store, cfg: Config, now: Date, asker: string, after?: string) {
  const { today, people, rowOut } = await shortList(store, cfg, now, asker);
  const later = people.filter((p) => p.group === 3);
  const at = after === undefined ? -1 : later.findIndex((p) => p.r.key === after);
  // A key the list does not hold (they were done, moved to another day, or the key was mistyped) names no page: never the first one again, read as the next.
  if (after !== undefined && at < 0)
    return { ok: false, error: "no_such_page", message: `No reminder of a later day under the key "${after}": the list changed since it was read (somebody was done or moved to another day), or the key is not one of its rows. No page was read. Start again from the first page with \`fix\`.`, fix: `${PRODUCT.tool.ask} { "lane": "later" }` } satisfies Refusal;
  const from = at + 1;
  const page = later.slice(from, from + TODO_SIZE);
  const last = page.at(-1);
  return {
    note: FENCE_NOTE,
    today,
    todo: page.map(rowOut),
    ...(last && from + TODO_SIZE < later.length ? { more: `${PRODUCT.tool.ask} { "lane": "later", "after": "${last.r.key}" }` } : {}),
  };
}

/**
 * THE TO-DO: the short list a founder works now, never the whole pipeline. Everybody whose next action is due,
 * everybody who answered and has none, and the day's new people by score. Then every proposal out and unanswered,
 * and what is broken in it. What is planned for a later day is only counted: `later` names the call that lists it.
 */
export async function askTodo(store: Store, cfg: Config, now: Date, asker: string = cfg.actor) {
  const { book, rows, today, touchesOf, people, over, groups, rowOut } = await shortList(store, cfg, now, asker);
  const due = rows.filter((r) => r.priority === "P1" || r.priority === "P2");
  // Every proposal out and unanswered, wherever its next step falls: the longest silence first.
  const deals = rows
    .flatMap((r) => {
      const mine = touchesOf.get(r.key) ?? [];
      const deal = openDealOf(mine, now);
      return deal ? [{ r, deal, next: nextActionOf(mine) }] : [];
    })
    .sort((a, b) => b.deal.silentDays - a.deal.silentDays);
  const broken = brokenOf(book, cfg, now);
  // SUPPORT IS NOT SALES: whoever has a request open is off the list and its counts, under a key of their own.
  // Without a ranking of its own a workspace does not tell customers apart: every open request is in the lane.
  const lane = supportLane(book.support.values()).filter((c) => c.proof.verified || !cfg.ranks);
  const unverified = book.support.size - lane.length;
  const waitingOnUs = lane.filter((c) => c.request.waitingOn === "us");
  const leaving = rows.filter((r) => r.churnRisk);
  const arrived = await store.inboxCounts();
  const waiting = { toConfirm: arrived.filter((c) => c.status === "stranger").reduce((n, c) => n + c.n, 0), unmapped: arrived.filter((c) => c.status === "unmapped").reduce((n, c) => n + c.n, 0) };
  return {
    note: FENCE_NOTE,
    today,
    ...(book.pipeline.rows.length ? {} : { empty: EMPTY_BOOK }),
    counts: {
      ...Object.fromEntries(groups.map((g, i) => [g, people.filter((p) => p.group === i).length])),
      ...(cfg.ranks ? { waiting: due.filter((r) => !r.focus && !book.support.has(r.key)).length } : {}),
    },
    ...(deals.length
      ? {
          openDeals: deals.slice(0, OPEN_DEALS_SHOWN).map(({ r, deal, next }) => ({
            key: r.key,
            who: whoOut(r),
            proposal: `${proposalAmount(deal)}${deal.reference ? ` (${deal.reference})` : ""}`,
            sentOn: dayOf(deal.at),
            daysSilent: deal.silentDays,
            nextStep: next ? `${next.channel} on ${dayOf(next.at)}` : "none",
          })),
        }
      : {}),
    ...(Object.keys(over).length ? { overCapacity: { why: "More is due than a day holds: each member's first people (their daily cap) are shown as due, the rest as `later`, in the same order.", moved: over, caps: cfg.dailyCap } } : {}),
    todo: people.filter((p) => p.group !== 3).slice(0, TODO_SIZE).map(rowOut),
    ...(people.some((p) => p.group === 3) ? { later: `${PRODUCT.tool.ask} { "lane": "later" }` } : {}),
    // Never mixed in `todo`: how many, the longest wait, and where the list is.
    ...(book.support.size
      ? {
          support: cfg.ranks
            ? { needYourDecision: [...book.support.values()].filter((c) => needsDecision(c.request)).length, waitingOnUs: waitingOnUs.length, waitingOnThem: lane.length - waitingOnUs.length, late: lane.filter((c) => c.late).length, churnRisk: lane.filter((c) => c.churnRisk).length, longestWaitHours: Math.max(0, ...lane.map((c) => c.hoursWaiting)), customerUnverified: unverified, list: `${PRODUCT.tool.ask} { "lane": "support" }` }
            : { waitingOnUs: waitingOnUs.length, waitingOnThem: lane.length - waitingOnUs.length, late: lane.filter((c) => c.late).length, longestWaitHours: Math.max(0, ...lane.map((c) => c.hoursWaiting)), list: `${PRODUCT.tool.ask} { "lane": "support" }` },
        }
      : {}),
    ...(leaving.length && cfg.ranks ? { churnRisk: leaving.map((r) => ({ key: r.key, who: whoOut(r), reasons: r.churnRisk!, play: playById(book.rulebook, r.playId ?? "")?.label ?? "none", link: personUrl(cfg.boardUrl, r.key) })) } : {}),
    ...(broken.length ? { broken: { count: broken.length, items: broken.slice(0, INVARIANTS_SHOWN), ...(broken.length > INVARIANTS_SHOWN ? { all: `${PRODUCT.tool.ask} { "lane": "repair" }` } : {}) } } : {}),
    ...(waiting.toConfirm || waiting.unmapped ? { channels: { ...waiting, read: `${PRODUCT.tool.ask} { "lane": "channels" }` } } : {}),
  };
}

function briefOut(brief: { blocks: string; at: string } | undefined) {
  const blocks: unknown = brief ? JSON.parse(brief.blocks) : null;
  if (!brief || !isCurrentBrief(blocks)) return "none";
  return { writtenAt: iso(brief.at), blocks: Object.fromEntries(blocks.map((b) => [b.id, b.text])) };
}

/**
 * HOW THEY ARE WRITTEN TO, AND WHAT WAS READ FOR IT: the brief's `register`, and every channel of the workspace with
 * the day it was last read for this person (the brief's `read`, or the day the kit last moved its checkpoint, the later
 * one) and that checkpoint (`history`: how many messages, from when, through when). A channel neither names reads
 * `not read`: a message is never written from a channel nobody opened. What was said is never stored: the brief reads
 * the raw messages and counts the register at use.
 */
function registerOut(cfg: Config, brief: ReturnType<typeof briefOut>, past: HistoryRow[]) {
  const blocks = brief === "none" ? {} : (brief.blocks as Record<string, string | undefined>);
  const lines = channelsRead(blocks.read ?? "").lines;
  const listed = cfg.channels ?? [];
  const named = new Set(listed.map((c) => c.id));
  const row = (id: string, how?: string) => {
    const line = lines.find((l) => l.channel === id);
    const mine = past.filter((p) => p.channel === id);
    const read = [line?.readOn, ...mine.map((h) => dayOf(h.logged_at))].filter((d): d is string => !!d).sort().pop();
    return {
      channel: id,
      lastRead: read ?? "not read",
      ...(line ? { said: line.said } : {}),
      ...(mine.length ? { history: mine.map((h) => ({ account: h.account, messages: h.messages, ...(h.since ? { since: dayOf(h.since) } : {}), through: iso(h.through) })) } : {}),
      ...(how ? { how } : {}),
    };
  };
  const extra = [...lines.map((l) => l.channel), ...past.map((p) => p.channel)].filter((c, i, all) => !named.has(c) && all.indexOf(c) === i);
  return {
    register: blocks.register ?? "none: no brief says how this person is written to. Write the brief before any message: it reads every channel below and counts the register from the raw messages.",
    channels: [...listed.map((c) => row(c.id, c.how)), ...extra.map((c) => row(c))],
  };
}

/** Where somebody is on each list and campaign, in words the assistant can say. */
async function listsOut(store: Store, ref: Parameters<Store["onLists"]>[0]) {
  return (await listsOf(store, ref)).map(({ row: r, list, steps }) =>
    held({ list: fence(list.name), campaign: steps !== null, name: r.name && fence(r.name), company: r.company && fence(r.company), role: r.role && fence(r.role), persona: r.persona, state: r.state, emails: steps !== null && r.step ? `${r.step} of ${steps} sent` : null, last: r.last_at && iso(new Date(r.last_at)), mailbox: r.mailbox }),
  );
}

/**
 * The people whose lines say these words, whole and in this order (a company met through somebody, a project): a list
 * to choose from, each with its newest such line and whose it is.
 */
function mentionedIn(said: string, book: Book, cfg: Config) {
  const phrase = said.trim().toLowerCase();
  if (phrase.length < 4 || phrase.includes("@")) return [];
  const whole = new RegExp(`(?<![\\p{L}\\p{N}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu");
  const touchesOf = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  return book.pipeline.rows.flatMap((r) => {
    const line = touchesOf.get(r.key)?.find((t) => t.note && whole.test(t.note));
    return line ? [{ ...namesake(r, cfg), line: `${doneOut({ ...line, note: fence(line.note!) })}${wrote(cfg, line.by)}` }] : [];
  });
}

/** One person: who they are, their standing and its reasons, the play, money, use, signals, everything done, the brief. */
/** How many events of a shared number an answer about one of its holders lists. */
const SHARED_SHOWN = 10;

export async function askPerson(store: Store, cfg: Config, ref: string, now: Date): Promise<unknown | Refusal> {
  const holders = await store.whoHolds(ref);
  const exact = holders.length === 1 ? holders[0]! : null;
  const book = await readBook(store, cfg, now);
  // Several people hold it (a switchboard's number): all of them. Not a key or an address the book holds: the words a founder says.
  // `@x` is a handle and never read as a name; a bare word nobody is called may be one too.
  let said = exact ? [] : holders.length ? book.pipeline.rows.filter((r) => holders.includes(r.key)) : ref.trim().startsWith("@") ? [] : named(ref, book.pipeline.rows);
  if (!exact && !holders.length && !said.length) {
    const users = await store.whoUses(ref);
    said = book.pipeline.rows.filter((r) => users.includes(r.key));
  }
  if (said.length > 1) {
    return {
      note: FENCE_NOTE,
      matched: said.length,
      choose: "Several people match. Ask again with the key of the one meant.",
      people: said.slice(0, NAMESAKES_SHOWN).map((r) => namesake(r, cfg)),
      ...(said.length > NAMESAKES_SHOWN ? { shown: `The first ${NAMESAKES_SHOWN} of ${said.length}. Add a word (a first name, a company) to narrow it; the whole list is one SELECT over \`record\` (\`data->>'name'\`, \`data->>'company'\`).` } : {}),
    };
  }
  const key = exact ?? said[0]?.key;
  const one = key ? await loadPeople(store, now, key) : null;
  const facts = one?.facts[0];
  if (!key || !facts) {
    // Not in the book, but on a list or in a campaign: said so, with what the list knows.
    const lists = await listsOut(store, { email: ref, linkedinUrl: ref });
    if (lists.length) return { note: FENCE_NOTE, kind: "on a list, not in the book", lists, enters: `They enter the book when they answer or sign up, or now: \`${PRODUCT.tool.log}\` with \`lead\` and what happened.` };
    const fix = nobodyFix(ref, book.pipeline.rows, cfg);
    const mentions = mentionedIn(ref, book, cfg);
    if (mentions.length) return { note: FENCE_NOTE, mentioned: mentions.length, choose: `Nobody in the book is called "${ref}" or works there, but lines with these people say it. None is taken for it: tell the user what the lines say, or ask again with the key of the one meant.`, people: mentions.slice(0, NAMESAKES_SHOWN) };
    return { ok: false, error: "nobody", message: `Nobody in the book matches "${ref}" (a key, an email, a LinkedIn address, a name or a company).${fix.closest ? " `fix.closest` lists the nearest names: none is taken for them. Ask again with the key of the one the user meant." : ""}`, fix } satisfies Refusal;
  }
  const extra = one!.extra.get(key)!;
  // A churn risk's play, priority and reason are the pipeline's (`pipelineOf`), not the plain ranking's.
  const row = book.pipeline.rows.find((r) => r.key === key);
  const ranked: Ranked = row?.churnRisk ? row : rank(book.rulebook, facts, now);
  const requests = [...(one!.support.get(key) ?? [])].reverse();
  const open = book.support.get(key);
  const proof = customerProofOf(facts, now);
  const id = facts.identity;
  const signup = facts.accountId !== null;
  const { money, usage } = facts;
  const fenced = { name: id.name, role: id.role, company: id.company, city: id.city };
  const reach = await readContacts(store, key);
  const who = { ...id, email: reach.best.email?.value ?? id.email, linkedinUrl: reach.best.linkedin ? reach.best.linkedin.href : reach.refused.has(`linkedin\n${linkedinSlug(id.linkedinUrl)}`) ? null : id.linkedinUrl, phone: reach.best.phone?.value ?? null };
  const next = nextActionOf(facts.touches);
  const nameOf = (k: string) => book.pipeline.rows.find((r) => r.key === k)?.name;
  const shared = (await store.sharedWith(key, SHARED_SHOWN)).map((e) => {
    const m = JSON.parse(e.mapped) as Mapped;
    return { at: iso(m.at ?? e.received_at), channel: e.channel, ...(m.line?.outcome ? { outcome: m.line.outcome } : {}), ...(m.line?.note ? { note: fence(m.line.note) } : {}), orElse: e.others.map((k) => ({ person: k, ...(nameOf(k) ? { name: fence(nameOf(k)!) } : {}) })) };
  });
  const supportLines = () => requests.map((t) => `${iso(t.at)} ${t.channel} ${t.outcome}${t.note ? `: ${fence(t.note)}` : ""} [line ${store.lineOf(t.id ?? "")}]`);
  const lists = await listsOut(store, { person: key, email: who.email, linkedinUrl: who.linkedinUrl });
  // A brief written before something was said personal may quote it: it is no longer shown.
  const brief = briefOut((await store.briefs(key)).filter((b) => !extra.personal || b.at > extra.personal.at)[0]);
  const deal = await dealOf(store, key, now);
  // A product's account says what it pays itself (`money`): the book holds only its last payments, no total of them.
  const paid = signup ? [] : await store.paid(key);
  const older = await store.signalsBefore(new Date(now.getTime() - SIGNAL_DAYS * 86_400_000).toISOString(), key);
  const members = [...cfg.owners, ...(cfg.former ?? [])];
  const addedBy = extra.sources.includes("founder") ? await store.firstWriter(key, members.map((o) => o.key)) : null;
  const side = cfg.follow?.[sideOf(next, facts.touches.find((t) => !isNext(t))) ?? ""];
  return {
    key,
    note: FENCE_NOTE,
    kind: signup ? "has an account" : "contact",
    // A person a member added by hand is stored under the source `founder`: said by their name, never the asker's.
    seenIn: extra.sources.map((s) => (s === "founder" ? (members.find((o) => o.key === addedBy)?.name ?? "added by hand") : s)),
    ...(extra.otherAccounts.length ? { otherAccounts: { note: "The same human holds these accounts of the product too (merged by hand). The standing reads the account above; each of these has its own money and its own use.", accounts: extra.otherAccounts } } : {}),
    ...(extra.merged.length ? { merged: extra.merged.map((m) => fence(m)) } : {}),
    ...(extra.personal
      ? { personal: { what: whollyPersonal(extra.personal) ? "the whole person" : extra.personal.channels, decidedBy: extra.personal.by, on: dayOf(extra.personal.at), ...(extra.personal.because ? { because: fence(extra.personal.because) } : {}), rule: `Personal, not business: a member's own decision. Never read, quote or summarise ${whollyPersonal(extra.personal) ? "any conversation with them" : "that channel with them"}, plan nothing ${whollyPersonal(extra.personal) ? "for them" : "there"} and write no line from it; its lines are out of \`done\`.${whollyPersonal(extra.personal) ? " They are on no short list and no board." : ""} Only the user takes it back: \`${PRODUCT.tool.log}\` with \`personal\` and \`off: true\`.` } }
      : {}),
    ...(side ? { followed: `${side}'s side, followed: read only. Prepare nothing, draft nothing, ask ${side} nothing and plan no action of his: \`next\` only says what to watch for in what is collected. A member who writes to them himself takes them over.` } : {}),
    identity: held({ ...who, ...Object.fromEntries(Object.entries(fenced).map(([k, v]) => [k, v ? fence(v) : null])) }),
    unknown: [...Object.entries(who).flatMap(([k, v]) => (v ? [] : [k])), ...(deal.buyer.stance || !cfg.ranks ? [] : ["stance"])],
    // How they stand to the purchase, each with where it was read: the call brief reads these, never their source.
    ...(cfg.ranks ? { buyer: Object.fromEntries(Object.entries(deal.buyer).map(([k, f]) => [k, f && { ...f, value: typeof f.value === "string" ? f.value : fenceDeep(f.value), source: f.source ? fence(f.source) : null }])) } : {}),
    ...(deal.quote || deal.offers.length
      ? { deal: { quote: deal.quote ? fenceDeep(deal.quote) : null, offers: fenceDeep(deal.offers), sayable: "Only `quote` amounts and offers with `approved: true` may be said or written to them; an offer not approved is the owner's to approve on the board." } }
      : {}),
    // Each way to reach them with where it was seen; a suggestion waits for the founder's yes or no.
    ...(reach.points.length ? { contact: reach.points.map(pointOut) } : {}),
    ...(reach.suggestions.length ? { contactSuggestions: { ask: "the user: yes (`log` `contact` with the same point, `confidence: \"sure\"`, `by: \"human\"`) or no (`confidence: \"wrong\"`). Never act on one before.", points: reach.suggestions.map(pointOut) } } : {}),
    ...(cfg.ranks ? { standing: held({
      stage: ranked.stage,
      fit: ranked.fit,
      fitWhy: ranked.fitWhy,
      intent: ranked.intent,
      priority: ranked.priority,
      deadline: ranked.deadline ? iso(ranked.deadline) : null,
      why: ranked.why,
      points: ranked.score.total,
      pointParts: ranked.score.parts.map((p) => `${p.label} (+${p.points})`),
      onTheShortList: row?.focus ?? "no",
    }), play: playOut(book.rulebook, ranked.playId) } : {}),
    // The campaigns that wrote to them and the lists they are on: what was sent, never a line of `done`.
    ...(lists.length ? { lists } : {}),
    next: nextOut(next, cfg.owners),
    // Each line ends with the stored line's id: what a correction names.
    done: facts.touches.filter((t) => !isNext(t)).map((t) => `${doneOut(t)}${wrote(cfg, t.by)} [line ${store.lineOf(t.id ?? "")}]`),
    // The support story, apart from what was done to sell: the request and where it stands, the two proofs, every line of it oldest first.
    ...(requests.length && !cfg.ranks
      ? { support: { request: open ? { ...requestOut(open, false), lane: "Support tab: off the short list while it is open" } : null, lines: supportLines() } }
      : (requests.length || row?.churnRisk) && cfg.ranks
      ? {
          support: {
            request: open ? { ...requestOut(open), lane: proof.verified ? "Support tab: no card on the sales board while it is open, however long it waits" : "Support tab, under \"customer unverified\": no card on the sales board while it is open" } : null,
            proof,
            ...(open && !proof.verified ? { flag: "customer unverified" } : {}),
            lines: supportLines(),
            // While the request is open: the tag on their line of the Support tab. Once closed: why they are a card on the board.
            churnRisk: open ? open.churnRisk : (row?.churnRisk ?? null),
          },
        }
      : {}),
    ...(signup
      ? {
          signedUpAt: facts.signedUpAt ? dayOf(facts.signedUpAt) : "unknown",
          flags: facts.flags,
          usage: held({ ...usage.metrics, lastActiveAt: usage.lastActiveAt ? iso(usage.lastActiveAt) : null }),
          money: held({
            paying: facts.paying,
            inTrial: facts.inTrial,
            everTrial: facts.everTrial,
            everPaid: facts.everPaid,
            mrrEur: money.mrrEur,
            // The plan as it is billed: `mrrEur` is a yearly or a foreign price brought to euros a month, nobody is charged that.
            plan: planWords(money),
            ...(money.topUps.length ? { topUps: money.topUps.map(topUpWords) } : {}),
            ...(money.freePeriod ? { freePeriod: "subscription active with nothing charged yet (a coupon or a 0 invoice): counted as a trial, never paid" } : {}),
            trialEndsAt: money.trialEndsAt ? iso(money.trialEndsAt) : null,
            trialCancelling: money.trialCancelling,
            cardFailedAt: money.cardFailedAt ? iso(money.cardFailedAt) : null,
            cancelAt: money.cancelAt ? iso(money.cancelAt) : null,
          }),
          ...(Object.keys(extra.extra).length ? { fromTheProduct: fenceDeep(extra.extra) } : {}),
        }
      : {}),
    ...(extra.said.length ? { sourceFacts: extra.said.map((s) => ({ source: s.source, facts: fenceDeep(s.facts) })) } : {}),
    ...(paid.length ? { paid: paid.map((p) => `${Math.round(p.total * 100) / 100} ${p.currency} in ${p.n} payment${p.n > 1 ? "s" : ""}, ${p.n > 1 ? `${dayOf(p.first)} to ${dayOf(p.last)}` : dayOf(p.last)}`) } : {}),
    signals: facts.signals.map(signalOut),
    ...(shared.length ? { maybeTheirs: { note: "Came under a number or address several people hold: written on none of them. Say it exists and who else it may be, never that it is theirs.", events: shared } } : {}),
    ...(older.n ? { olderSignals: `${older.n} more, from ${dayOf(older.first!)}, not listed here: \`sql\` reads them (table \`signal\`, person = '${key}')` } : {}),
    ...((r) => (cfg.ranks || brief !== "none" ? r : { channels: r.channels }))(registerOut(cfg, brief, await store.histories(key))),
    brief,
  };
}

/** THE SUPPORT TAB: everybody owed an answer, who waits on us first, the longest wait on top; verified customers, then the requests of people one proof short. Nobody here is on the sales to-do or the board. */
async function askSupport(store: Store, cfg: Config, now: Date) {
  const book = await readBook(store, cfg, now);
  const who = new Map(book.pipeline.rows.map((r) => [r.key, whoOut(r)]));
  const all = supportLane(book.support.values());
  const decide = cfg.ranks ? all.filter((c) => needsDecision(c.request)) : [];
  const lane = all.filter((c) => (c.proof.verified || !cfg.ranks) && !decide.includes(c));
  const us = lane.filter((c) => c.request.waitingOn === "us").length;
  const out = (c: SupportCase) => ({ key: c.key, who: who.get(c.key) ?? "unknown", ...requestOut(c, cfg.ranks), ...(c.churnRisk && cfg.ranks ? { churnRisk: c.churnRisk } : {}), link: personUrl(cfg.boardUrl, c.key) });
  // Verified customers whose next action stands as a sales line: each sells them something, or is an answer owed that belongs here.
  const toCheck = !cfg.ranks ? [] : book.people.facts.flatMap((p) => {
    const next = book.support.has(p.key) ? null : nextActionOf(p.touches);
    return next && customerProofOf(p, now).verified ? [{ key: p.key, who: who.get(p.key) ?? "unknown", next: nextOut(next, cfg.owners) }] : [];
  });
  return {
    note: FENCE_NOTE,
    today: dayOf(now),
    waitingOnUs: us,
    waitingOnThem: lane.length - us,
    ...(decide.length ? { needsYourDecision: { why: "Cases a member decides (money, legal, security, a complaint, a contract, a partner, our fault on their account, the press, an exception): nothing is planned or sent, not even an acknowledgement, until a member's `decision` is logged.", people: decide.map((c) => ({ ...out(c), ...(c.proof.verified ? {} : { missing: c.proof.missing }) })) } } : {}),
    list: lane.map(out),
    ...(cfg.ranks ? { customerUnverified: {
      why: "An open request of somebody one proof short of a customer (the proof missing is named). Answered like any request; not on the sales board while it is open.",
      people: all.filter((c) => !c.proof.verified && !needsDecision(c.request)).map((c) => ({ ...out(c), missing: c.proof.missing })),
    } } : {}),
    ...(toCheck.length ? { customersWithASalesAction: { why: `Verified customers whose next action is filed under sales. When it answers, fixes or books again something they asked, log it again with \`reason: "support"\`; when it sells, leave it.`, people: toCheck } } : {}),
  };
}

/** THE REPAIR LIST, whole: everything broken in the book now (`rules/invariants.ts`), by invariant. The to-do shows its first items only. */
async function askRepair(store: Store, cfg: Config, now: Date) {
  const broken = brokenOf(await readBook(store, cfg, now), cfg, now);
  const counts: Record<string, number> = {};
  for (const b of broken) counts[b.invariant] = (counts[b.invariant] ?? 0) + 1;
  return { note: FENCE_NOTE, today: dayOf(now), count: broken.length, counts, items: broken.map((b) => ({ ...b, who: fence(b.who), title: INVARIANT_WORDS[b.invariant], link: personUrl(cfg.boardUrl, b.key) })) };
}

/** How far back the payments lane reads, and how far back a product's feed is read for payments (`pull.ts`). */
export const PAYMENTS_DAYS = 31;

/**
 * WHO PAID: every `payment` signal of the last 31 days, newest first, with who, when, how much and where it was seen.
 * Read from what was logged by hand, pushed by a billing tool or said by the product's feed (its last invoice paid and
 * its top-ups): a workspace with no billing source still answers.
 */
async function askPayments(store: Store, cfg: Config, now: Date) {
  const since = new Date(now.getTime() - PAYMENTS_DAYS * 86_400_000);
  const people = (await readBook(store, cfg, now)).people.facts;
  const payments = people
    .flatMap((p) => p.signals.filter((s) => s.kind === "payment" && s.at >= since).map((s) => ({ p, s })))
    .sort((a, b) => b.s.at.getTime() - a.s.at.getTime());
  const totals: Record<string, number> = {};
  for (const { s } of payments) if (s.amount !== undefined) totals[(s.currency ?? "unknown").toUpperCase()] = (totals[(s.currency ?? "unknown").toUpperCase()] ?? 0) + s.amount;
  return {
    note: FENCE_NOTE,
    today: dayOf(now),
    since: dayOf(since),
    count: payments.length,
    totals,
    payments: payments.map(({ p, s }) => ({ key: p.key, who: whoOut(p.identity), at: iso(s.at), ...(s.amount !== undefined ? { amount: s.amount, currency: (s.currency ?? "unknown").toUpperCase() } : {}), source: s.source, ...(s.detail ? { detail: fence(s.detail) } : {}), link: personUrl(cfg.boardUrl, p.key) })),
    ...(payments.length ? {} : { why: `No \`payment\` signal in this window. A payment enters by \`${PRODUCT.tool.log}\` with \`signal\` kind \`payment\` (\`amount\` and \`currency\`), or from a billing tool's channel.` }),
  };
}

const SQL_ROWS = 200;
/** How the tables read, told with a SELECT that failed: what no column list says. */
export const SQL_READING = {
  names: "`person` holds only the id. Who they are is `record` (a row a source): `data->>'name'`, `data->>'company'`, `data->>'role'`, with `email`, `linkedin`, `phone` beside; a later `fact` of that `field` corrects it.",
  moments: "Every moment is ISO text in UTC: compare it as `at::timestamptz >= now() - interval '7 days'`.",
  lines: "`touch` is everything done and planned with a person. A line stands when `removed = 0` and no other line names its `seq` in `supersedes`. `at` is when it happened, `logged_at` when it was written here. `outcome = 'planned'` is a reminder as it was planned; any other outcome is a thing done.",
  lists: "`list` is a prospect list or an email campaign (`steps`: what each email says; none on a list of the user's) and `list_row` who is on it, most of them not in the book: `state` is ready, sending, finished, replied, interested, no, bounced, unsubscribed or skipped (set aside, why in data->>'aside'); `persona`, whose card is `persona` (id, name, data jsonb); `person` once the book holds them.",
  notStored: `Which reminder stands is worked out when asked (a person has one: a newer plan or a thing done after it replaces it, and the old line stays). So who has a reminder, who is due, overdue or new today, and any stage or score are never a SELECT: \`${PRODUCT.tool.ask} {}\` lists who is due, \`{"lane": "later"}\` the reminders to come, \`{"person"}\` one person's.`,
  example: "Who was talked to in the last 7 days: SELECT t.at, t.channel, t.outcome, (SELECT r.data->>'name' FROM record r WHERE r.person = t.person ORDER BY r.seq LIMIT 1) AS name FROM touch t WHERE t.outcome <> 'planned' AND t.removed = 0 AND NOT EXISTS (SELECT 1 FROM touch s WHERE s.supersedes = t.seq) AND t.at::timestamptz >= now() - interval '7 days' ORDER BY t.at DESC",
};

export async function ask(store: Store, cfg: Config, args: AskArgs, actor: string, now: Date): Promise<unknown> {
  // Found on the live connector, 7 Dec: a client that sends every field (strict schemas) fills the ones it means to
  // leave out with blanks and always picks a lane. A blank is not asked, and a person named is the question, whatever lane came with it.
  const sql = args.sql?.trim() ? args.sql : undefined;
  const person = args.person?.trim() ? args.person : undefined;
  if (sql !== undefined) {
    try {
      return { note: FENCE_NOTE, ...(await store.query(sql, SQL_ROWS)) };
    } catch (err) {
      // Found on the live connector, 7 Dec: assistants guessed columns for six to nine calls. The refusal names them all, so the next SELECT is right.
      return { ok: false, error: "bad_sql", message: `${(err as Error).message}. One SELECT over the book's tables, each with its columns in \`tables\`; \`fix\` says how they read. The connection cannot write.`, fix: SQL_READING, tables: await store.bookColumns() } satisfies Refusal & { tables: Record<string, string[]> };
    }
  }
  if (person !== undefined) return askPerson(store, cfg, person, now);
  if (args.lane === "later") return askLater(store, cfg, now, actor, args.after?.trim() || undefined);
  if (args.lane === "support") return askSupport(store, cfg, now);
  if (args.lane === "repair") return askRepair(store, cfg, now);
  if (args.lane === "channels") return askChannels(store, cfg, now);
  if (args.lane === "payments") return askPayments(store, cfg, now);
  return askTodo(store, cfg, now, actor);
}

export const ASK_DESCRIPTION = [
  // What an assistant reads first: when to call, and the three everyday asks with their exact call.
  `Looks up the user's CRM (the book): one row per person they deal with (a customer, a lead, a candidate, a partner, an investor), with every email, number and profile of theirs, everything said and done with them, and the reminder they set. Read-only. Call it before answering anything about a person, a company, a deal or the people of the day: the book is the source, never your memory of an earlier answer.`,
  `"Who is X?", "what do we know about X?", "where are we with X?": \`{"person": "X"}\`. X is what the user said: a name, a company, or both; an email address, a LinkedIn profile address or a key work too. Answer from \`identity\`, \`contact\` (each way to reach them, with the source that saw it), \`next\` and \`done\`.`,
  `"Who paid this week?", "what came in this month?": \`{"lane": "payments"}\`: every payment of the last 31 days with who, when and how much. Keep the days asked and add them up yourself; when it is empty say that no payment is logged.`,
  `"What did X say last?", "when did we last talk?": the same call. \`done\` is everything said and done with them, newest first, one line each (the moment in UTC, the channel, what came back, the note), so a day's lines read in order; \`signals\` is what they did on their own in the last ${SIGNAL_DAYS} days, and \`paid\`, when it is there, every payment the book holds of them, added up. Quote the newest line that is theirs, with its day; when \`done\` is empty say that nothing is logged, never guess.`,
  `"Who needs me today?", "who wrote lately?": \`{}\`, the short list.`,
  `Nobody under that name: the answer is \`error: "nobody"\`. Say so; they enter the book with \`${PRODUCT.tool.log}\` and \`lead\`.`,
  "THE REST IS REFERENCE. With nothing it answers the short list of who needs you now, never the whole book: everybody whose reminder has come, everybody who answered and has nothing planned since, and the day's new people. One row a person: why they are on the list, the reminder or \"none\", the last thing done. `counts` says how many are in each group; the reminders of a later day are only counted, and `lane: \"later\"` lists them in the same rows, 60 a page: `more` is the call for the next one.",
  "The short list opens with `openDeals` when a proposal is out and unanswered, whatever day its next step falls on: who, the amount, the day it was sent, how many days they have said nothing, and the next step or \"none\". Five at most, the longest silence first. Name each of them in every report to the user.",
  "Members the workspace only follows (`follow` in its configuration) do not work the book: their people are on no short list. Prepare nothing for them, ask the followed member nothing, and never plan an action of his: their `next` only says what to watch for in what is collected.",
  "`broken` lists what needs a hand in the short list (a reminder past its day, a proposal with no next step), the first five and the count: repair each with the log tool; `lane: \"repair\"` lists them all.",
  "Somebody who asked for help is owed an answer, not a pitch: while their request is open they are off the short list, under one key `support` (how many wait on us, how many are late, the longest wait). With `lane: \"support\"` it answers that list: each request with what they asked, the channel, since when, who waits, the hours waited and the answer planned. Answer those who wait on us first. With `lane: \"repair\"` it answers everything that needs a hand in the book.",
  "`overCapacity` appears when more is due than a member's day holds (`dailyCap` in the workspace's configuration): their first people stay due, the rest read `later`, in the same order. Work the due ones; do not pull from `later`.",
  `With \`person\` it answers that one person: who they are, how to reach them, money, use, signals, the reminder, everything done (each line ends with \`[line <id>]\`: the id \`${PRODUCT.tool.log}\` takes in \`correct\`), and the brief when one was written. \`support\` is there for somebody with support lines: the open request or null, and every support line oldest first. Support lines are never in \`done\`.`,
  "A workspace that defines its own way to order people adds its own keys to these answers (why somebody stands where they do, what to ask them, who counts as a customer): the resource `how-to` explains each, and an answer without them is complete.",
  "`person` is a key, an email address, a LinkedIn profile address, or what the user says aloud (a name, a company, or both). When several people carry those words the answer is a short list to choose from.",
  "`unknown` lists the fields the book does not hold: never read, which is different from empty or false.",
  "`deal` holds the deal's `quote` (reference, amounts, options, `validUntil`, `expired`) and its `offers`, each smaller step with its amount and whether it is `approved`. Only quote amounts and approved offers may be said to them; a source never is.",
  "With `sql` it runs one SELECT of your own over the book's tables, read-only, for a question the answers above do not cover.",
  "With `lane: \"channels\"` it answers the channels any tool pushes to (a form, a calendar, a chat, a dialer, a billing system: one address a channel, any JSON): each with its mapping and what arrived, a sample of the payloads that wait for a mapping, the ready mappings (`presets`), and `toConfirm`, the events whose email, phone, LinkedIn address or handle nobody in the book holds (or two people do), with how each is settled. The short list carries `channels` when something waits there.",
  FENCE_NOTE,
].join("\n");
