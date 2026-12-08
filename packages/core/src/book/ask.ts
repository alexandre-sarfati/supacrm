import type { Config } from "../config.ts";
import { fence, fenceDeep, FENCE_NOTE } from "@gtmsync/rules/fence";
import { dealOf } from "./deal.ts";
import type { Refusal } from "@gtmsync/rules/fence";
import { askChannels } from "./any.ts";
import { PRODUCT } from "@gtmsync/rules/product";
import { brokenInvariants, channelsRead, customerProofOf, INVARIANT_WORDS, isCurrentBrief, namedBy, needsDecision, nextActionOf, openDealOf, personUrl, planWords, playById, proposalAmount, rank, sideOf, supportLane, topUpWords } from "@gtmsync/rules";
import type { PipelineRow, Ranked, Rulebook, Score, Signal, SupportCase, Touch } from "@gtmsync/rules";
import { loadPeople, readBook, supportSideOf } from "./people.ts";
import { readContacts } from "./contacts.ts";
import type { ContactPoint } from "./contacts.ts";
import { linkedinSlug } from "@gtmsync/db";
import type { HistoryRow, Store } from "@gtmsync/db";

/** People one to-do lists: more than a day's work for two, and an answer a model still reads whole. */
const TODO_SIZE = 60;
/** Open proposals one to-do names. */
const OPEN_DEALS_SHOWN = 5;
const INVARIANTS_SHOWN = 20;
export const NAMESAKES_SHOWN = 10;
const TODO_GROUPS = ["overdue", "due today", "no next action", "later"] as const;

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
const isNext = (t: Touch) => t.outcome === "planned";
/** A contact point in one line: the value, then each source with its day and how sure; who else holds it. */
const pointOut = (p: ContactPoint) =>
  `${p.kind} ${p.kind === "linkedin" ? p.href : p.value}${p.whatsapp ? " (on WhatsApp)" : ""}: ${p.seen.map((s) => `${s.source} ${dayOf(s.at)} ${s.confidence}${s.detail ? ` (${fence(s.detail)})` : ""}`).join("; ")}${p.heldBy.length ? `; also held by ${p.heldBy.join(", ")}` : ""}`;
/** Who a row is about in one line: name and company, or the email address when the book holds neither. */
export const whoOut = (r: { name: string | null; company: string | null; email: string | null }) => {
  const said = [r.name, r.company].filter(Boolean).join(", ");
  return said ? fence(said) : (r.email ?? "unknown");
};
const reasonsOut = (score: Score) => score.parts.slice(0, 2).map((p) => `${p.label} (+${p.points})`);
const chargeOut = (c: NonNullable<PipelineRow["charge"]>) => `${Math.round(c.amountEur)} EUR on ${dayOf(c.at)}${c.plan ? ` (${c.plan})` : ""}`;
/** An open support request as an answer says it: what they asked is their words, fenced. */
const requestOut = (c: SupportCase) => ({ asked: fence(c.request.asked), channel: c.request.channel, severity: c.request.severity, kind: c.request.kind, ...(needsDecision(c.request) ? { needsYourDecision: "a member decides before anything is planned or answered: ask the owner, then log `decision`" } : {}), ...(c.request.decision ? { decision: `${c.request.decision.verdict} by ${c.request.decision.by} on ${dayOf(c.request.decision.at)}: ${fence(c.request.decision.what)}` } : {}), since: iso(c.request.since), waitingOn: c.request.waitingOn, hoursWaiting: c.hoursWaiting, late: c.late, ...(c.request.next ? { next: { due: dayOf(c.request.next.due), what: fence(c.request.next.what) } } : {}) });

function playOut(book: Rulebook, id: string | null) {
  const p = id ? playById(book, id) : undefined;
  return p ? { label: p.label, ask: p.ask, channel: p.channel, stop: p.stop, briefDepth: p.briefDepth } : "none";
}

export type AskArgs = { person?: string; sql?: string; lane?: "support" | "repair" | "channels" | "payments" };

/**
 * THE TO-DO: the short list a founder works now, never the whole pipeline. Everybody with a next action planned,
 * everybody who answered and has none, and the day's new people by score. Then every proposal out and unanswered,
 * and what is broken in it.
 */
export async function askTodo(store: Store, cfg: Config, now: Date, asker: string = cfg.actor) {
  const book = await readBook(store, cfg, now);
  const { rows } = book.pipeline;
  const today = dayOf(now);
  const touchesOf = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  const follow = new Set(Object.keys(cfg.follow ?? {}));
  const people = rows.flatMap((r) => {
    if (!r.focus) return [];
    const mine = touchesOf.get(r.key) ?? [];
    const next = nextActionOf(mine);
    // A followed member's people are on nobody's to-do: he works outside the book.
    if (follow.has(sideOf(next, mine.find((t) => !isNext(t))) ?? "")) return [];
    const group = !next ? 2 : dayOf(next.at) < today ? 0 : dayOf(next.at) === today ? 1 : 3;
    return [{ r, why: r.focus, next, last: mine.find((t) => !isNext(t)), group }];
  });
  // What is due first; among equals, and with nothing planned, the highest score.
  people.sort((a, b) => a.group - b.group || (a.next && b.next ? dayOf(a.next.at).localeCompare(dayOf(b.next.at)) : 0) || b.r.score.total - a.r.score.total);
  // A day holds what its owner can do: past their cap (`config.dailyCap`), what is due waits as "later", in the same order.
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
  const due = rows.filter((r) => r.priority === "P1" || r.priority === "P2");
  // Every proposal out and unanswered, wherever its next step falls: the longest silence first.
  const deals = rows
    .flatMap((r) => {
      const mine = touchesOf.get(r.key) ?? [];
      const deal = openDealOf(mine, now);
      return deal ? [{ r, deal, next: nextActionOf(mine) }] : [];
    })
    .sort((a, b) => b.deal.silentDays - a.deal.silentDays);
  const broken = brokenInvariants({ rows, touchesOf: (key) => touchesOf.get(key) ?? [], briefed: book.briefed, owners: new Set(cfg.owners.map((o) => o.key)), support: supportSideOf(book, now), follow, now, timeZone: cfg.timezone });
  // SUPPORT IS NOT SALES: whoever has a request open is off the list and its counts, under a key of their own.
  const lane = supportLane(book.support.values()).filter((c) => c.proof.verified);
  const unverified = book.support.size - lane.length;
  const waitingOnUs = lane.filter((c) => c.request.waitingOn === "us");
  const leaving = rows.filter((r) => r.churnRisk);
  const arrived = await store.inboxCounts();
  const waiting = { toConfirm: arrived.filter((c) => c.status === "stranger").reduce((n, c) => n + c.n, 0), unmapped: arrived.filter((c) => c.status === "unmapped").reduce((n, c) => n + c.n, 0) };
  return {
    note: FENCE_NOTE,
    today,
    counts: {
      ...Object.fromEntries(TODO_GROUPS.map((g, i) => [g, people.filter((p) => p.group === i).length])),
      waiting: due.filter((r) => !r.focus && !book.support.has(r.key)).length,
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
    todo: people.slice(0, TODO_SIZE).map(({ r, why, next, last, group }) => {
      return held({
        key: r.key,
        who: whoOut(r),
        status: TODO_GROUPS[group],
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
      });
    }),
    // Never mixed in `todo`: how many, the longest wait, and where the list is.
    ...(book.support.size ? { support: { needYourDecision: [...book.support.values()].filter((c) => needsDecision(c.request)).length, waitingOnUs: waitingOnUs.length, waitingOnThem: lane.length - waitingOnUs.length, late: lane.filter((c) => c.late).length, churnRisk: lane.filter((c) => c.churnRisk).length, longestWaitHours: Math.max(0, ...lane.map((c) => c.hoursWaiting)), customerUnverified: unverified, list: `${PRODUCT.tool.ask} { "lane": "support" }` } } : {}),
    ...(leaving.length ? { churnRisk: leaving.map((r) => ({ key: r.key, who: whoOut(r), reasons: r.churnRisk!, play: playById(book.rulebook, r.playId ?? "")?.label ?? "none", link: personUrl(cfg.boardUrl, r.key) })) } : {}),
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

/** One person: who they are, their standing and its reasons, the play, money, use, signals, everything done, the brief. */
export async function askPerson(store: Store, cfg: Config, ref: string, now: Date, actor?: string): Promise<unknown | Refusal> {
  const exact = await store.findPerson(ref);
  const book = await readBook(store, cfg, now);
  // Not a key or an address the book holds: the words a founder says.
  const named = exact ? [] : book.pipeline.rows.filter(namedBy(ref));
  if (named.length > 1) {
    return {
      note: FENCE_NOTE,
      matched: named.length,
      choose: "Several people match. Ask again with the key of the one meant.",
      people: named.slice(0, NAMESAKES_SHOWN).map((r) => held({ key: r.key, who: whoOut(r), country: r.country, stage: r.stage })),
    };
  }
  const key = exact ?? named[0]?.key;
  const one = key ? await loadPeople(store, now, key) : null;
  const facts = one?.facts[0];
  if (!key || !facts) return { ok: false, error: "nobody", message: "Nobody in the book matches this key, email, LinkedIn address, name or company." };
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
  const brief = briefOut((await store.briefs(key))[0]);
  const deal = await dealOf(store, key, now);
  const side = cfg.follow?.[sideOf(next, facts.touches.find((t) => !isNext(t))) ?? ""];
  return {
    key,
    note: FENCE_NOTE,
    kind: signup ? "has an account" : "contact",
    // A conversation logged by hand is stored under the source `founder`: said as the member who asks.
    seenIn: extra.sources.map((s) => (s === "founder" ? (cfg.owners.find((o) => o.key === actor)?.name ?? "you") : s)),
    ...(extra.otherAccounts.length ? { otherAccounts: { note: "The same human holds these accounts of the product too (merged by hand). The standing reads the account above; each of these has its own money and its own use.", accounts: extra.otherAccounts } } : {}),
    ...(extra.merged.length ? { merged: extra.merged.map((m) => fence(m)) } : {}),
    ...(side ? { followed: `${side}'s side, followed: read only. Prepare nothing, draft nothing, ask ${side} nothing and plan no action of his: \`next\` only says what to watch for in what is collected. A member who writes to them himself takes them over.` } : {}),
    identity: held({ ...who, ...Object.fromEntries(Object.entries(fenced).map(([k, v]) => [k, v ? fence(v) : null])) }),
    unknown: [...Object.entries(who).flatMap(([k, v]) => (v ? [] : [k])), ...(deal.buyer.stance ? [] : ["stance"])],
    // How they stand to the purchase, each with where it was read: the call brief reads these, never their source.
    buyer: Object.fromEntries(Object.entries(deal.buyer).map(([k, f]) => [k, f && { ...f, value: typeof f.value === "string" ? f.value : fenceDeep(f.value), source: f.source ? fence(f.source) : null }])),
    ...(deal.quote || deal.offers.length
      ? { deal: { quote: deal.quote ? fenceDeep(deal.quote) : null, offers: fenceDeep(deal.offers), sayable: "Only `quote` amounts and offers with `approved: true` may be said or written to them; an offer not approved is the owner's to approve on the board." } }
      : {}),
    // Each way to reach them with where it was seen; a suggestion waits for the founder's yes or no.
    ...(reach.points.length ? { contact: reach.points.map(pointOut) } : {}),
    ...(reach.suggestions.length ? { contactSuggestions: { ask: "the user: yes (`log` `contact` with the same point, `confidence: \"sure\"`, `by: \"human\"`) or no (`confidence: \"wrong\"`). Never act on one before.", points: reach.suggestions.map(pointOut) } } : {}),
    standing: held({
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
    }),
    play: playOut(book.rulebook, ranked.playId),
    next: nextOut(next, cfg.owners),
    // Each line ends with the stored line's id: what a correction names.
    done: facts.touches.filter((t) => !isNext(t)).map((t) => `${doneOut(t)} [line ${store.lineOf(t.id ?? "")}]`),
    // The support story, apart from what was done to sell: the request and where it stands, the two proofs, every line of it oldest first.
    ...(requests.length || row?.churnRisk
      ? {
          support: {
            request: open ? { ...requestOut(open), lane: proof.verified ? "Support tab: no card on the sales board while it is open, however long it waits" : "Support tab, under \"customer unverified\": no card on the sales board while it is open" } : null,
            proof,
            ...(open && !proof.verified ? { flag: "customer unverified" } : {}),
            lines: requests.map((t) => `${iso(t.at)} ${t.channel} ${t.outcome}${t.note ? `: ${fence(t.note)}` : ""} [line ${store.lineOf(t.id ?? "")}]`),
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
    signals: facts.signals.map(signalOut),
    ...registerOut(cfg, brief, await store.histories(key)),
    brief,
  };
}

/** THE SUPPORT TAB: everybody owed an answer, who waits on us first, the longest wait on top; verified customers, then the requests of people one proof short. Nobody here is on the sales to-do or the board. */
async function askSupport(store: Store, cfg: Config, now: Date) {
  const book = await readBook(store, cfg, now);
  const who = new Map(book.pipeline.rows.map((r) => [r.key, whoOut(r)]));
  const all = supportLane(book.support.values());
  const decide = all.filter((c) => needsDecision(c.request));
  const lane = all.filter((c) => c.proof.verified && !needsDecision(c.request));
  const us = lane.filter((c) => c.request.waitingOn === "us").length;
  const out = (c: SupportCase) => ({ key: c.key, who: who.get(c.key) ?? "unknown", ...requestOut(c), ...(c.churnRisk ? { churnRisk: c.churnRisk } : {}), link: personUrl(cfg.boardUrl, c.key) });
  // Verified customers whose next action stands as a sales line: each sells them something, or is an answer owed that belongs here.
  const toCheck = book.people.facts.flatMap((p) => {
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
    customerUnverified: {
      why: "An open request of somebody one proof short of a customer (the proof missing is named). Answered like any request; not on the sales board while it is open.",
      people: all.filter((c) => !c.proof.verified && !needsDecision(c.request)).map((c) => ({ ...out(c), missing: c.proof.missing })),
    },
    ...(toCheck.length ? { customersWithASalesAction: { why: `Verified customers whose next action is filed under sales. When it answers, fixes or books again something they asked, log it again with \`reason: "support"\`; when it sells, leave it.`, people: toCheck } } : {}),
  };
}

/** THE REPAIR LIST, whole: everything broken in the book now (`rules/invariants.ts`), by invariant. The to-do shows its first items only. */
async function askRepair(store: Store, cfg: Config, now: Date) {
  const book = await readBook(store, cfg, now);
  const touchesOf = new Map(book.people.facts.map((p) => [p.key, p.touches]));
  const broken = brokenInvariants({ rows: book.pipeline.rows, touchesOf: (key) => touchesOf.get(key) ?? [], briefed: book.briefed, owners: new Set(cfg.owners.map((o) => o.key)), support: supportSideOf(book, now), follow: new Set(Object.keys(cfg.follow ?? {})), now, timeZone: cfg.timezone });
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

export async function ask(store: Store, cfg: Config, args: AskArgs, actor: string, now: Date): Promise<unknown> {
  await store.visit(actor, now.toISOString());
  // Found on the live connector, 7 Dec: a client that sends every field (strict schemas) fills the ones it means to
  // leave out with blanks and always picks a lane. A blank is not asked, and a person named is the question, whatever lane came with it.
  const sql = args.sql?.trim() ? args.sql : undefined;
  const person = args.person?.trim() ? args.person : undefined;
  if (sql !== undefined) {
    try {
      return { note: FENCE_NOTE, ...(await store.query(sql, SQL_ROWS)) };
    } catch (err) {
      // Found on the live connector, 7 Dec: assistants guessed columns for six to nine calls. The refusal names them all, so the next SELECT is right.
      return { ok: false, error: "bad_sql", message: `${(err as Error).message}. One SELECT over the book's tables, each with its columns in \`tables\`. The connection cannot write.`, tables: await store.bookColumns() } satisfies Refusal & { tables: Record<string, string[]> };
    }
  }
  if (person !== undefined) return askPerson(store, cfg, person, now, actor);
  if (args.lane === "support") return askSupport(store, cfg, now);
  if (args.lane === "repair") return askRepair(store, cfg, now);
  if (args.lane === "channels") return askChannels(store, cfg, now);
  if (args.lane === "payments") return askPayments(store, cfg, now);
  return askTodo(store, cfg, now, actor);
}

export const ASK_DESCRIPTION = [
  // What an assistant reads first: when to call, and the three everyday asks with their exact call.
  `Looks up the user's CRM (the book): one row per person they deal with (a customer, a lead, a candidate, a partner, an investor), with every email, number and profile of theirs, everything said and done with them, and the reminder they set. Read-only. Call it before answering anything about a person, a company, a deal or the people of the day: the book is the source, never your memory of an earlier answer.`,
  `"Who is X?", "what do we know about X?", "where are we with X?": \`{"person": "X"}\`. X is what the user said: a name, a company, or both; an email address, a LinkedIn profile address or a key work too. Answer from \`identity\`, \`contact\` (each way to reach them, with the source that saw it), \`standing.why\`, \`next\` and \`done\`.`,
  `"Who paid this week?", "what came in this month?": \`{"lane": "payments"}\`: every payment of the last 31 days with who, when and how much. Keep the days asked and add them up yourself; when it is empty say that no payment is logged.`,
  `"What did X say last?", "when did we last talk?": the same call. \`done\` is everything said and done with them, newest first, one line each (the moment in UTC, the channel, what came back, the note), so a day's lines read in order; \`signals\` is what they did on their own. Quote the newest line that is theirs, with its day; when \`done\` is empty say that nothing is logged, never guess.`,
  `"Who needs me today?", "who wrote lately?": \`{}\`, the short list.`,
  `Nobody under that name: the answer is \`error: "nobody"\`. Say so; they enter the book with \`${PRODUCT.tool.log}\` and \`lead\`.`,
  "THE REST IS REFERENCE. The book holds everybody the user may contact, people with an account and cold leads alike, ordered by fixed rules you can read, each with its reasons (no model orders anybody).",
  "With nothing it answers the short list of who needs you now: the short list the user works now, never the whole pipeline. On it: everybody with a reminder planned, everybody who answered and has none, and the day's new people, a fixed number a day taken from the top of that order. One row a person: why they are on the list, the reminder or \"none\", the last thing done, and the two biggest reasons for their place. `counts.waiting` is how many more are due and not on the list.",
  "The short list opens with `openDeals` when a proposal is out and unanswered, whatever day its next step falls on: who, the amount, the day it was sent, how many days they have said nothing, and the next step or \"none\". Five at most, the longest silence first. Name each of them in every report to the user.",
  "Members the workspace only follows (`follow` in its configuration) do not work the book: their people are on no short list, in no count and under no invariant. Prepare nothing for them, ask the followed member nothing, and never plan an action of his: their `next` only says what to watch for in what is collected.",
  "`broken` lists what is wrong in the short list itself (no brief, no reminder, a deal with no next step, a reminder past its day): repair each with the log tool.",
  "SUPPORT IS NOT SALES. Somebody who is owed an answer is not somebody to sell to. A customer is two proofs, both needed: billing says they pay now, the product says they are on a paid offer or hold credit (a trial is not a customer). A request is open when one was logged (`support`) or when a verified customer's reminder is an answer owed (`next` with `reason: \"support\"`). While it is open they are never in `todo` nor its counts, and never on the board: the short list carries one key `support` with how many wait on us, how many are late (a working day, weekends not counted), how many carry the tag churn risk, the longest wait, and how many requests are of somebody not verified. With `lane: \"support\"` it answers the list itself: each request with what they asked, the channel, the severity, since when, who waits, the working hours waited, the answer planned, and `churnRisk` (the reasons) when it has waited more than 5 working days on us or carries money or a debt of ours. Answer those who wait on us before any sale. `customerUnverified` in that answer is the second group: the open requests of people one proof short, with the proofs `missing`; they are answered the same and are not in `todo` either.",
  "`churnRisk` lists the customers who may leave AFTER a support case: their request is closed and a signal remains (it took more than 5 working days, a cancel or refund ask, a refund or promise of ours not settled, a call we missed, a complaint, a charge coming soon after): the reasons and how to keep them. It is a sales category: they are on the board and their row in `todo` carries the reasons. Nobody with an open request is ever in `todo`, in `churnRisk` or on the board, however long it has waited: lateness and the tag \"Churn risk\" show on their line of the support list. With `lane: \"repair\"` it answers everything broken in the book, by invariant: beside the short list's own (no brief, no reminder, a reminder past its day), a customer's answer owed that is filed under sales (`misfiled`), a customer who wrote over a working day ago with no request and no answer (`inbound_unanswered`), a request with no owner, somebody in support and in sales at once (`both_lanes`), a request closed with a refund or promise not settled (`debt_unsettled`). Repair each with the log tool.",
  "`overCapacity` appears when more is due than a member's day holds (`dailyCap` in the workspace's configuration): their first people stay due, the rest read `later`, in the same order. Work the due ones; do not pull from `later`.",
  `With \`person\` it answers that one person: who they are, why they stand where they do (every reason), how to reach them (what to ask, on which channel, when to stop), money, use, signals, the reminder, everything done (each line ends with \`[line <id>]\`: the id \`${PRODUCT.tool.log}\` takes in \`correct\`), and the brief. \`support\` is there for somebody with support lines or a churn risk: the open request or null, the two proofs, every support line oldest first, and the churn reasons. Support lines are never in \`done\`.`,
  "`person` is a key, an email address, a LinkedIn profile address, or what the user says aloud (a name, a company, or both). When several people carry those words the answer is a short list to choose from.",
  "`unknown` lists the fields the book does not hold: never read, which is different from empty or false.",
  "`buyer` says how one person stands to the purchase, each part with where it was read (`source`, `by`, `at`) or null: `persona` (a persona id of the workspace), `stance` (`decides`, `uses`, `champion`, `unknown`) and `decider` (name, role) when it is not them. `deal` holds the deal's `quote` (reference, amounts, options, `validUntil`, `expired`) and its `offers`: each smaller step with its amount, `floor`, `forObjections` and `approved`. Only quote amounts and approved offers may be said to them; a source never is.",
  "With `sql` it runs one SELECT of your own over the book's tables, read-only, for a question the two answers above do not cover.",
  "With `lane: \"channels\"` it answers the channels any tool pushes to (a form, a calendar, a chat, a dialer, a billing system: one address a channel, any JSON): each with its mapping and what arrived, a sample of the payloads that wait for a mapping, the ready mappings (`presets`), and `toConfirm`, the events whose email, phone, LinkedIn address or handle nobody in the book holds (or two people do), with how each is settled. The short list carries `channels` when something waits there.",
  FENCE_NOTE,
].join("\n");
