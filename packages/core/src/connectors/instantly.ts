/**
 * INSTANTLY, READ ONLY: who clicked, answered or was marked interested in a cold email campaign, as cold leads and
 * signals. Somebody else runs the campaigns: nothing here creates, changes or deletes anything there, and `READS` is
 * the whole list of calls this file can make.
 *
 * API v2 (https://developer.instantly.ai), Bearer key:
 * - `GET  /api/v2/campaigns?limit&starting_after` (scope `campaigns:read`): `{ items, next_starting_after? }`.
 * - `POST /api/v2/leads/list` body `{ campaign, limit, starting_after }` (scope `leads:read`): the documented way to
 *   LIST leads, a POST only for the arguments it takes; it writes nothing. Each lead carries its own engagement
 *   (counts, last click / reply / interest change), so no email is read and no reply text ever reaches the book. Its
 *   own columns give the LinkedIn address the list was loaded with (`payload`), and the mailbox of ours that last wrote
 *   to them (`last_contacted_from`, else `status_summary.lastStep.from`): kept on the lead, never looked up elsewhere.
 *
 * WHICH CAMPAIGNS: a workspace is often shared. A campaign is read when its name contains one of `include` (all of
 * them when `include` is empty) and none of `exclude`, any case; a campaign with no name is never read. A lead of an
 * excluded campaign is never asked for. The names left out are in the pass's note, so a campaign named otherwise
 * is seen in the sync's report.
 *
 * The leads list has no "changed since" filter, so a pass walks the campaigns' leads page after page, stops at its
 * page budget and resumes there on the next one. Only an act dated after `since` (the start of the last walk that
 * reached the end) becomes a signal (with `lists`, an answer of any date does), and a person with no such act is not stored: the book holds people who did
 * something, not the list a campaign mails. An open is no act (a mail client opens mail): counted in the lead's
 * facts, never a signal. A signal's id is the lead, the kind and the act's date: read twice, written once.
 */
import type { ListInput, ListRowInput, ListState } from "@gtmsync/db";
import type { Push } from "../book/push.ts";
import { gistOf } from "./any.ts";
import type { Connector, Pulled, SignalInput, SourceConfig } from "./types.ts";
import { getJson, momentOf, profileUrl, textOf, tokenOf, wordsOf } from "./types.ts";

const BASE = "https://api.instantly.ai";
const READS = { campaigns: { method: "GET", path: "/api/v2/campaigns" }, leads: { method: "POST", path: "/api/v2/leads/list" } } as const;

const PAGE = 100;
/** A workspace with more campaigns than this is not read whole. */
const MAX_CAMPAIGN_PAGES = 10;
/** 3,000 leads a pass: a few seconds of reads, far under the rate limit. */
const MAX_PAGES = 30;
/** Older signals are not read by the rules (`SIGNAL_DAYS`), so the first walk skips them. */
const FIRST_WALK_DAYS = 90;
/** `lt_interest_status`: the ones that say yes, with the label Instantly shows. No show (-4) is neither a yes nor a no. */
const INTERESTED = new Map([[1, "Interested"], [2, "Meeting booked"], [3, "Meeting completed"], [4, "Won"]]);
/** The meeting took place, in the tool's own words. */
const MET = new Set([3, 4]);
/** Not interested, wrong person, lost: they said no. */
const SAID_NO = new Set([-1, -2, -3]);
/** A reply while "out of office" is the mailbox answering, not the person. */
const OUT_OF_OFFICE = 0;
/** Lead `status`. */
const BOUNCED = -1;
const UNSUBSCRIBED = -2;

type Step = { delay?: number; variants?: { subject?: string | null; body?: string | null; v_disabled?: boolean }[] };
type Campaign = { id?: string; name?: string | null; status?: number; sequences?: { steps?: Step[] }[] };
export type InstantlyLead = {
  id?: string;
  campaign?: string | null;
  status?: number;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  company_name?: string | null;
  company_domain?: string | null;
  website?: string | null;
  job_title?: string | null;
  email_open_count?: number;
  email_click_count?: number;
  email_reply_count?: number;
  email_opened_step?: number | null;
  email_clicked_step?: number | null;
  email_replied_step?: number | null;
  lt_interest_status?: number;
  timestamp_created?: string | null;
  timestamp_last_contact?: string | null;
  timestamp_last_click?: string | null;
  timestamp_last_reply?: string | null;
  timestamp_last_interest_change?: string | null;
  /** The mailbox of ours that last wrote to them. */
  last_contacted_from?: string | null;
  status_summary?: { lastStep?: { from?: string | null; stepID?: string | null; timestampExecuted?: string | null } | null } | null;
  /** The list's own columns, as it was loaded: the LinkedIn address among them (`linkedIn`, `Linkedin`, `linkedin_url`). */
  payload?: Record<string, unknown> | null;
};

/** The first of a lead's own columns under such a name that `read` takes, or null. */
const ownColumn = (lead: InstantlyLead, name: RegExp, read: (v: unknown) => string | null = textOf) => Object.entries(lead.payload ?? {}).reduce<string | null>((said, [k, v]) => said ?? (name.test(k) ? read(v) : null), null);
const linkedinOf = (lead: InstantlyLead) => ownColumn(lead, /^linkedin(_?url)?$/i, profileUrl);
const nameOf = (lead: InstantlyLead) => [lead.first_name, lead.last_name].map((s) => s?.trim()).filter(Boolean).join(" ") || null;
const mailboxOf = (lead: InstantlyLead) => textOf(lead.last_contacted_from) ?? textOf(lead.status_summary?.lastStep?.from);
const countsOf = (lead: InstantlyLead) => ({ opens: lead.email_open_count ?? 0, clicks: lead.email_click_count ?? 0, replies: lead.email_reply_count ?? 0 });

/** An email's body as the words read: tags out, a line kept a line. */
const plain = (html: string) => html.replace(/<br\s*\/?>|<\/(div|p)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const CAMPAIGN_STATUS = new Map([[0, "draft"], [1, "running"], [2, "paused"], [3, "finished"], [4, "running"], [-99, "suspended"], [-1, "unhealthy"], [-2, "blocked"]]);

/** A campaign as a list with its steps: what each email says, and how many days after the one before it leaves. */
function listOfCampaign(c: Campaign, source: string): ListInput {
  const steps = (c.sequences?.[0]?.steps ?? []).map((s) => ({ delay: s.delay ?? 0, variants: (s.variants ?? []).filter((v) => !v.v_disabled).map((v) => ({ subject: v.subject?.trim() ?? "", body: plain(v.body ?? "") })) }));
  return { id: c.id!, name: c.name!.trim(), source, status: CAMPAIGN_STATUS.get(c.status ?? 0) ?? null, steps };
}

/** Where a lead is in its campaign. An unsubscribe outranks a yes or a no, which outrank a later bounce, which outranks a plain reply; a mailbox that answered by itself is no reply. */
function stateOf(lead: InstantlyLead): ListState {
  const interest = lead.lt_interest_status;
  if (lead.status === UNSUBSCRIBED) return "unsubscribed";
  if (interest !== undefined && INTERESTED.has(interest)) return "interested";
  if (interest !== undefined && SAID_NO.has(interest)) return "no";
  if (lead.status === BOUNCED) return "bounced";
  if (lead.email_reply_count && interest !== OUT_OF_OFFICE) return "replied";
  if (lead.status === -3) return "skipped";
  if (!lead.status_summary?.lastStep && !lead.timestamp_last_contact) return "ready";
  return lead.status === 3 ? "finished" : "sending";
}

/** A lead of the campaign asked for, with its id. */
type Read = InstantlyLead & { id: string };

/** A lead as a row of its campaign, whatever they did. */
function rowOfLead(lead: Read, campaign: { id: string }): ListRowInput {
  const last = lead.status_summary?.lastStep;
  // `<sequence>_<step>_<variant>`, each counted from 0.
  const step = /^\d+_(\d+)_\d+$/.exec(last?.stepID ?? "")?.[1];
  return {
    list: campaign.id,
    id: lead.id,
    email: lead.email,
    linkedinUrl: linkedinOf(lead),
    name: nameOf(lead),
    role: textOf(lead.job_title) ?? ownColumn(lead, /^(job_?title|role|headline)$/i),
    company: textOf(lead.company_name),
    country: ownColumn(lead, /^country$/i),
    persona: ownColumn(lead, /^persona$/i),
    state: stateOf(lead),
    step: step === undefined ? null : Number(step) + 1,
    firstAt: momentOf(lead.timestamp_created),
    lastAt: momentOf(last?.timestampExecuted) ?? momentOf(lead.timestamp_last_contact),
    mailbox: mailboxOf(lead),
    data: { ...countsOf(lead), ...(MET.has(lead.lt_interest_status ?? 0) ? { met: true } : {}), ...(typeof lead.email_replied_step === "number" && lead.email_replied_step >= 0 && lead.email_reply_count ? { answeredStep: lead.email_replied_step + 1 } : {}) },
  };
}

type Page<T> = { items?: T[]; next_starting_after?: string };
type Item = NonNullable<Pulled["leads"]>[number];

/** Where the walk stands, kept between passes as the connector's cursor. */
export type InstantlyCursor = {
  /** Acts dated before this were saved by a walk that reached the end. */
  since: string;
  /** When the walk in progress began; it becomes `since` once it reaches the end. */
  walkStartedAt: string;
  /** The campaign and the last lead read in it, when the last pass stopped at its budget. */
  resume: { campaignId: string; after: string | null } | null;
};

type CampaignFilter = { include: readonly string[]; exclude: readonly string[] };

/** Whether a campaign is ours to read: "excluded" before anything else, then "other" when it names none of `include`. */
export function campaignIs(name: string | null | undefined, f: CampaignFilter): "ours" | "excluded" | "other" {
  const n = name?.trim().toLowerCase();
  if (!n || f.exclude.some((w) => n.includes(w.toLowerCase()))) return "excluded";
  return f.include.length === 0 || f.include.some((w) => n.includes(w.toLowerCase())) ? "ours" : "other";
}

/** One lead with its acts since `since`; null when there is none, or the lead is not to be read. Pure. */
function itemOfLead(lead: Read, campaign: { id: string; name: string }, since: Date, source: string): Item | null {
  const interest = lead.lt_interest_status;
  const yes = interest === undefined ? undefined : INTERESTED.get(interest);
  // An address that stopped working after a yes: the person is still one to know.
  if (lead.status === UNSUBSCRIBED || (lead.status === BOUNCED && !yes) || (interest !== undefined && SAID_NO.has(interest))) return null;
  const acts: { kind: string; at: string | null; count?: number; daily: boolean; detail: string }[] = [
    { kind: "cold_email_clicked", at: momentOf(lead.timestamp_last_click), count: lead.email_click_count, daily: true, detail: campaign.name },
    { kind: "cold_email_replied", at: interest === OUT_OF_OFFICE ? null : momentOf(lead.timestamp_last_reply), count: lead.email_reply_count, daily: false, detail: campaign.name },
    { kind: "cold_interested", at: yes ? momentOf(lead.timestamp_last_interest_change) : null, daily: false, detail: `${campaign.name}: marked "${yes}" in Instantly` },
  ];
  const signals = acts.flatMap(({ kind, at, count, daily, detail }): SignalInput[] => {
    if (!at || new Date(at) < since) return [];
    // Clicks repeat within minutes: one signal a day. A reply or a change of interest is its own act.
    return [{ kind, at, ...(count ? { count } : {}), detail, externalId: `${lead.id}:${kind}:${daily ? at.slice(0, 10) : at}` }];
  });
  if (!signals.length) return null;
  const name = nameOf(lead);
  const site = textOf(lead.website) ?? textOf(lead.company_domain);
  const company = textOf(lead.company_name);
  const role = textOf(lead.job_title);
  const linkedinUrl = linkedinOf(lead);
  const mailbox = mailboxOf(lead);
  return {
    lead: {
      source,
      sourceId: lead.id,
      ...(lead.email?.trim() ? { email: lead.email.trim().toLowerCase() } : {}),
      ...(name ? { name } : {}),
      ...(company ? { company } : {}),
      ...(site ? { companySite: site } : {}),
      ...(linkedinUrl ? { linkedinUrl } : {}),
      ...(role ? { role } : {}),
      facts: {
        campaign: campaign.name,
        campaignId: campaign.id,
        step: lead.email_replied_step ?? lead.email_clicked_step ?? lead.email_opened_step ?? null,
        ...countsOf(lead),
        ...(yes ? { interest: yes } : {}),
        ...(mailbox ? { mailbox } : {}),
      },
    },
    signals,
  };
}

/** One bounded pass: at most `maxPages` pages of leads, and the cursor the next one starts from. */
export async function pullInstantly(o: { apiKey: string; cursor: InstantlyCursor | null; now: Date; filter: CampaignFilter; source: string; maxPages: number; /** Every lead of our campaigns as a row of its list, beside those who did something. */ lists?: boolean; fetchFn?: typeof fetch }): Promise<Pulled> {
  const read = <T>(which: keyof typeof READS, params: Record<string, string | number>) => {
    const { method, path } = READS[which];
    const url = new URL(path, BASE);
    if (method === "GET") for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
    return getJson<Page<T>>(url, o.apiKey, { method, ...(method === "POST" ? { body: params } : {}), fetchFn: o.fetchFn });
  };
  const cursor: InstantlyCursor = o.cursor ?? { since: new Date(o.now.getTime() - FIRST_WALK_DAYS * 86_400_000).toISOString(), walkStartedAt: o.now.toISOString(), resume: null };
  const since = new Date(cursor.since);

  // Every campaign that is ours, by id, so a walk meets them in the same order on every pass.
  const ours: { id: string; name: string }[] = [];
  const lists: ListInput[] = [];
  const rows: ListRowInput[] = [];
  const held = o.lists ? { lists: { lists, rows } } : {};
  const otherDropped: string[] = [];
  let excluded = 0;
  for (let i = 0, after: string | undefined; i < MAX_CAMPAIGN_PAGES; i++) {
    const page = await read<Campaign>("campaigns", { limit: PAGE, ...(after ? { starting_after: after } : {}) });
    for (const c of page.items ?? []) {
      if (!c.id) continue;
      const is = campaignIs(c.name, o.filter);
      if (is === "excluded") excluded++;
      else if (is === "other") otherDropped.push(c.name!.trim());
      else {
        ours.push({ id: c.id, name: c.name!.trim() });
        lists.push(listOfCampaign(c, o.source));
      }
    }
    after = page.next_starting_after;
    if (!after) break;
  }
  ours.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  // Resume in the campaign the last pass stopped in; when it is gone, in the next one by id.
  const resume = cursor.resume;
  const leads: Item[] = [];
  const note = { campaigns: ours.length, excluded, otherDropped, pages: 0, leadsRead: 0, walkDone: false };
  for (const campaign of resume ? ours.filter((c) => c.id >= resume.campaignId) : ours) {
    let after = resume?.campaignId === campaign.id ? resume.after : null;
    for (;;) {
      if (note.pages >= o.maxPages) return { leads, ...held, note, cursor: JSON.stringify({ ...cursor, resume: { campaignId: campaign.id, after } } satisfies InstantlyCursor) };
      const page = await read<InstantlyLead>("leads", { campaign: campaign.id, limit: PAGE, ...(after ? { starting_after: after } : {}) });
      note.pages++;
      const items = page.items ?? [];
      note.leadsRead += items.length;
      for (const l of items as Read[]) {
        // A lead handed back under another campaign than the one asked for is not read: it may be an excluded one.
        if (!l.id || l.campaign !== campaign.id) continue;
        const row = o.lists ? rowOfLead(l, campaign) : null;
        if (row) rows.push(row);
        // Who answered is a person of the book however long ago it was, on the day they did.
        const item = itemOfLead(l, campaign, row?.state === "interested" || row?.state === "replied" ? new Date(0) : since, o.source);
        if (item) leads.push(item);
      }
      if (!page.next_starting_after || !items.length) break;
      after = page.next_starting_after;
    }
  }
  // The walk reached the end: the next one starts from when this one began.
  note.walkDone = true;
  return { leads, ...held, note, cursor: JSON.stringify({ since: cursor.walkStartedAt, walkStartedAt: o.now.toISOString(), resume: null } satisfies InstantlyCursor) };
}

/**
 * Source options: `include`, `exclude` (words of a campaign's name), `maxPages` (pages of 100 leads a pass), `lists` (true:
 * every campaign of ours is a list with its steps, and every lead a row of it). With
 * `webhook: true` the source is Instantly's push (`instantlyPush`) and no pass reads it: `tokenEnv` is then the
 * secret Instantly sends as the bearer.
 */
export const instantly = (s: SourceConfig): Connector => {
  const name = s.name ?? "instantly";
  return {
    name,
    pull: ({ cursor, now, env }) =>
      pullInstantly({
        apiKey: tokenOf(env, s.tokenEnv, name),
        cursor: cursor ? (JSON.parse(cursor) as InstantlyCursor) : null,
        now,
        filter: filterOf(s),
        source: name,
        lists: s.lists === true,
        maxPages: typeof s.maxPages === "number" && s.maxPages > 0 ? s.maxPages : MAX_PAGES,
      }),
  };
};

/**
 * Whose a campaign mailbox is, by a source's `ownerByMailbox` (member key → a pattern of his mailboxes' addresses, any
 * case: `{ "ben": "^ben" }`): a reply to a mail a member's mailbox sent is a line of his. None: undefined.
 */
export function ownerOfMailbox(s: SourceConfig, mailbox: string | undefined): string | undefined {
  const by = s.ownerByMailbox;
  if (!mailbox || typeof by !== "object" || by === null) return undefined;
  return Object.entries(by as Record<string, unknown>).find(([, pattern]) => typeof pattern === "string" && new RegExp(pattern, "i").test(mailbox))?.[0];
}

/** The campaign filter of a source's options. */
export const filterOf = (s: SourceConfig): CampaignFilter => ({ include: wordsOf(s.include), exclude: wordsOf(s.exclude) });

/**
 * Pure: one event of Instantly's webhook (https://developer.instantly.ai/guides/webhook-events) as what the book
 * keeps, for a campaign of ours (`campaignIs`; any other is dropped unread). `reply_received`: `email replied`,
 * "Subject "<subject>": "<their first 12 words>"; mailbox <ours>", `instantly:<email id>`: the Unibox email's id, the
 * line the founder's kit writes when it reads the Unibox. `lead_interested`: the signal `cold_interested`. Else null.
 */
export function instantlyPush(body: unknown, filter: CampaignFilter): Push | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => textOf(v)?.replace(/\s+/g, " ") ?? null;
  const email = str(b.lead_email)?.toLowerCase();
  const when = momentOf(b.timestamp);
  if (!email || !when || campaignIs(str(b.campaign_name), filter) !== "ours") return null;
  const name = [str(b.firstName), str(b.lastName)].filter(Boolean).join(" ") || null;
  if (b.event_type === "reply_received") {
    const id = str(b.email_id);
    if (!id) return null;
    const subject = str(b.reply_subject);
    const mailbox = str(b.email_account);
    const note = [[subject && `Subject "${subject.slice(0, 90)}"`, gistOf(str(b.reply_text_snippet))].filter(Boolean).join(": "), mailbox && `mailbox ${mailbox}`].filter(Boolean).join("; ");
    return { id, refs: [email], name, ...(mailbox ? { mailbox } : {}), done: [{ channel: "email", outcome: "replied", ...(note ? { note } : {}), at: when, externalId: `instantly:${id}` }] };
  }
  if (b.event_type === "lead_interested") {
    return { id: `${email}:${when}`, refs: [email], name, signal: { kind: "cold_interested", at: when, detail: `${str(b.campaign_name)}: marked "Interested" in Instantly`, externalId: `instantly:interested:${email}:${when}` } };
  }
  return null;
}
