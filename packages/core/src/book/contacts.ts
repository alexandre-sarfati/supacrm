/**
 * THE WAYS TO REACH ONE PERSON, each with where it was seen. Every source gives the points it saw: the product's
 * account (its email, LinkedIn profile, phone, company site; the billing system's email and phone through the feed),
 * a campaign's lead, a call (the number), the founder's mailbox and WhatsApp (the kit's importer and sweep, through
 * `log` `contact`), a founder's own word (`facts`, or a verdict on a point). This module reads them all as one list
 * and picks the best phone, email, LinkedIn profile and site, saying where each came from.
 *
 *   sure        the source holds it under this person's own identity (their account, a mail from their address,
 *               their WhatsApp chat whose number the book already held, a call to that number, the founder's word)
 *   likely      read from strong context (a signature in their own mail, the chat their logged conversation was in)
 *   suggested   a match nobody may act on before the founder says yes (a name alike, one member of a group)
 *   wrong       the founder's no: the point is never shown as theirs again
 *
 * A point never merges two people: one held by somebody else is said (`heldBy`), and the founder decides. No paid
 * lookup feeds this.
 */
import { linkedinSlug, phoneOf } from "@gtmsync/db";
import type { ContactRow, FactRow, RecordRow, Store } from "@gtmsync/db";
import { isEmail } from "@gtmsync/rules";
import type { FeedPerson } from "@gtmsync/rules/feed";

/** `whatsapp`: WhatsApp's internal id of their account (a LID, digits), under which their messages may come instead of their number. */
export const CONTACT_KINDS = ["phone", "email", "linkedin", "site", "whatsapp"] as const;
export const CONFIDENCES = ["sure", "likely", "suggested", "wrong"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];
type Confidence = (typeof CONFIDENCES)[number];

/** A point as the book keeps it, or null when `raw` is not one of `kind`. A national phone number needs the person's `country`. */
export function contactValue(kind: ContactKind, raw: unknown, country?: string | null): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  switch (kind) {
    case "phone":
      return phoneOf(s, country);
    case "email":
      return isEmail(s) ? s.toLowerCase() : null;
    case "linkedin":
      return linkedinSlug(s);
    case "whatsapp":
      return /^\d{6,20}(@lid)?$/.test(s) ? s.replace("@lid", "") : null;
    case "site": {
      const host = /^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#:]|$)/i.exec(s)?.[1]?.toLowerCase();
      return host && !/(^|\.)linkedin\.com$/.test(host) ? host : null;
    }
  }
}

/** Where a point leads: a number to call, an address to write to, a page. */
function contactHref(kind: ContactKind, value: string): string {
  // A WhatsApp internal id opens nothing: it only says whose messages come under it.
  return kind === "whatsapp" ? "" : kind === "phone" ? `tel:${value}` : kind === "email" ? `mailto:${value}` : kind === "linkedin" ? `https://www.linkedin.com/in/${encodeURIComponent(value)}` : `https://${value}`;
}

/** One time a source saw a point. */
export type Seen = { kind: ContactKind; value: string; source: string; at: string; confidence: Confidence; externalId: string | null; detail: string | null; founder: boolean; account: boolean };

export type ContactPoint = {
  kind: ContactKind;
  value: string;
  href: string;
  /** The strongest of its sightings, the founder's word first. */
  confidence: Exclude<Confidence, "wrong">;
  /** Each source that saw it, the newest first. */
  seen: { source: string; at: string; confidence: Exclude<Confidence, "wrong">; detail: string | null }[];
  /** A phone seen in WhatsApp: they can be written there. */
  whatsapp: boolean;
  /** The other people the book holds under this point (a record, or a sure or likely point): one human or two, the founder says. */
  heldBy: string[];
};

/** `best` per kind (sure or likely only); `points`: every point that is theirs; `suggestions`: what waits for the founder's yes or no; `refused`: the points said not theirs (`kind\nvalue`). */
type Contacts = { best: Record<ContactKind, ContactPoint | null>; points: ContactPoint[]; suggestions: ContactPoint[]; refused: Set<string> };

const RANK: Record<Confidence, number> = { sure: 3, likely: 2, suggested: 1, wrong: 0 };

/** Every sighting the book holds of one person: their records, the facts a founder or an assistant wrote, the points sources logged. */
function sightingsOf(records: RecordRow[], facts: FactRow[], contacts: ContactRow[]): Seen[] {
  const out: Seen[] = [];
  const add = (kind: ContactKind, raw: unknown, s: Omit<Seen, "kind" | "value">, country?: string | null) => {
    const value = contactValue(kind, raw, country);
    if (value) out.push({ kind, value, ...s });
  };
  for (const r of records) {
    const base = { source: r.source, at: r.first_seen_at, externalId: null, detail: null, founder: false, account: r.kind === "account" };
    if (r.kind === "account") {
      const p = JSON.parse(r.data) as FeedPerson;
      const id = p.identity;
      add("email", id.email, { ...base, confidence: "sure" });
      add("linkedin", id.linkedinUrl, { ...base, confidence: "sure" });
      add("phone", p.extra?.phone, { ...base, confidence: "sure" }, id.country);
      add("site", id.companySite, { ...base, confidence: "likely" });
      // What the billing system holds for whoever pays: its own email and phone (`extra.billing`, the feed's).
      const billing = (p.extra?.billing ?? null) as { email?: unknown; phone?: unknown; country?: unknown } | null;
      if (billing) {
        const bill = { ...base, source: "billing", account: false };
        add("email", billing.email, { ...bill, confidence: "sure" });
        add("phone", billing.phone, { ...bill, confidence: "sure" }, typeof billing.country === "string" ? billing.country : id.country);
      }
    } else {
      const d = JSON.parse(r.data) as Record<string, unknown>;
      const country = typeof d.country === "string" ? d.country : null;
      add("email", d.email, { ...base, confidence: "sure" });
      add("linkedin", d.linkedinUrl, { ...base, confidence: "sure" });
      add("phone", d.phone, { ...base, confidence: "sure" }, country);
      add("site", d.companySite, { ...base, confidence: "likely" });
    }
  }
  const country = facts.find((f) => f.field === "country")?.value ?? null;
  const FIELDS: Record<string, ContactKind> = { email: "email", linkedinUrl: "linkedin", phone: "phone", companySite: "site" };
  for (const f of facts) {
    const kind = FIELDS[f.field];
    // A founder's word is sure; what an assistant read on a page is likely.
    if (kind) add(kind, f.value, { source: f.by === "human" ? "founder" : (f.source ?? "assistant"), at: f.at, confidence: f.by === "human" ? "sure" : "likely", externalId: null, detail: null, founder: f.by === "human", account: false }, country);
  }
  for (const c of contacts) {
    if (!(CONTACT_KINDS as readonly string[]).includes(c.kind) || !(CONFIDENCES as readonly string[]).includes(c.confidence)) continue;
    out.push({ kind: c.kind as ContactKind, value: c.value, source: c.source, at: c.seen_at, confidence: c.confidence as Confidence, externalId: c.external_id, detail: c.detail, founder: c.by === "human", account: false });
  }
  return out;
}

/**
 * The points as one list, the best of each kind and the suggestions. A founder's `wrong` takes a point out unless he
 * said yes to it after; his yes makes it sure. Best: the strongest, then his word, then the product account's, then
 * the most sources, then the most recently seen.
 */
export function contactsOf(seen: Seen[], heldBy: Map<string, string[]> = new Map()): Contacts {
  const groups = new Map<string, Seen[]>();
  for (const s of seen) groups.get(`${s.kind}\n${s.value}`)?.push(s) ?? groups.set(`${s.kind}\n${s.value}`, [s]);
  const points: (ContactPoint & { founder: boolean; account: boolean; newest: string })[] = [];
  const refused = new Set<string>();
  for (const [k, all] of groups) {
    const no = all.filter((s) => s.confidence === "wrong").map((s) => s.at).sort().pop();
    const yes = all.filter((s) => s.founder && s.confidence !== "wrong").map((s) => s.at).sort().pop();
    if (no && !(yes && yes > no)) {
      refused.add(k);
      continue;
    }
    const kept = all.filter((s) => s.confidence !== "wrong").sort((a, b) => b.at.localeCompare(a.at));
    if (!kept.length) continue;
    const top = kept.reduce((a, b) => (RANK[b.confidence] > RANK[a.confidence] ? b : a));
    const { kind, value } = kept[0]!;
    points.push({
      kind,
      value,
      href: contactHref(kind, value),
      confidence: yes ? "sure" : (top.confidence as ContactPoint["confidence"]),
      seen: kept.map((s) => ({ source: s.source, at: s.at, confidence: s.confidence as ContactPoint["confidence"], detail: s.detail })),
      whatsapp: kind === "phone" && kept.some((s) => s.source === "whatsapp" && s.confidence !== "suggested"),
      heldBy: heldBy.get(k) ?? [],
      founder: Boolean(yes),
      account: kept.some((s) => s.account),
      newest: kept[0]!.at,
    });
  }
  points.sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || Number(b.founder) - Number(a.founder) || Number(b.account) - Number(a.account) || b.seen.length - a.seen.length || b.newest.localeCompare(a.newest));
  const plain = points.map(({ founder: _f, account: _a, newest: _n, ...p }) => p);
  const theirs = plain.filter((p) => p.confidence !== "suggested");
  const best = Object.fromEntries(CONTACT_KINDS.map((k) => [k, theirs.find((p) => p.kind === k) ?? null])) as Contacts["best"];
  return { best, points: theirs, suggestions: plain.filter((p) => p.confidence === "suggested"), refused };
}

/** One person's points, read from the book, with who else holds the ones that know a person. */
export async function readContacts(store: Store, key: string, records?: RecordRow[]): Promise<Contacts> {
  const [mine, facts, points] = await store.together(() => (records ? Promise.resolve(records) : store.records(key)), () => store.facts(key), () => store.contacts(key));
  const seen = sightingsOf(mine, facts, points);
  const keyed = [...new Map(seen.filter((s) => s.kind !== "site" && s.confidence !== "wrong").map((s) => [`${s.kind}\n${s.value}`, { kind: s.kind, value: s.value }])).values()];
  return contactsOf(seen, await store.holders(keyed, key));
}
