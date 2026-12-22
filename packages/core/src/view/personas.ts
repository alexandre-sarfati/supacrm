/**
 * THE PERSONAS (`/people/personas`): every card side by side with what came of its people, and every persona a list row
 * names without one. One card open also shows who of it is still to write to and what its people care about.
 */
import type { Store } from "@gtmsync/db";
import { personaWords } from "../book/persona.ts";
import type { PersonaData } from "../book/persona.ts";
import { LIST_SHOWN, member } from "./lists.ts";
import type { ListMember, Option } from "./lists.ts";
import { most, themesOf } from "./list-report.ts";

export const PERSONA_READY = 10;
const THEMES = 8;
const APART = 2;
/** Points under which a share is the same as everybody's. */
const APART_FROM = 3;
const SAID_YES = /^said yes\b/i;
const PAID = /\bpaid at least once$/i;
const percent = (n: number, of: number) => (of ? (100 * n) / of : 0);

/** The share over every kind, as a claim's source says it: "all kinds: 7%" or "all kinds: 79 of 10,398". */
function allKinds(source: string | undefined): number | null {
  const said = /all kinds:\s*([\d.,]+)\s*(?:(%)|of\s+([\d,]+))/i.exec(source ?? "");
  if (!said) return null;
  const n = Number(said[1]!.replaceAll(",", ""));
  return said[2] ? n : percent(n, Number(said[3]!.replaceAll(",", "")));
}

function compared(data: PersonaData, written: number, interested: number): Pick<PersonaCard, "yes" | "paid" | "apart"> {
  const said = data.proof?.find((p) => SAID_YES.test(p.claim));
  const paid = data.proof?.find((p) => PAID.test(p.claim));
  const apart = (data.proof ?? []).flatMap((p) => {
    const all = SAID_YES.test(p.claim) || !p.of ? null : allKinds(p.source);
    if (all === null) return [];
    const share = percent(p.n, p.of);
    // "Of those we read, are hiring now" is said "Are hiring now".
    const claim = p.claim.replace(/^of those [^,]*,\s*/i, "").replace(/^./, (c) => c.toUpperCase());
    return Math.abs(share - all) < APART_FROM ? [] : [{ claim, share, all }];
  });
  return { yes: said ? { n: said.n, of: said.of } : written ? { n: interested, of: written } : null, paid: paid ? { n: paid.n, of: paid.of } : null, apart: apart.sort((a, b) => Math.abs(b.share - b.all) - Math.abs(a.share - a.all)).slice(0, APART) };
}

export type PersonaCard = {
  id: string;
  name: string;
  data: PersonaData;
  /** Null when rows name it and no card was written. */
  updated: { at: string; by: string } | null;
  total: number;
  ready: number;
  /** Ready with a verified email. */
  verified: number;
  written: number;
  interested: number;
  /** Who said yes, out of how many asked: the card's proof claim "Said yes …", else the interested among those written to. */
  yes: { n: number; of: number } | null;
  /** Accounts of this kind that ever paid, out of how many: the card's proof claim "… paid at least once". */
  paid: { n: number; of: number } | null;
  /** What sets this kind apart: the card's claims furthest from all kinds. */
  apart: { claim: string; share: number; all: number }[];
  lists: { id: string; name: string; total: number; ready: number }[];
};
export type PersonasView = {
  timezone: string;
  asked: string | null;
  cards: PersonaCard[];
  /** What "Said yes" and "Paid" count, in the cards' own words with the share over everybody. */
  measured: { label: "Said yes" | "Paid"; claim: string; source: string | null }[];
  open: (PersonaCard & { next: { list: string; member: ListMember }[]; themes: Option[]; /** How many of its people have themes. */ themed: number }) | null;
};

export async function personasView(store: Store, id: string | null, timezone: string): Promise<PersonasView> {
  const [held, counts, lists, ready, themed] = await Promise.all([store.personas(), store.personaCounts(), store.lists(), id ? store.personaReady(id, PERSONA_READY) : [], id ? store.personaThemes(id) : []]);
  const names = new Map(lists.map((l) => [l.id, l.name]));
  const blank = { total: 0, ready: 0, verified: 0, written: 0, interested: 0, yes: null, paid: null, apart: [], lists: [] as PersonaCard["lists"] };
  const cards = new Map<string, PersonaCard>(held.map((c) => [c.id, { id: c.id, name: c.name, data: JSON.parse(c.data) as PersonaData, updated: { at: c.updated_at, by: c.updated_by }, ...blank, lists: [] }]));
  for (const c of counts) {
    const card = cards.get(c.persona) ?? cards.set(c.persona, { id: c.persona, name: personaWords(c.persona), data: {}, updated: null, ...blank, lists: [] }).get(c.persona)!;
    let list = card.lists.find((l) => l.id === c.list);
    if (!list) card.lists.push((list = { id: c.list, name: names.get(c.list) ?? c.list, total: 0, ready: 0 }));
    list.total += c.n;
    card.total += c.n;
    if (c.state === "ready") {
      list.ready += c.n;
      card.ready += c.n;
      card.verified += c.verified;
    }
    if ((LIST_SHOWN.emailed as readonly string[]).includes(c.state)) card.written += c.n;
    if (c.state === "interested") card.interested += c.n;
  }
  for (const c of cards.values()) Object.assign(c, compared(c.data, c.written, c.interested));
  const sorted = [...cards.values()].sort((a, b) => Number(!a.updated) - Number(!b.updated) || (a.data.order ?? Infinity) - (b.data.order ?? Infinity) || (a.data.priority ?? Infinity) - (b.data.priority ?? Infinity) || b.total - a.total || a.name.localeCompare(b.name));
  for (const c of sorted) c.lists.sort((a, b) => b.total - a.total);
  const measured = ([["Said yes", SAID_YES], ["Paid", PAID]] as const).flatMap(([label, is]) => {
    const proof = sorted.flatMap((c) => c.data.proof ?? []).find((p) => is.test(p.claim));
    return proof ? [{ label, claim: proof.claim, source: proof.source ?? null }] : [];
  });
  const card = id ? cards.get(id) : undefined;
  if (!card) return { timezone, asked: id, cards: sorted, measured, open: null };
  const themes = new Map<string, number>();
  let people = 0;
  for (const r of themed) {
    const own = themesOf(r.themes);
    if (own.size) people += r.n;
    for (const t of own) themes.set(t, (themes.get(t) ?? 0) + r.n);
  }
  return { timezone, asked: id, cards: sorted, measured, open: { ...card, next: ready.map((r) => ({ list: r.list, member: member(r) })), themes: most(themes).slice(0, THEMES), themed: people } };
}
