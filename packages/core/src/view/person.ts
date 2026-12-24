/**
 * ONE PERSON AS THE PANEL BESIDE THE BOARD DRAWS THEM (docs/architecture.md, "The views and the pages"), in the panel's own order: who they are, the
 * proposal out, what comes next, the brief, the score with its parts, everything dated in one timeline, then money
 * and usage. Read-only. The product's own lines of the timeline (its steps, the emails it sent) are its feed's
 * (`detail`, docs/architecture.md, "The feed"): without them the panel still stands.
 */
import { listsOf, loadPeople, supportOf, whollyPersonal } from "../book/people.ts";
import { readContacts } from "../book/contacts.ts";
import type { ContactKind } from "../book/contacts.ts";
import type { ListStanding, RecordRow, Store } from "@gtmsync/db";
import type { Config } from "../config.ts";
import { rulebookFor } from "../config.ts";
import type { FeedPerson } from "@gtmsync/rules/feed";
import { ANSWERS, BRIEF_BLOCK_IDS, BRIEF_BLOCK_TITLES, boardSince, columnOf, customerProofOf, dayIn, isCurrentBrief, needsDecision, nextActionOf, openProposalOf, proposalAmount, proposalOf, rank, signalDef } from "@gtmsync/rules";
import type { BoardColumn, BriefBlockId, Channel, Kind, Severity, Signal, Touch, Verdict } from "@gtmsync/rules";
import { PROPOSAL_STEP, TRIAL_STEP, draftOf, holdOf, putOff, silentProposal, stepOf, turnOf, unwiredTrial } from "./today.ts";
import type { Said } from "./today.ts";
import type { PersonaData } from "../book/persona.ts";
import { nameOf, nextView, ownerView } from "./board.ts";
import type { NextView, OwnerView } from "./board.ts";
import { pushedFrom } from "../connectors/any.ts";
import type { Mapping } from "../connectors/any.ts";
import { presetOf } from "../connectors/presets.ts";
import { doorsOf, toolOf } from "./book.ts";
import { STATE_WORDS, standingOf } from "./lists.ts";
import { CHANNEL_WORDS, SIGN, agoWords, dayWords, deadlineWords, gistOf, isTheirs, lineWords, n, boardWords, saidByThem, usOf, voiceOf, placeName, reasonWords, signalWords, supportWords, vocabularyOf, waitedWords, cleanMail, withoutChannel, withoutIds } from "./words.ts";

/** What a product's feed says of one account beyond its facts: dated lines for the timeline. `marks` are what happened to a line since ("clicked", when). */
export type FeedDetail = { timeline?: { at: string; kind: "step" | "email"; title: string; marks?: { label: string; at: string }[] }[] };
/**
 * The product's own lines as they reached this read, and how: `read` now, `kept` from the last good read (the feed
 * did not answer in time), `unread` (no answer, none kept: the lines are missing, not absent), `none` (no product
 * account, or the product holds nothing). Only the timeline's product lines depend on it: nothing else of the view does.
 */
export type ProductLines = { detail: FeedDetail | null; state: "read" | "kept" | "unread" | "none" };

export type TimelineLine = {
  at: string;
  kind: "touch" | "brief" | "email" | "signal" | "step";
  /** Their own answer, in their words: what "They said" keeps. */
  said?: boolean;
  title: string;
  /** A thing done in the page's voice, by first name: "You called Maya", "Maya wrote on WhatsApp" (`voiceOf`). */
  act?: string;
  /** What was said, word for word, or the fact the line records: the note's first sentence. */
  quote?: string | null;
  /** The quote is somebody's own words (a message), not a fact (a call's note, a proposal, a tool's record). */
  quoted?: boolean;
  /** A few grey words after the title. */
  detail?: string;
  /** The whole note of a thing done, when it says more than the title does. */
  note?: string;
  /** The channel it went through, for a thing done or an email. */
  channel?: Channel;
  /** The tool it came through, when the book knows it (`book.ts`, `toolOf`): a page draws that tool's mark. */
  tool?: string;
  /** Who spoke or acted: us, them, or the product by itself. */
  from: "us" | "them" | "product";
  /** A recorded call's evidence (`book/calls.ts`): where it is heard, and what was said word for word. Behind "more", never in a list. */
  evidence?: { recording: string | null; transcript: string | null };
};
export type ContactView = { kind: ContactKind; value: string; href: string; best: boolean; whatsapp: boolean; seen: { source: string; at: string; confidence: "sure" | "likely" | "suggested"; detail: string | null }[]; heldBy: string[] };
type BlockView = { id: BriefBlockId; title: string; text: string };
export type PersonView = {
  /** The member looking has never had an assistant call the book: the panel says to connect one, not to ask it. */
  unconnected?: true;
  key: string;
  at: string;
  timezone: string;
  header: { name: string; /** Their photo, when the book keeps one. */ avatar: string | null; sub: string | null; about: string[]; /** The best phone, E.164 (`contact`). */ phone: string | null; country: string | null; email: string | null; linkedinUrl: string | null; site: string | null };
  /** What a member said is personal with them (`book/people.ts`): the channels in words, or the whole person; who said so and when. Null when nothing is. */
  /** Whose turn it is and the one step (`view/today.ts`), with their words it answers; null when nobody owes a word. */
  turn: { step: string; why: string; said: Said; /** What was answered, and by whom, when they went quiet after it. */ ours: (Said & { who: string }) | null } | null;
  /** Their persona's card, when their row names one that has a card: what to know before writing to them. */
  persona: { name: string; line: string | null; asks: string | null } | null;
  /** A reply written and not sent (a list row's `draft`), while nothing of yours went out after what it answers. */
  draft: string | null;
  /** Their words on a list, which the draft answers: said when no turn says them. */
  answer: string | null;
  /** A list's `hold`: what must be settled before that reply goes. */
  hold: string | null;
  /** What Done and Remind me write, when something is owed or planned with them: the channel and the reminder's words. */
  act: { channel: Channel; what: string } | null;
  /** The team's day, yyyy-mm-dd: what a reminder put off from the panel counts from. */
  day: string;
  /** Where the board has them (the board's own rule, `columnOf`; `support` while a request of theirs is open) and its name there; null when they are on no column. */
  stage: { column: BoardColumn | "support"; title: string } | null;
  personal: { whole: boolean; /** The channels as the book names them (`all` for the whole person). */ ids: string[]; channels: string[]; by: OwnerView | null; at: string } | null;
  /** The workspace reads a product: the page shows the priority and what it is made of. */
  readsProduct: boolean;
  /**
   * Every way to reach them, the best of each kind first, each with the sources that saw it (`source`, when, how
   * sure); `suggestions` wait for the founder's yes or no and are never used before.
   */
  contact: { points: ContactView[]; suggestions: ContactView[] };
  proposal: { amount: string; scope: string; reference: string | null; sentAt: string; lines: { at: string; title: string }[] } | null;
  next: (NextView & { owner: OwnerView | null }) | null;
  /** `say` is what to say first (the first line, the ready message); `rest` is what to read. */
  brief: { writtenAt: string; by: string; say: BlockView[]; rest: BlockView[] } | null;
  /** The campaigns that wrote to them and the lists they are on (`view/lists.ts`). `steps` is null on a list of the user's. */
  lists: { id: string; name: string; state: string; step: number | null; steps: number | null; at: string | null; mailbox: string | null }[];
  score: { total: number; max: 100; why: string; deadline: { at: string; late: boolean } | null; parts: { label: string; points: number }[] };
  /** Newest first. */
  timeline: TimelineLine[];
  money: { label: string; value: string }[];
  usage: { label: string; value: string }[];
  links: { label: string; href: string }[];
  /** How the product's own lines of the timeline were read (`ProductLines`): a page says so when they are missing or kept. */
  product: ProductLines["state"];
  /** Their support case (`rules/support.ts`); null for somebody who never asked for help and is no churn risk. */
  support: {
    /** The open request; null once closed. `hoursWaiting` are working hours waited on us. */
    request: { asked: string; channelWords: string; severity: Severity; kind: Kind | null; decide: boolean; decision: { verdict: Verdict; what: string; by: OwnerView | null; at: string } | null; since: string; waitingOn: "us" | "them"; hoursWaiting: number; waited: string; late: boolean } | null;
    /** In the Support tab's list, off the board: an open request of a verified customer. (Open and not verified: the tab's second group, off the board too.) */
    inLane: boolean;
    /** Both proofs hold. `proofs` says each in words: the one that holds, or why it is missing. */
    verified: boolean;
    proofs: string[];
    /** The support lines as a story, newest first. */
    lines: TimelineLine[];
    /** Null when nothing says they may leave. While the request is open: its tag on the Support tab; once closed: why they are a card on the board. The reasons in words, without the open request's own wait (the request says it): may be empty. */
    churnRisk: string[] | null;
  } | null;
};

/** A list's words for them; one you already talk with is not "not written to", whatever the row was told. */
function listState(standing: ListStanding, touches: readonly Touch[]): string {
  if (standing === "ready" || standing === "known") {
    if (touches.some((t) => ANSWERS.has(t.outcome))) return "In conversation";
    if (touches.some((t) => t.outcome === "sent" || t.outcome === "proposed")) return "Written to";
  }
  return STATE_WORDS[standing];
}

/** Score parts a panel lists. */
const PARTS_SHOWN = 4;

function blocksOf(raw: unknown): BlockView[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((b): BlockView[] => {
    const { id, text, input } = (typeof b === "object" && b !== null ? b : {}) as Record<string, unknown>;
    const known = BRIEF_BLOCK_IDS.find((k) => k === id);
    return known && typeof text === "string" && input === "assistant" ? [{ id: known, title: BRIEF_BLOCK_TITLES[known], text }] : [];
  });
}

/** An amount as a founder reads it, whole: "€66", "$1,200"; a currency with no sign of its own keeps its code ("120 CHF"). */
const moneyWords = (amount: number, currency: string): string => (SIGN[currency.toUpperCase()] ? `${SIGN[currency.toUpperCase()]}${n(Math.round(amount))}` : `${n(Math.round(amount))} ${currency.toUpperCase()}`);
const sentence = (label: string): string => label.slice(0, 1).toUpperCase() + label.slice(1);

/** A booking as the reason, said once: "Booked a call on 7 Dec (Booked 8 Dec, 11:30 with Alex (outreach))" reads "Call booked on 7 Dec for 8 Dec, 11:30 with Alex". */
function bookingWhy(why: string): string {
  return why.replace(/Booked a call (on [^(]+?) \(Booked:? ((?:[^()]|\([^()]*\))*)\)/g, (_all, when: string, what: string) => `Call booked ${when} for ${what.replace(/\s*\([^()]*\)$/, "")}`);
}

/**
 * A link of the catalogue written as a path ("/leads/{id}") is a page of THE PRODUCT, so it opens on the host its feed
 * is read from, never on the book's own (found live, 8 Dec: the board answered "nobody lives here" for its own link).
 * A feed read from a file names no host: the path stays, and the board's old-address rule answers it.
 */
function productHref(cfg: Config, href: string): string {
  if (!href.startsWith("/")) return href;
  const feed = cfg.sources.find((s) => s.type === "feed" && /^https?:\/\//.test(s.location ?? ""));
  return feed ? new URL(href, feed.location!).toString() : href;
}

/** The view as a page reads it: no tool's own id in any text. Null when the book holds nobody under this key, old key, email or LinkedIn address. */
export const personView = async (...asked: Parameters<typeof personViewOf>) => withoutIds(await personViewOf(...asked));
/** `product`: the product's own lines, or how they are read once the person and their records are known (asked while the rest of the book is read). */
async function personViewOf(store: Store, cfg: Config, ref: string, now: Date, product: ProductLines | Promise<ProductLines> | ((key: string, records: RecordRow[]) => Promise<ProductLines>) = { detail: null, state: "none" }): Promise<PersonView | null> {
  const key = await store.findPerson(ref);
  if (!key) return null;
  // Everything the page reads of this person, at once: the wait is the slowest read, not their sum.
  let feed = typeof product === "function" ? undefined : product;
  const [one, history, doors, { records, reach }] = await store.together(
    () => loadPeople(store, now, key),
    () => store.briefHistory(key),
    () => doorsOf(store),
    async () => {
      const records = await store.records(key);
      if (typeof product === "function") (feed = product(key, records)).catch(() => {});
      return { records, reach: await readContacts(store, key, records) };
    },
  );
  const facts = one.facts[0];
  if (!facts) return null;
  const tz = cfg.timezone;
  const book = rulebookFor(cfg);
  const words = boardWords(cfg.catalogue);
  const r = rank(book, facts, now);
  const asked = [...(one.support.get(key) ?? [])].sort((a, b) => b.at.getTime() - a.at.getTime());
  const { cases, churn } = supportOf(book, one!, now);
  const open = cases.get(key);
  // Support is not sales: while a request of theirs is open, the support block says what is owed.
  const theirTurn = open || whollyPersonal(one.extra.get(key)?.personal) ? null : turnOf(facts.touches, now, facts.paying);
  // Put off to a later day: the reminder says what is next, as on Today.
  const turn = theirTurn && theirTurn.kind !== "spam" && putOff(facts.touches, now, cfg.timezone) ? null : theirTurn;
  const cardId = facts.identity.persona;
  const card = cardId && cardId !== "none" ? (await store.personas()).find((c) => c.id === cardId) : undefined;
  const cardData = card && (JSON.parse(card.data) as PersonaData);
  // The channel of the last line, for a step no message of theirs or plan of ours names.
  const lastOn = facts.touches.find((t) => t.outcome !== "planned" && t.channel !== "event")?.channel ?? "email";
  const planned = nextActionOf(facts.touches);
  const act = open || whollyPersonal(one.extra.get(key)?.personal) ? null
    : turn && (turn.kind === "move" || turn.kind === "quiet") ? { channel: turn.their.by, what: stepOf(turn).step }
    : planned ? { channel: planned.channel, what: planned.note ?? "Follow up" }
    : unwiredTrial(facts, now, cfg.timezone) ? { channel: lastOn, what: TRIAL_STEP }
    : silentProposal(facts.touches, now, cfg.timezone) ? { channel: lastOn, what: PROPOSAL_STEP }
    : null;
  const proof = customerProofOf(facts, now);
  const id = facts.identity;
  const { money, usage, touches } = facts;
  const theirs = (t: { outcome: string }) => (isTheirs(t) ? "them" : "us");
  const vocab = vocabularyOf(cfg);
  const day = (d: Date) => dayWords(d, now, tz);
  const first = id.name?.trim().split(/\s+/)[0] || id.email?.split("@")[0] || "They";
  const who = (owner: string) => [...cfg.owners, ...(cfg.former ?? [])].find((o) => o.key === owner)?.name.split(/\s+/)[0] ?? "a founder";
  const assistant = (owner: string) => `${who(owner)}'s ${words.assistant ?? "assistant"}`;

  // A brief of an older shape is read as no brief, in the timeline too.
  // A brief written before something was said personal may quote it: it is no longer shown.
  const since = one.extra.get(key)?.personal?.at ?? "";
  const brief = history.find((b) => b.at > since && isCurrentBrief(JSON.parse(b.blocks)));
  const blocks = brief ? blocksOf(JSON.parse(brief.blocks)) : [];
  const said = (b: BlockView) => b.id === "opener" || b.id === "message";

  // The timeline, in this order so that on the same instant a thing done stays above a brief, an email, a signal, a step.
  const timeline: (Omit<TimelineLine, "at"> & { at: Date })[] = [];
  // A line a channel pushed (`book/any.ts`) is named by its tool, and whose act it was is read with the channel's mapping.
  const pushed = (t: { collected?: true; externalId?: string | null }) => (t.collected && t.externalId ? doors.get(t.externalId.slice(0, t.externalId.indexOf(":"))) : undefined);
  const recorded = new Map((await store.calls(touches.flatMap((t) => (t.channel === "call" && t.externalId ? [t.externalId] : [])))).map((c) => [c.external_id, c]));
  for (const t of touches) {
    if (t.outcome === "planned") continue;
    const sent = proposalOf(t);
    const gist = sent ? proposalAmount(sent) : gistOf(t.note);
    const whole = t.note?.replace(/\s+/g, " ").trim().replace(/[.!?]$/, "");
    const call = t.externalId ? recorded.get(t.externalId) : undefined;
    const door = pushed(t);
    if (door) {
      const preset = presetOf(door.preset ?? door.name);
      const from = pushedFrom([door.mapping ? (JSON.parse(door.mapping) as Mapping) : null, preset?.mapping], t);
      timeline.push({ at: t.at, kind: "touch", title: gist ?? lineWords(t), ...voiceOf(t, first, from, usOf(cfg, store.viewer, t.by)), detail: `via ${preset?.vendor ?? door.name}`, tool: preset?.slug ?? door.name, ...(t.note && whole !== gist ? { note: t.note } : {}), channel: t.channel, from });
      continue;
    }
    const tool = toolOf(t, doors);
    const voice = voiceOf(t, first, theirs(t), usOf(cfg, store.viewer, t.by));
    timeline.push({ at: t.at, kind: "touch", title: gist ? `${lineWords(t)}: ${gist}` : lineWords(t), ...voice, ...(sent ? { quote: gist, quoted: false } : {}), detail: `by ${who(t.by)}`, ...(tool ? { tool } : {}), ...(t.note && whole !== gist ? { note: t.note } : {}), channel: t.channel, from: theirs(t), said: saidByThem(t), ...(call ? { evidence: { recording: call.recording, transcript: call.transcript } } : {}) });
  }
  if (brief) timeline.push({ at: new Date(brief.at), kind: "brief", title: "Brief written", detail: `with ${assistant(brief.actor)}`, from: "us" });
  // Everything of the book is read by now: the product's lines are waited for last, and only as long as their reader allows.
  const { detail, state } = await feed!;
  for (const e of detail?.timeline?.filter((l) => l.kind === "email") ?? []) {
    const back = (e.marks ?? []).map((m) => `${m.label} ${day(new Date(m.at))}`).join(" · ");
    timeline.push({ at: new Date(e.at), kind: "email", title: e.title, ...(back ? { detail: back } : {}), channel: "email", from: "product" });
  }
  // The product's own signals carry a code of its own as detail: only a reason to cancel is words worth reading.
  const account = records.find((rec) => rec.kind === "account");
  const own = new Set(account ? (JSON.parse(account.data) as FeedPerson).signals.map((s) => `${s.kind} ${s.at}`) : []);
  const signalDetail = (s: Signal) => {
    const told = s.detail && (!own.has(`${s.kind} ${s.at.toISOString()}`) || signalDef(book, s.kind).role === "cancel_reason") ? s.detail.replace(/_/g, " ") : null;
    return [s.count != null && s.count > 1 ? `${s.count} times` : null, told].filter(Boolean).join(" · ");
  };
  // An outside event written twice (a booking is a line done AND a signal of theirs, on the same instant) is told once, by its line.
  const eventAt = new Set(touches.flatMap((t) => (t.externalId && t.outcome !== "planned" ? [t.at.getTime()] : [])));
  for (const s of facts.signals) {
    if (eventAt.has(s.at.getTime())) continue;
    const told = signalDetail(s);
    timeline.push({ at: s.at, kind: "signal", title: signalWords(book, words, s.kind), ...(told ? { detail: told } : {}), from: "them" });
  }
  for (const s of detail?.timeline?.filter((l) => l.kind === "step") ?? []) timeline.push({ at: new Date(s.at), kind: "step", title: s.title, from: "them" });
  if (facts.signedUpAt) timeline.push({ at: facts.signedUpAt, kind: "step", title: "Signed up", from: "them" });
  timeline.sort((a, b) => b.at.getTime() - a.at.getTime());
  const lines = timeline.map((l) => ({ ...l, at: l.at.toISOString() }));

  const lists = await listsOf(store, { person: key, email: id.email, linkedinUrl: id.linkedinUrl });

  // What comes next: the sales action, or the answer planned for their open request.
  const next = nextActionOf(touches) ?? nextActionOf(asked);
  const proposal = openProposalOf(touches, now);
  const c = money.nextCharge;
  // What the billing system takes, in the currency it takes it in; else what they pay a month.
  const stake = c && c.amountEur > 0 ? `${moneyWords(c.own?.amount ?? c.amountEur, c.own?.currency ?? "EUR")} on ${day(c.at)}` : money.mrrEur > 0 ? `${moneyWords(money.mrrEur, "EUR")} a month` : null;
  const paid = money.plan?.lastPaid ?? null;
  const topUp = money.topUps.find((t) => t.kind === "paid") ?? null;
  const shown = (pairs: [string, string | null | false][]) => pairs.flatMap(([label, value]) => (value ? [{ label, value }] : []));
  const contactView = (p: (typeof reach.points)[number]): ContactView => ({ kind: p.kind, value: p.kind === "linkedin" ? `in/${p.value}` : p.value, href: p.href, best: reach.best[p.kind] === p, whatsapp: p.whatsapp, seen: p.seen, heldBy: p.heldBy });
  const persona = id.persona && id.persona !== "none" ? id.persona.replace(/[_-]/g, " ") : null;

  // Why now, the play's reason first: an open request and its wait, then what makes them a churn risk; what they
  // use ("Paying, 54 invitations sent") only when nothing else says why. The open request's wait is said once.
  const reasons = open ? open.churnRisk : (churn.get(key)?.reasons ?? null);
  const others = (reasons ?? []).filter((x) => !(open && /has waited on us/.test(x)));
  const asked0 = open && `Asked ${day(open.request.since)}`;
  const whyNow = open
    ? [open.request.waitingOn === "them" ? `${asked0}, we answered: waiting on them` : open.hoursWaiting > 0 ? `${asked0}, no answer for ${waitedWords(open.hoursWaiting)}` : `${asked0}, waiting on us`, ...others.map((x) => reasonWords([x], now, tz).replace(/^./, (c) => c.toLowerCase()))].join("; ")
    : reasons
      ? reasonWords(reasons, now, tz)
      : bookingWhy(vocab.why(r.why));
  const mark = one.extra.get(key)?.personal ?? null;
  // The board's column, read as the board reads it (`cardsOf`): its touches since `boardSince`, their latest brief of any shape.
  const from = boardSince(now).getTime();
  const column = open ? "support" : columnOf(book, { ...r, churnRisk: churn.get(key)?.reasons ?? null }, touches.filter((t) => t.at.getTime() >= from), history[0] ? new Date(history[0].at) : null, now);
  return {
    turn: turn && { ...stepOf(turn), said: turn.their, ours: turn.kind === "quiet" ? { ...turn.ours, who: usOf(cfg, store.viewer, turn.ours.owner) } : null },
    persona: card ? { name: card.name, line: cardData!.line ?? cardData!.who ?? cardData!.situation ?? null, asks: cardData!.first_line ?? cardData!.angle ?? null } : null,
    key,
    draft: draftOf(lists.map((l) => l.row), touches),
    answer: lists.map((l) => (JSON.parse(l.row.data) as { answer?: string }).answer).filter(Boolean).map((a) => cleanMail(a!))[0] ?? null,
    hold: holdOf(lists.map((l) => l.row)),
    act,
    day: dayIn(now, tz),
    at: now.toISOString(),
    timezone: tz,
    header: {
      name: nameOf(id),
      avatar: one.extra.get(key)?.avatar ?? null,
      sub: [id.role, id.company].filter(Boolean).join(" · ") || null,
      about: [vocab.stage(r.stage), [id.city, placeName("region", id.country)].filter(Boolean).join(", "), placeName("language", id.language), persona].filter((v): v is string => Boolean(v)),
      phone: reach.best.phone?.value ?? null,
      country: id.country,
      email: reach.best.email?.value ?? id.email,
      linkedinUrl: reach.best.linkedin?.href ?? id.linkedinUrl,
      site: reach.best.site?.value ?? (id.companySite?.replace(/^https?:\/\//, "").replace(/\/$/, "") || null),
    },
    stage: column && { column, title: column === "support" ? "Support" : vocabularyOf(cfg, r.stage !== "cold").columns[column].title },
    personal: mark ? { whole: whollyPersonal(mark), ids: mark.channels, channels: mark.channels.map((c) => CHANNEL_WORDS[c as Channel] ?? c), by: ownerView(cfg.owners, mark.by), at: mark.at } : null,
    contact: { points: reach.points.map(contactView), suggestions: reach.suggestions.map(contactView) },
    readsProduct: vocab.product,
    lists: lists.map(({ row, list, steps }) => ({ id: list.id, name: list.name, state: listState(standingOf(row), touches), step: row.step, steps, at: row.last_at, mailbox: row.mailbox })),
    // The deal in ten seconds: what was done, oldest first, a line each; the notes are in the timeline.
    proposal: proposal && { amount: proposalAmount(proposal), scope: proposal.scope, reference: proposal.reference, sentAt: proposal.at.toISOString(), lines: lines.filter((l) => l.kind === "touch").reverse().map((l) => ({ at: l.at, title: l.title })) },
    next: next && { ...nextView(next, now, tz), owner: ownerView(cfg.owners, next.by) },
    brief: brief && blocks.length ? { writtenAt: new Date(brief.at).toISOString(), by: assistant(brief.actor), say: blocks.filter(said), rest: blocks.filter((b) => !said(b)) } : null,
    score: { total: Math.round(r.score.total), max: 100, why: whyNow, deadline: r.deadline && { at: r.deadline.toISOString(), late: deadlineWords(r.deadline, now, tz).late }, parts: r.score.parts.slice(0, PARTS_SHOWN) },
    timeline: lines,
    support:
      asked.length || churn.has(key)
        ? {
            request: open ? { asked: withoutChannel(open.request.asked, open.request.channel), channelWords: CHANNEL_WORDS[open.request.channel] ?? open.request.channel, severity: open.request.severity, kind: open.request.kind, decide: needsDecision(open.request), decision: open.request.decision && { verdict: open.request.decision.verdict, what: open.request.decision.what, by: ownerView(cfg.owners, open.request.decision.by), at: open.request.decision.at.toISOString() }, since: open.request.since.toISOString(), waitingOn: open.request.waitingOn, hoursWaiting: open.hoursWaiting, waited: waitedWords(open.hoursWaiting), late: open.late } : null,
            inLane: open !== undefined && proof.verified,
            verified: proof.verified,
            proofs: [...(proof.billing ? ["billing: they pay now"] : []), ...(proof.product ? ["product: on a paid offer"] : []), ...proof.missing],
            lines: asked.map((t) => ({ at: t.at.toISOString(), kind: "touch", title: supportWords(t), detail: `by ${who(t.by)}`, channel: t.channel, from: theirs(t) })),
            churnRisk: reasons && (others.length ? [reasonWords(others, now, tz)] : []),
          }
        : null,
    // The product's block, top to bottom as a founder asks it: on what plan, what comes next, what was paid, since when.
    money: shown([
      ["Plan", money.plan?.name ?? (money.freePeriod ? "Free period" : facts.inTrial ? "Trial" : null)],
      ["Trial ends", facts.inTrial && money.trialEndsAt && day(money.trialEndsAt)],
      [c ? "Next charge" : "They pay", stake],
      ["Last paid", paid && `${moneyWords(paid.amount, money.plan!.currency)} on ${day(paid.at)}`],
      ["Paid by", money.plan?.paidBy ?? null],
      ["Last top-up", topUp && `${moneyWords(topUp.amount, topUp.currency)} on ${day(topUp.at)}`],
      ["Card failed", money.cardFailedAt && day(money.cardFailedAt)],
      ["Access ends", money.cancelAt && day(money.cancelAt)],
      ["Signed up", facts.signedUpAt && day(facts.signedUpAt)],
    ]),
    usage: shown([...(words.numbers ?? []).map((m): [string, string | false] => [sentence(m.label), (usage.metrics[m.metric] ?? 0) > 0 && n(usage.metrics[m.metric]!)]), ["Last active", usage.lastActiveAt && agoWords(usage.lastActiveAt, now, tz)]]),
    links: facts.accountId ? (words.links ?? []).map((l) => ({ label: l.label, href: productHref(cfg, l.href.replace("{id}", encodeURIComponent(facts.accountId!))) })) : [],
    product: state,
  };
}

