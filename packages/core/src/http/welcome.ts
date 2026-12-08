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
import { ctxOf } from "./app.ts";
import { loginAt, WELCOME } from "./login.ts";
import { touched } from "./redis.ts";
import { sessionOfCookie } from "./session.ts";

export type WelcomeView = {
  workspace: { name: string; slug: string };
  me: { key: string; name: string; owner: boolean };
  /** When this member's assistant last called the tools; null: not yet. */
  mcpAt: string | null;
  /** People in the book. */
  people: number;
  members: number;
};
/** Rows one paste may hold. */
export const IMPORT_MAX = 1000;
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const LINKEDIN = /^https:\/\/([a-z]+\.)?linkedin\.com\/in\/[^\s/?#]+/i;

export async function welcomeScreen(cookie: string | null, d: Db = db()): Promise<{ redirect: string } | { welcome: WelcomeView }> {
  const who = sessionOfCookie(cookie);
  const c = who ? await ctxOf(d, who) : null;
  if (!c) return { redirect: loginAt(WELCOME) };
  const me = c.w.members.find((m) => m.key === c.who.member);
  // A read key's session has nothing to set up.
  if (!me) return { redirect: "/pipeline" };
  const [seen, people] = await Promise.all([mcpSeen(d, c.w.id), c.store.peopleCount()]);
  return { welcome: { workspace: { name: c.w.name, slug: c.w.slug }, me: { key: me.key, name: me.name, owner: me.role === "owner" }, mcpAt: seen[me.key] ?? null, people, members: c.w.members.length } };
}

type Row = { name?: string; email?: string; company?: string; role?: string; linkedinUrl?: string; phone?: string };
export type WelcomeAction = { do: "person"; name: string; email: string; company: string; linkedin: string; next: string } | { do: "import"; csv: string };
export type WelcomeResult = { ok: true; added: number; known: number; skipped: number; from?: string } | { ok: false; message: string };

/** One line of CSV: commas, or semicolons or tabs when the line has no comma; a quoted cell may hold the separator. */
function cells(line: string, sep: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) { out.push(cell.trim()); cell = ""; } else cell += ch;
  }
  out.push(cell.trim());
  return out;
}

/**
 * A column's name, as this page or a CRM's export writes it, to what it holds. HubSpot, Attio and Apollo write
 * labels ("Job Title", "Email addresses", "Person Linkedin Url"), Salesforce its field names ("MobilePhone"),
 * Pipedrive prefixes the item ("Person - Email - Work"): `headOf` brings them all to these words.
 */
const COLUMNS: Record<string, keyof Row | "first" | "last"> = {
  name: "name", "full name": "name", fullname: "name", person: "name", record: "name",
  "first name": "first", firstname: "first", "last name": "last", lastname: "last",
  email: "email", "e mail": "email", "email address": "email", "email addresses": "email", "contact email": "email", "work email": "email",
  company: "company", organization: "company", organisation: "company", "company name": "company", "account name": "company", "account.name": "company", "company / account": "company", "organization name": "company", "associated company": "company",
  role: "role", title: "role", "job title": "role", jobtitle: "role", position: "role",
  linkedin: "linkedinUrl", "linkedin url": "linkedinUrl", linkedinurl: "linkedinUrl", "linkedin profile": "linkedinUrl", "person linkedin url": "linkedinUrl", "contact linkedin url": "linkedinUrl", "hs linkedin url": "linkedinUrl", "linkedin  c": "linkedinUrl",
  phone: "phone", mobile: "phone", "phone number": "phone", "phone numbers": "phone", "mobile phone": "phone", "mobile phone number": "phone", mobilephone: "phone", "work direct phone": "phone",
};

/** A header cell in the words `COLUMNS` knows: lower case, Pipedrive's `Person - ` and ` - Work` taken off. */
const headOf = (h: string): string => h.toLowerCase().replace(/^person - /, "").replace(/ - (work|home|mobile|other)$/, "").replace(/[_-]+/g, " ").trim();

/** Whose export a header line is, when it says so. */
function exportOf(raw: string[]): string | undefined {
  const head = raw.map((h) => h.toLowerCase().trim());
  const has = (...names: string[]) => names.some((n) => head.includes(n));
  if (head.some((h) => h.startsWith("person - "))) return "Pipedrive";
  if (has("person linkedin url", "apollo contact id", "company name for emails")) return "Apollo";
  if (has("email addresses", "phone numbers")) return "Attio";
  if (has("firstname") && has("lastname") && has("id", "accountid", "mobilephone", "mailingcity")) return "Salesforce";
  if (has("lead id", "contact id", "company / account")) return "Salesforce";
  if (has("record id", "lifecycle stage", "contact owner", "create date")) return "HubSpot";
  return undefined;
}

/**
 * A pasted list or a CRM's export file as rows: the first line names the columns (`name`, `email`, `company`,
 * `role`, `linkedin`, `phone`; `first name` and `last name` make a name). Of several columns that hold the same
 * thing (Pipedrive's work and home emails) the first filled one is kept; of several values in a cell, the first.
 */
export function sheetOf(csv: string): { rows: Row[]; from?: string } | string {
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return "Paste the header line and at least one row.";
  const sep = lines[0]!.includes(",") ? "," : lines[0]!.includes(";") ? ";" : "\t";
  const raw = cells(lines[0]!, sep);
  const head = raw.map(headOf);
  if (!head.some((h) => COLUMNS[h] === "email" || COLUMNS[h] === "linkedinUrl")) return "The first line must name the columns, with at least email or linkedin (and name, company, role, phone when you have them).";
  if (lines.length - 1 > IMPORT_MAX) return `One file holds up to ${IMPORT_MAX} rows, and this one has ${lines.length - 1}. Split it and import each part.`;
  const from = exportOf(raw);
  const rows = lines.slice(1).map((line) => {
    const v = cells(line, sep);
    const row: Row = {};
    let [first, last] = ["", ""];
    head.forEach((h, i) => {
      const to = COLUMNS[h];
      let value = v[i]?.slice(0, 300);
      if (!value || !to) return;
      if (to === "first") first ||= value;
      else if (to === "last") last ||= value;
      else {
        if (to === "email" || to === "phone" || to === "linkedinUrl") value = value.split(/[,;\n]/)[0]!.trim();
        row[to] ??= value;
      }
    });
    if (!row.name && (first || last)) row.name = `${first} ${last}`.trim();
    return row;
  });
  return { rows, ...(from ? { from } : {}) };
}

/** A row as the book takes it, or null when it names nobody one could find again (no email, no LinkedIn profile). */
function leadOf(r: Row): (Row & { id: string }) | null {
  const email = r.email && EMAIL.test(r.email) ? r.email.toLowerCase() : undefined;
  const linkedinUrl = r.linkedinUrl && LINKEDIN.test(r.linkedinUrl) ? r.linkedinUrl : undefined;
  if (!email && !linkedinUrl) return null;
  const phone = r.phone && /^\+[\d .()-]{8,22}$/.test(r.phone) ? `+${r.phone.replace(/\D/g, "")}` : undefined;
  return { id: email ?? linkedinUrl!.toLowerCase(), ...(r.name ? { name: r.name } : {}), ...(email ? { email } : {}), ...(linkedinUrl ? { linkedinUrl } : {}), ...(r.company ? { company: r.company } : {}), ...(r.role ? { role: r.role } : {}), ...(phone && /^\+\d{8,15}$/.test(phone) ? { phone } : {}) };
}

/** A first person typed by hand (with their next action, so they stand on the to-do), or a pasted list (cold leads, no next action yet). */
export async function welcomeAct(cookie: string | null, a: WelcomeAction, d: Db = db(), now = new Date()): Promise<WelcomeResult> {
  const who = sessionOfCookie(cookie);
  const c = who ? await ctxOf(d, who) : null;
  const me = c?.who.member;
  if (!c || !me) return { ok: false, message: "Your session ended. Sign in again." };
  if (a.do === "person") {
    const lead = leadOf({ name: a.name.trim(), email: a.email.trim(), company: a.company.trim(), linkedinUrl: a.linkedin.trim() });
    if (!a.name.trim()) return { ok: false, message: "Who is it? Add their name." };
    if (!lead) return { ok: false, message: "Add their email or their LinkedIn profile (https://www.linkedin.com/in/…). That is how they are recognised next time." };
    const { id: _id, ...whoTheyAre } = lead;
    const what = a.next.trim().slice(0, 300) || "Write them a first message.";
    const res = (await log(c.store, c.cfg, { lead: whoTheyAre, next: { channel: lead.email ? "email" : "linkedin", due: now.toLocaleDateString("en-CA", { timeZone: c.cfg.timezone }), what } } as LogArgs, me, now)) as { ok: boolean; message?: string; alreadyInBook?: string };
    if (!res.ok) return { ok: false, message: res.message ?? "That didn\u2019t save. Try again." };
    await touched(c.w.id);
    return { ok: true, added: res.alreadyInBook ? 0 : 1, known: res.alreadyInBook ? 1 : 0, skipped: 0 };
  }
  const sheet = sheetOf(a.csv.slice(0, 2_000_000));
  if (typeof sheet === "string") return { ok: false, message: sheet };
  const rows = sheet.rows;
  const count = { added: 0, known: 0, skipped: 0 };
  const nowIso = now.toISOString();
  await c.store.tx(async () => {
    for (const r of rows) {
      const lead = leadOf(r);
      if (!lead) { count.skipped++; continue; }
      // One person, one row: somebody the book already holds by this email or profile is left as they are.
      if ((lead.email && (await c.store.findPerson(lead.email))) || (lead.linkedinUrl && (await c.store.findPerson(lead.linkedinUrl)))) { count.known++; continue; }
      const { id, ...given } = lead;
      await c.store.saveLead({ source: BY_HAND, sourceId: id, ...given }, nowIso);
      count.added++;
    }
  });
  if (count.added) await touched(c.w.id);
  return { ok: true, ...count, ...(sheet.from ? { from: sheet.from } : {}) };
}
