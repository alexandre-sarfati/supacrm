/**
 * A FILE OF PEOPLE, read as it comes: the export of a CRM (HubSpot, Pipedrive, Salesforce, Attio, Apollo), LinkedIn's
 * `Connections.csv` (its notes stand before the header), Google Contacts' CSV, an address book's vCard (`.vcf`), or
 * anybody's own sheet, whatever it calls its columns and whatever separates them. Nothing is mapped by hand: a
 * column is known by its name (`columnOf`), an address by its shape (`emailIn`, `linkedinIn`). Pure: no I/O.
 */
import { isEmail } from "@gtmsync/rules";

/** A row as the file gives it: what could be read of one person. */
export type Row = { name?: string; email?: string; company?: string; role?: string; linkedinUrl?: string; phone?: string };
/** A person of the file: a row, or several rows that share an email or a LinkedIn address, with what recognises them. */
export type Lead = Row & { id: string };
/** Why rows named nobody: no address at all, or an address that is not one. */
export type LeftOut = { noAddress: number; badAddress: number };
/** What an import did, in numbers. */
export type ImportCount = { added: number; known: number; repeated: number; waiting: number } & LeftOut;

/** New people one import adds; the rest of a longer file waits for the next import of the same file. */
export const IMPORT_MAX = 1000;
/** Rows one file may hold. */
export const FILE_ROWS_MAX = 20_000;

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** The first email address in a cell: `a@x, b@x`, `Jane <a@x>`, `mailto:a@x`, Google's `a@x ::: b@x`. */
export function emailIn(cell: string): string | undefined {
  for (const m of cell.matchAll(/[^\s<>(),;:"']+@[^\s<>(),;:"']+\.[a-z]{2,}/gi)) if (isEmail(m[0])) return m[0].toLowerCase();
  return undefined;
}
/** The first LinkedIn profile in a cell, as one address: https, `www`, no query, no trailing slash. */
export function linkedinIn(cell: string): string | undefined {
  const m = /(?:^|[\s"'<(:/.,;])(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^\s/?#,;"'<>)]+)/i.exec(` ${cell}`);
  return m ? `https://www.linkedin.com/in/${m[1]}` : undefined;
}

type Column = keyof Row | "first" | "last" | "link";
const SALUTATION = /^(mr|mrs|ms|miss|mx|dr|prof|sir|m|mme|mlle|herr|frau|sr|sra)\.?$/i;
const NOT_AN_ADDRESS = /\b(opt|status|type|label|domain|bounced?|valid|verified|confirmed|sent|opened?|clicked?|last|first|date|count|unsubscribed?|owner|sequence|campaign|source|quality|catch|provider)\b/;

/**
 * What a column holds, from its name alone. HubSpot, Attio and Apollo write labels ("Job Title", "Email addresses",
 * "Person Linkedin Url"), Salesforce its field names ("MobilePhone"), Pipedrive prefixes the item ("Person - Email -
 * Work"), Google numbers them ("E-mail 1 - Value"), LinkedIn says "URL" and "Position"; a sheet made by hand says
 * anything, in its own language. A `link` column is a LinkedIn profile only when its value is one.
 */
export function columnOf(header: string): Column | undefined {
  const h = plain(header.toLowerCase())
    .replace(/^(person|contact|lead) - /, "")
    .replace(/ - (work|home|mobile|other|value|primary)$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // A header is a few words: a sentence that mentions an email (the note above LinkedIn's header) names no column.
  if (!h || h.split(" ").length > 5) return undefined;
  if (/^(full ?name|name|display name|contact( name)?|person|record|nom complet|nombre completo)$/.test(h)) return "name";
  if (/^(first ?name|given ?name|forename|prenom|vorname|nombre)$/.test(h)) return "first";
  if (/^(last ?name|family ?name|surname|nom|nom de famille|nachname|apellidos?)$/.test(h)) return "last";
  if (h.includes("linkedin")) return /\b(company|organi[sz]ation|bio|headline|followers|connections)\b/.test(h) ? undefined : "linkedinUrl";
  if (/^(url|profile( url)?|website|web ?site|social profile|site web)$/.test(h)) return "link";
  if (/\b(e ?mail|emails|e mails|courriel|correo)\b|^(mail|adresse mail|email ?address(es)?)$/.test(h)) return NOT_AN_ADDRESS.test(h) ? undefined : "email";
  if (/^((job|organi[sz]ation) ?)?title$|^(role|position|job|function|fonction|poste|intitule( du poste)?|stelle|cargo|puesto)$/.test(h)) return "role";
  if (/^(((current|primary|associated) )?company|organi[sz]ation|account|employer|societe|entreprise|firma|unternehmen|empresa)( name)?$|^company account$|^account name$/.test(h)) return "company";
  if (/\b(phone|phones|mobile|mobilephone|telephone|telefon|telefono|tel|cell|portable)\b/.test(h)) return /\b(type|label|country|code|status|ext|extension)\b/.test(h) ? undefined : "phone";
  return undefined;
}

/** A sheet (or one line of it) as records of cells: a quoted cell may hold the separator, a doubled quote, and run over several lines. Lines with nothing in them are dropped. */
function records(text: string, sep: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let wasQuoted = false;
  const endCell = () => { row.push(wasQuoted ? cell : cell.trim()); cell = ""; wasQuoted = false; };
  const endRow = () => { endCell(); if (row.some((c) => c)) out.push(row.map((c) => c.trim())); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell.trim()) { quoted = true; wasQuoted = true; cell = ""; }
    else if (ch === sep) endCell();
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; endRow(); }
    else cell += ch;
  }
  endRow();
  return out;
}

/** Whose export a header line is, when it says so. */
function exportOf(raw: string[]): string | undefined {
  const head = raw.map((h) => h.toLowerCase().trim());
  const has = (...names: string[]) => names.some((n) => head.includes(n));
  if (head.some((h) => h.startsWith("person - "))) return "Pipedrive";
  if (has("connected on") && has("url", "position")) return "LinkedIn";
  if (head.some((h) => /^e-mail \d+ - (value|type|label)$/.test(h)) || (has("given name") && has("family name"))) return "Google Contacts";
  if (has("person linkedin url", "apollo contact id", "company name for emails")) return "Apollo";
  if (has("email addresses", "phone numbers")) return "Attio";
  if (has("firstname") && has("lastname") && has("id", "accountid", "mobilephone", "mailingcity")) return "Salesforce";
  if (has("lead id", "contact id", "company / account")) return "Salesforce";
  if (has("record id", "record id - contact", "lifecycle stage", "contact owner", "create date")) return "HubSpot";
  return undefined;
}

const SEPARATORS = [",", ";", "\t", "|"];
const NO_ROWS = "Nobody could be read in that. It takes a CSV (the first line names the columns, with an email or a LinkedIn column), a vCard (.vcf), or lines that each hold an email or a LinkedIn profile.";

/** A vCard value as text: its escapes undone, quoted-printable decoded when the line says so. */
function vcardText(value: string, params: string): string {
  let v = value;
  if (/ENCODING=QUOTED-PRINTABLE/i.test(params)) {
    const bytes = v.replace(/=([0-9A-F]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
    v = new TextDecoder().decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
  }
  return v.replace(/\\n/gi, " ").replace(/\\([,;:\\])/g, "$1").trim();
}

/** An address book's cards (vCard 2.1, 3.0 and 4.0, as Apple and Google write them), one row a card. */
function cardsOf(text: string): Row[] {
  const rows: Row[] = [];
  let row: Row | null = null;
  let n = { first: "", last: "" };
  // A long line is folded onto the next, which then starts with a space; a quoted-printable one ends with `=` instead.
  const logical: string[] = [];
  for (const l of text.split(/\r\n|\r|\n/)) {
    const last = logical.at(-1);
    if (last !== undefined && /^[ \t]/.test(l)) logical[logical.length - 1] = last + l.slice(1);
    else if (last !== undefined && last.endsWith("=") && /ENCODING=QUOTED-PRINTABLE/i.test(last)) logical[logical.length - 1] = last.slice(0, -1) + l;
    else logical.push(l);
  }
  for (const line of logical) {
    const at = line.indexOf(":");
    if (at < 0) continue;
    const [key = "", ...rest] = line.slice(0, at).split(";");
    const params = rest.join(";");
    const name = key.replace(/^[^.]+\./, "").toUpperCase();
    const raw = line.slice(at + 1);
    if (name === "BEGIN" && /^vcard$/i.test(raw.trim())) { row = {}; n = { first: "", last: "" }; continue; }
    if (!row) continue;
    if (name === "END") {
      if (!row.name && (n.first || n.last)) row.name = `${n.first} ${n.last}`.trim();
      rows.push(row);
      row = null;
    } else if (name === "FN") row.name ||= vcardText(raw, params).slice(0, 300) || undefined;
    else if (name === "N") { const [last = "", first = ""] = raw.split(/(?<!\\);/).map((p) => vcardText(p, params)); n = { first, last }; }
    else if (name === "EMAIL") { const email = emailIn(vcardText(raw, params)); if (email) row.email ??= email; }
    else if (name === "TEL") { const tel = vcardText(raw, params).replace(/^tel:/i, ""); if (!row.phone || (!row.phone.startsWith("+") && tel.startsWith("+"))) row.phone = tel; }
    else if (name === "ORG") row.company ||= vcardText(raw.split(/(?<!\\);/)[0]!, params).slice(0, 300) || undefined;
    else if (name === "TITLE") row.role ||= vcardText(raw, params).slice(0, 300) || undefined;
    else if (name === "URL" || name === "X-SOCIALPROFILE" || name === "IMPP") { const profile = linkedinIn(vcardText(raw, params)); if (profile) row.linkedinUrl ??= profile; }
  }
  return rows;
}

/** Lines with no header: each is somebody when it holds an email or a LinkedIn profile; the first other cell is their name, the next their company. */
function bareOf(lines: string[]): Row[] {
  return lines.map((line) => {
    const sep = SEPARATORS.find((s) => line.includes(s)) ?? ",";
    const row: Row = {};
    for (const c of records(line, sep)[0] ?? []) {
      const email = emailIn(c);
      const linkedin = linkedinIn(c);
      // "Jane Doe <jane@x>": the words before the address are her name.
      const words = email ? c.replace(/<[^>]*>/, "").trim() : c;
      if (email) row.email ??= email;
      if (linkedin) row.linkedinUrl ??= linkedin;
      if ((email && words.includes("@")) || linkedin || !words || /^[+\d][\d .()-]{6,}$/.test(words)) continue;
      if (!row.name) row.name = words.slice(0, 300);
      else row.company ??= words.slice(0, 300);
    }
    return row;
  });
}

/**
 * A file or a paste as rows. A sheet's header is the early line that names the most columns, an email or a LinkedIn
 * one among them (what stands before it, LinkedIn's notes or Excel's `sep=`, is skipped), cut by the separator that reads the
 * most columns. Of several columns that hold the same thing (Pipedrive's work and home emails) the first filled one is
 * kept; of several values in a cell, the first. `unreadable` counts the rows whose address cells held no address.
 */
export function sheetOf(file: string): { rows: Row[]; unreadable: Set<Row>; from?: string } | string {
  const text = file.replace(/^\uFEFF/, "").replace(/\u0000/g, "");
  const unreadable = new Set<Row>();
  if (/^\s*BEGIN:VCARD/im.test(text)) {
    const rows = cardsOf(text);
    if (!rows.length) return NO_ROWS;
    if (rows.length > FILE_ROWS_MAX) return tooLong(rows.length);
    return { rows, unreadable, from: "vCard" };
  }
  const lines = text.split(/\r\n|\r|\n/);
  let header: { at: number; sep: string; head: (Column | undefined)[]; raw: string[]; known: number } | undefined;
  for (let at = 0, seen = 0; at < lines.length && seen < 20; at++) {
    if (!lines[at]!.trim()) continue;
    seen++;
    for (const sep of SEPARATORS) {
      const raw = records(lines[at]!, sep)[0] ?? [];
      const head = raw.map(columnOf);
      const known = head.filter(Boolean).length;
      // A header names columns: a line whose cells are themselves addresses is somebody, not a header.
      if (head.some((c) => c === "email" || c === "linkedinUrl" || c === "link") && !raw.some((c) => emailIn(c) || linkedinIn(c)) && known > (header?.known ?? 0)) header = { at, sep, head, raw, known };
    }
  }
  if (!header) {
    const rows = bareOf(lines.filter((l) => l.trim())).filter((r) => r.email || r.linkedinUrl);
    if (!rows.length) return NO_ROWS;
    if (rows.length > FILE_ROWS_MAX) return tooLong(rows.length);
    return { rows, unreadable };
  }
  const { head, sep } = header;
  const body = records(lines.slice(header.at + 1).join("\n"), sep);
  if (!body.length) return "That file names its columns and holds nobody under them.";
  if (body.length > FILE_ROWS_MAX) return tooLong(body.length);
  const from = exportOf(header.raw);
  const rows = body.map((v) => {
    const row: Row = {};
    let [first, last, tried] = ["", "", false];
    head.forEach((to, i) => {
      const value = v[i]?.slice(0, 300);
      if (!value || !to) return;
      if (to === "first") first ||= value;
      else if (to === "last") last ||= value;
      else if (to === "email") { tried = true; const email = emailIn(value); if (email) row.email ??= email; }
      else if (to === "linkedinUrl" || to === "link") { tried ||= to === "linkedinUrl"; const profile = linkedinIn(value); if (profile) row.linkedinUrl ??= profile; }
      else if (to === "phone") row.phone ??= value.split(/[,;\n]|:::/)[0]!.trim();
      else if (to === "role") { if (!SALUTATION.test(value)) row.role ??= value; }
      else row[to] ??= value;
    });
    if (!row.name && (first || last)) row.name = `${first} ${last}`.trim();
    if (tried && !row.email && !row.linkedinUrl) unreadable.add(row);
    return row;
  });
  return { rows, unreadable, ...(from ? { from } : {}) };
}

const tooLong = (n: number) => `One file holds up to ${FILE_ROWS_MAX.toLocaleString("en-US")} people, and this one has ${n.toLocaleString("en-US")}. Split it in two and import each part.`;

/** A row as the book takes it, or null when it names nobody one could find again (no email, no LinkedIn profile). */
export function leadOf(r: Row): Lead | null {
  const email = r.email ? emailIn(r.email) : undefined;
  const linkedinUrl = r.linkedinUrl ? linkedinIn(r.linkedinUrl) : undefined;
  if (!email && !linkedinUrl) return null;
  const phone = r.phone && /^(\+|00)[\d .()/-]{8,24}$/.test(r.phone) ? `+${r.phone.replace(/^00/, "").replace(/\D/g, "")}` : undefined;
  return { id: email ?? linkedinUrl!.toLowerCase(), ...(r.name ? { name: r.name } : {}), ...(email ? { email } : {}), ...(linkedinUrl ? { linkedinUrl } : {}), ...(r.company ? { company: r.company } : {}), ...(r.role ? { role: r.role } : {}), ...(phone && /^\+\d{8,15}$/.test(phone) ? { phone } : {}) };
}

/**
 * The people of a file: rows that share an email or a LinkedIn address are one person (the first row leads, a later
 * one fills what it left empty), in the file's order. `repeated` counts the rows folded into an earlier one.
 */
export function peopleOf(rows: Row[], unreadable: ReadonlySet<Row> = new Set()): { people: Lead[]; repeated: number } & LeftOut {
  const people: Lead[] = [];
  const by = new Map<string, Lead>();
  const out = { repeated: 0, noAddress: 0, badAddress: 0 };
  for (const r of rows) {
    const lead = leadOf(r);
    if (!lead) { if (unreadable.has(r)) out.badAddress++; else out.noAddress++; continue; }
    const keys = [lead.email, lead.linkedinUrl?.toLowerCase()].filter((k): k is string => Boolean(k));
    const held = keys.map((k) => by.get(k)).find(Boolean);
    if (!held) { people.push(lead); for (const k of keys) by.set(k, lead); continue; }
    out.repeated++;
    const { id: _id, ...given } = lead;
    for (const [k, v] of Object.entries(given) as [keyof Row, string][]) held[k] ??= v;
    // An address this row adds to that person names them too, unless somebody else of the file already holds it.
    for (const k of [held.email, held.linkedinUrl?.toLowerCase()]) if (k && !by.has(k)) by.set(k, held);
  }
  return { people, ...out };
}

const count = (n: number) => n.toLocaleString("en-US");
const people = (n: number) => (n === 1 ? "1 person" : `${count(n)} people`);

/** What an import did, in words: one headline, then a line for each thing that happened to the rest and why. */
export function importSaid(c: ImportCount, from?: string): { title: string; lines: string[] } {
  const lines: string[] = [];
  const are = (n: number) => (n === 1 ? "is" : "are");
  if (c.known) lines.push(`${count(c.known)} ${c.known === 1 ? "was" : "were"} already in your book and ${c.known === 1 ? "stays as they are" : "stay as they are"}.`);
  if (c.repeated) lines.push(`${count(c.repeated)} ${c.repeated === 1 ? "row repeats" : "rows repeat"} somebody of the same file (same email or LinkedIn profile): read as one person.`);
  if (c.noAddress) lines.push(`${count(c.noAddress)} ${c.noAddress === 1 ? "row was" : "rows were"} left out: no email and no LinkedIn profile, so nothing to recognise them by next time.`);
  if (c.badAddress) lines.push(`${count(c.badAddress)} ${c.badAddress === 1 ? "row was" : "rows were"} left out: the email or the LinkedIn profile written there is not one.`);
  if (c.waiting) lines.push(`${people(c.waiting)} more ${are(c.waiting)} in the file: an import adds ${count(IMPORT_MAX)} at a time. Import the same file again for the next ones.`);
  if (from) lines.push(from === "vCard" ? "Read as an address book (vCard)." : `Read as a ${from} export.`);
  return { title: c.added ? `${people(c.added)} added` : c.known || c.repeated ? "Nobody new in that file" : "Nobody was added", lines };
}
