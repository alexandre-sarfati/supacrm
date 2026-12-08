/**
 * THE TEAM'S CHANNEL: one pass reads the book and posts what is news (`posts.ts` says what and how). Run by `watch`
 * after each sync, so it tells what a connector read, what an assistant logged and what the product's feed said
 * alike. It pings the team, never a customer.
 *
 * ONCE: an event is claimed in the book before it is posted (`meta told:<event>:<person>:<the act's day>`), so two
 * passes, two machines or a restart tell it once; a post the channel refused gives its claim back and is told by the
 * next pass. A book just installed tells nothing that happened before it (`meta notify:since`).
 *
 * A CUSTOMER IN SUPPORT is told apart (`rules/support.ts`): once when a verified customer's request opens, once more
 * when it has waited on us a working day. Support lines are not in the facts the done lines are read from.
 */
import { readBook } from "../book/people.ts";
import type { Book } from "../book/people.ts";
import type { Store } from "@gtmsync/db";
import { notifyOn } from "../config.ts";
import type { Config } from "../config.ts";
import { boardCards, boardSince, needsDecision, proposalAmount, proposalOf } from "@gtmsync/rules";
import type { Standing, SupportCase } from "@gtmsync/rules";
import { DONE_CLAIMS, doneEvent, donePost, doneToTell, eveningPost, isWorkingHour, morningPost, NEWS_MS, signalPost, signalsToTell, supportPost } from "./posts.ts";
import type { DoneWritten, FreshSignal, SupportTold } from "./posts.ts";

export type Message = { content: string; /** The body under the headline, in a coloured block where the channel has one. */ description?: string; color?: number };
/** Posts one message; false when there is nowhere to post or the channel refused. */
export type Post = (m: Message, channel: "team" | "alerts") => Promise<boolean>;

const DISCORD_MAX = 1990;
const EMBED_MAX = 4000;

/** Discord's markdown as Slack reads it: `[a](b)` is `<b|a>`, `**a**` is `*a*`. */
export const slackText = (s: string) => s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "<$2|$1>").replace(/\*\*([^*]+)\*\*/g, "*$1*");

/** A webhook's body: Slack's for a Slack address, Discord's for any other. */
export function webhookBody(url: string, m: Message): unknown {
  if (new URL(url).hostname.endsWith("slack.com")) return { text: slackText([m.content, m.description].filter(Boolean).join("\n")) };
  return { content: m.content.slice(0, DISCORD_MAX), ...(m.description ? { embeds: [{ color: m.color ?? 0x5865f2, description: m.description.slice(0, EMBED_MAX) }] } : {}), allowed_mentions: { parse: [] } };
}

/** The configured webhooks. The alerts' channel is the team's when it has none of its own. */
export function webhookPost(cfg: Config, env: Record<string, string | undefined> = process.env, fetchFn: typeof fetch = fetch): Post {
  return async (m, channel) => {
    const url = (channel === "alerts" && cfg.notify?.alertsWebhookEnv ? env[cfg.notify.alertsWebhookEnv] : undefined) ?? (cfg.notify?.webhookEnv ? env[cfg.notify.webhookEnv] : undefined);
    if (!url || !notifyOn(cfg)) return false;
    try {
      const res = await fetchFn(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(webhookBody(url, m)), signal: AbortSignal.timeout(10_000) });
      if (!res.ok) process.stderr.write(`notify: the channel answered ${res.status}\n`);
      return res.ok;
    } catch (err) {
      process.stderr.write(`notify: ${(err as Error).message}\n`);
      return false;
    }
  };
}

/** How long a claim is kept: past it, the act is no news any more. */
const CLAIM_DAYS = 7;

/** True when this was not claimed yet: it is now. */
async function claim(store: Store, what: string, nowIso: string): Promise<boolean> {
  return store.claimMeta(`told:${what}`, nowIso);
}
const release = (store: Store, what: string): Promise<void> => store.dropMeta(`told:${what}`);

const day = (d: Date, timeZone: string) => d.toLocaleDateString("en-CA", { timeZone });

type NotifyReport = { signals: number; done: number; support: number; morning: boolean; evening: boolean };

/** One pass. `book` is the read the caller already made, when it has one. */
export async function notify(store: Store, cfg: Config, now: Date, post: Post, book?: Book): Promise<NotifyReport> {
  book ??= await readBook(store, cfg, now);
  const out: NotifyReport = { signals: 0, done: 0, support: 0, morning: false, evening: false };
  const nowIso = now.toISOString();
  const tz = cfg.timezone;
  const origin = cfg.boardUrl;
  const language = cfg.notify?.language;
  if (!(await store.meta("notify:since"))) await store.setMeta("notify:since", nowIso);
  const installed = Date.parse((await store.meta("notify:since"))!);
  const since = Math.max(installed, now.getTime() - NEWS_MS);
  await store.dropMetaBefore("told:", new Date(now.getTime() - CLAIM_DAYS * 86_400_000).toISOString());

  const rows = new Map(book.pipeline.rows.map((r) => [r.key, r]));
  const standings = new Map<string, Standing>(book.pipeline.rows.map((r) => [r.key, { score: r.score.total, focus: r.focus }]));
  const who = (key: string) => {
    const r = rows.get(key)!;
    return { key, name: r.name, email: r.email, company: r.company, country: r.country, cold: r.stage === "cold" };
  };
  /** Posts the lines whose claims are all free; a refused post gives them back. */
  const tell = async <T>(items: T[], claimsOf: (t: T) => string[], text: (told: T[]) => string): Promise<number> => {
    const told: { item: T; claims: string[] }[] = [];
    for (const item of items) {
      const claims = claimsOf(item);
      // Every claim is taken, free or not: a signal and a done line about one event then hold each other's.
      const free: boolean[] = [];
      for (const c of claims) free.push(await claim(store, c, nowIso));
      if (free.every(Boolean)) told.push({ item, claims });
    }
    if (!told.length) return 0;
    if (await post({ content: text(told.map((t) => t.item)) }, "team")) return told.length;
    for (const t of told) for (const c of t.claims) await release(store, c);
    return 0;
  };

  const fresh: FreshSignal[] = [];
  const written: DoneWritten[] = [];
  for (const p of book.people.facts) {
    if (!rows.has(p.key)) continue;
    for (const s of p.signals) if (s.at.getTime() >= since && s.at <= now) fresh.push({ ...who(p.key), kind: s.kind, source: s.source, at: s.at });
    for (const t of p.touches) {
      if (t.at.getTime() < since || t.at > now || t.outcome === "planned") continue;
      const sent = proposalOf(t);
      written.push({ ...who(p.key), channel: t.channel, outcome: t.outcome, at: t.at, proposal: sent ? proposalAmount(sent) : null });
    }
  }
  // Things done first: a reply logged with its signal is told as the line a founder wrote, once.
  out.done = await tell(doneToTell(written, now), (d) => DONE_CLAIMS[doneEvent(d)!].map((c) => `${c}:${d.key}:${day(d.at, tz)}`), (told) => donePost(origin, told, standings, language));
  out.signals = await tell(signalsToTell(book.rulebook, fresh, now), (s) => [`${s.kind}:${s.key}:${day(s.at, tz)}`], (told) => signalPost(book.rulebook, origin, told, standings, language));

  const asking = [...book.support.values()].filter((c) => c.proof.verified && rows.has(c.key));
  const told = (c: SupportCase): SupportTold => ({ ...who(c.key), asked: c.request.asked, severity: c.request.severity, kind: c.request.kind, decide: needsDecision(c.request), since: c.request.since, hoursWaiting: c.hoursWaiting, late: c.late });
  const opened = asking.filter((c) => !c.late && c.request.since.getTime() >= since);
  // Late is told while its claim is kept: a request waiting longer than that is not told a third time.
  const late = asking.filter((c) => c.late && c.request.movedAt.getTime() >= installed && now.getTime() - c.request.movedAt.getTime() < CLAIM_DAYS * 86_400_000);
  out.support = await tell(opened, (c) => [`support:${c.key}:${day(c.request.since, tz)}`], (cases) => supportPost(origin, cases.map(told), tz, language));
  out.support += await tell(late, (c) => [`support_late:${c.key}:${day(c.request.movedAt, tz)}`], (cases) => supportPost(origin, cases.map(told), tz, language));

  const daily = async (kind: "morning" | "evening", hour: number, build: () => Promise<Message | null>) => {
    if (!isWorkingHour(now, hour, tz)) return false;
    const key = `${kind}:${day(now, tz)}`;
    if (!(await claim(store, key, nowIso))) return false;
    const message = await build();
    if (message && (await post(message, "team"))) return true;
    // Nothing to say holds the claim (the evening of a day nothing moved); a refused post gives it back.
    if (message) await release(store, key);
    return false;
  };
  const cards = async () => {
    const from = boardSince(now).getTime();
    const touches = new Map(book.people.facts.map((p) => [p.key, p.touches.filter((t) => t.at.getTime() >= from)]));
    const briefed = new Map((await store.briefs()).flatMap((b) => (Date.parse(b.at) >= from ? [[b.person, new Date(b.at)] as const] : [])));
    return boardCards(book.rulebook, book.pipeline.rows, touches, briefed, now);
  };
  out.morning = await daily("morning", cfg.notify?.morningHour ?? 8, async () => {
    const m = morningPost({ cards: await cards(), now, timeZone: tz, origin, language });
    return { content: m.content, description: [m.deals, m.lines, m.stages].filter(Boolean).join("\n\n"), color: 0x5865f2 };
  });
  out.evening = await daily("evening", cfg.notify?.eveningHour ?? 18, async () => {
    const e = eveningPost({ cards: await cards(), now, timeZone: tz, origin, language });
    return e && { content: e.content, description: e.lines, color: 0x80848e };
  });
  return out;
}

