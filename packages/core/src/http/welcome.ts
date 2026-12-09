/**
 * WELCOME, the first page of a new workspace or a new member (the Next page `/welcome` draws `welcomeScreen`; its
 * server actions call `welcomeAct`): three steps, each said done from what the book holds. Connect your assistant (its
 * first call to `/mcp`), install the kit for the channels that live on your machine, add a first person or a list.
 * Through the same door as every other request (`ctxOf`): the session names a member of one workspace, and what is
 * added is added to that workspace's book, signed with that member's name.
 */
import { db, mcpSeen } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { BY_HAND, log } from "../book/log.ts";
import type { LogArgs } from "../book/log.ts";
import { ctxOfCookie } from "./app.ts";
import { loginAt, WELCOME } from "./login.ts";
import { touched } from "./redis.ts";
import { IMPORT_MAX, leadOf, peopleOf, sheetOf } from "./sheet.ts";
import type { ImportCount } from "./sheet.ts";

export type WelcomeView = {
  workspace: { name: string; slug: string };
  me: { key: string; name: string; owner: boolean };
  /** When this member's assistant last called the tools; null: not yet. */
  mcpAt: string | null;
  /** People in the book. */
  people: number;
  members: number;
};

export async function welcomeScreen(cookie: string | null, d: Db = db()): Promise<{ redirect: string } | { welcome: WelcomeView }> {
  const c = await ctxOfCookie(d, cookie);
  if (!c) return { redirect: loginAt(WELCOME) };
  const me = c.w.members.find((m) => m.key === c.who.member);
  // A read key's session has nothing to set up.
  if (!me) return { redirect: "/pipeline" };
  const [seen, people] = await Promise.all([mcpSeen(d, c.w.id), c.store.peopleCount()]);
  return { welcome: { workspace: { name: c.w.name, slug: c.w.slug }, me: { key: me.key, name: me.name, owner: me.role === "owner" }, mcpAt: seen[me.key] ?? null, people, members: c.w.members.length } };
}

export type WelcomeAction = { do: "person"; name: string; email: string; company: string; linkedin: string; next: string } | { do: "import"; csv: string };
/** `added`, `known`: people. An import says the rest too (`ImportCount`): rows repeated or left out and why, people who wait. `skipped`: the rows left out. */
export type WelcomeResult = ({ ok: true; added: number; known: number; skipped: number; from?: string; /** The person added (or found) by hand. */ person?: string } & Partial<ImportCount>) | { ok: false; message: string };

/** A first person typed by hand (with their next action, so they stand on the to-do), or a pasted list (cold leads, no next action yet). */
export async function welcomeAct(cookie: string | null, a: WelcomeAction, d: Db = db(), now = new Date()): Promise<WelcomeResult> {
  const c = await ctxOfCookie(d, cookie);
  const me = c?.who.member;
  if (!c || !me) return { ok: false, message: "Your session ended. Sign in again." };
  if (a.do === "person") {
    const lead = leadOf({ name: a.name.trim(), email: a.email.trim(), company: a.company.trim(), linkedinUrl: a.linkedin.trim() });
    if (!a.name.trim()) return { ok: false, message: "Who is it? Add their name." };
    if (!lead) return { ok: false, message: "Add their email or their LinkedIn profile (https://www.linkedin.com/in/…). That is how they are recognised next time." };
    const { id: _id, ...whoTheyAre } = lead;
    const what = a.next.trim().slice(0, 300) || "Write them a first message.";
    const res = (await log(c.store, c.cfg, { lead: whoTheyAre, next: { channel: lead.email ? "email" : "linkedin", due: now.toLocaleDateString("en-CA", { timeZone: c.cfg.timezone }), what } } as LogArgs, me, now)) as { ok: boolean; message?: string; person?: string; alreadyInBook?: string };
    if (!res.ok) return { ok: false, message: res.message ?? "That didn\u2019t save. Try again." };
    await touched(c.w.id);
    return { ok: true, added: res.alreadyInBook ? 0 : 1, known: res.alreadyInBook ? 1 : 0, skipped: 0, ...(res.person ? { person: res.person } : {}) };
  }
  const sheet = sheetOf(a.csv);
  if (typeof sheet === "string") return { ok: false, message: sheet };
  const { people, ...left } = peopleOf(sheet.rows, sheet.unreadable);
  const nowIso = now.toISOString();
  const count = await c.store.tx(async () => {
    // One person, one row: somebody the book already holds by this email or profile is left as they are.
    const held = await c.store.heldAddresses(people.flatMap((p) => p.email ?? []), people.flatMap((p) => p.linkedinUrl ?? []));
    const before = await c.store.peopleCount();
    let [saved, waiting] = [0, 0];
    for (const lead of people) {
      if ((lead.email && held.has(lead.email)) || (lead.linkedinUrl && held.has(lead.linkedinUrl))) continue;
      if ((lead.email && (await c.store.findPerson(lead.email))) || (lead.linkedinUrl && (await c.store.findPerson(lead.linkedinUrl)))) continue;
      if (saved >= IMPORT_MAX) { waiting++; continue; }
      const { id, ...given } = lead;
      await c.store.saveLead({ source: BY_HAND, sourceId: id, ...given }, nowIso);
      saved++;
    }
    // Counted in people, not in rows saved: a row may be somebody the book knows another way (same name, same company).
    const added = (await c.store.peopleCount()) - before;
    return { added, known: people.length - waiting - added, waiting };
  });
  if (count.added) await touched(c.w.id);
  return { ok: true, ...count, ...left, skipped: left.noAddress + left.badAddress, ...(sheet.from ? { from: sheet.from } : {}) };
}
