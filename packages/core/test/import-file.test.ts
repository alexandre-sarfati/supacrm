// THE FILES PEOPLE HAVE, read as they come (`http/sheet.ts`): every person here is invented.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { importSaid, IMPORT_MAX, peopleOf, sheetOf } from "../src/http/sheet.ts";
import type { Row } from "../src/http/sheet.ts";

const read = (file: string) => {
  const s = sheetOf(file);
  assert.notEqual(typeof s, "string", String(s));
  return s as Exclude<typeof s, string>;
};
const rowsOf = (file: string): Row[] => read(file).rows;
const MAYA = { name: "Maya Okafor", email: "maya.okafor@northwind-labs.example", company: "Northwind Labs", role: "Head of Sales" };
const MAYA_IN = "https://www.linkedin.com/in/maya-okafor-northwind";

describe("a file of people, as it comes", () => {
  it("LinkedIn's Connections.csv: the notes before the header are skipped, a connection with no email is their profile", () => {
    const file = [
      "Notes:",
      '"When exporting your connection data, you may notice that some of the email addresses are missing. You will only see email addresses for connections who allowed it, as chosen in their settings."',
      "",
      "First Name,Last Name,URL,Email Address,Company,Position,Connected On",
      `Maya,Okafor,${MAYA_IN},,Northwind Labs,Head of Sales,12 Mar 2024`,
      'Tomas,Rivera,https://www.linkedin.com/in/tomas-rivera-norte,tomas@norte-labs.example,"Norte Labs, Inc.",Founder,03 Jan 2023',
      ",,,,,,28 Feb 2022",
    ].join("\r\n");
    const s = read(file);
    assert.equal(s.from, "LinkedIn");
    assert.deepEqual(s.rows, [
      { name: "Maya Okafor", linkedinUrl: MAYA_IN, company: "Northwind Labs", role: "Head of Sales" },
      { name: "Tomas Rivera", linkedinUrl: "https://www.linkedin.com/in/tomas-rivera-norte", email: "tomas@norte-labs.example", company: "Norte Labs, Inc.", role: "Founder" },
      {},
    ]);
    assert.deepEqual({ ...peopleOf(s.rows, s.unreadable), people: undefined }, { people: undefined, repeated: 0, noAddress: 1, badAddress: 0 });
  });

  it("Google Contacts, in both of its layouts: numbered columns, several addresses in a cell, a note over two lines", () => {
    const now = [
      "First Name,Middle Name,Last Name,Phonetic First Name,Nickname,File As,Organization Name,Organization Title,Organization Department,Birthday,Notes,Photo,Labels,E-mail 1 - Label,E-mail 1 - Value,E-mail 2 - Label,E-mail 2 - Value,Phone 1 - Label,Phone 1 - Value,Website 1 - Label,Website 1 - Value",
      `Maya,,Okafor,,May,,Northwind Labs,Head of Sales,Sales,,"Met at the fair.\nWants a pilot, soon.",,* myContacts,* Work,${MAYA.email} ::: maya@home.example,Home,maya@home.example,Mobile,+1 415 555 0134 ::: +1 415 555 0199,Profile,${MAYA_IN}/`,
      "Lena,,Brandt,,,,,,,,,,* myContacts,,,,,Mobile,+49 30 5550 0142,,",
    ].join("\n");
    const s = read(now);
    assert.equal(s.from, "Google Contacts");
    assert.deepEqual(s.rows, [{ ...MAYA, phone: "+1 415 555 0134", linkedinUrl: MAYA_IN }, { name: "Lena Brandt", phone: "+49 30 5550 0142" }]);
    const before = read(`Name,Given Name,Additional Name,Family Name,Nickname,E-mail 1 - Type,E-mail 1 - Value,Phone 1 - Type,Phone 1 - Value,Organization 1 - Type,Organization 1 - Name,Organization 1 - Title\nMaya Okafor,Maya,,Okafor,,* Work,${MAYA.email},Mobile,+14155550134,,Northwind Labs,Head of Sales`);
    assert.deepEqual([before.from, before.rows], ["Google Contacts", [{ ...MAYA, phone: "+14155550134" }]]);
  });

  it("HubSpot's contacts export, with the columns it adds around the ones that matter", () => {
    const s = read(
      `Record ID - Contact,First Name,Last Name,Email,Phone Number,Contact owner,Primary Company,Lead Status,Marketing email confirmation status,Job Title,LinkedIn URL,Create Date,Email Domain\n` +
        `7101,Maya,Okafor,${MAYA.email},+14155550134,Sam Owner,Northwind Labs,New,Confirmed,Head of Sales,${MAYA_IN},2026-01-12 09:14,northwind-labs.example`,
    );
    assert.deepEqual([s.from, s.rows], ["HubSpot", [{ ...MAYA, phone: "+14155550134", linkedinUrl: MAYA_IN }]]);
  });

  it("Pipedrive's persons export: the work email before the home one, the organisation as the company", () => {
    const s = read(`Person - ID,Person - Name,Person - Label,Person - Organization,Person - Email - Work,Person - Email - Home,Person - Email - Other,Person - Phone - Work,Person - Phone - Mobile,Person - Job title,Person - Owner\n8,Maya Okafor,Hot,Northwind Labs,,maya@home.example,${MAYA.email},,+14155550134,Head of Sales,Sam Owner`);
    assert.deepEqual([s.from, s.rows], ["Pipedrive", [{ ...MAYA, email: "maya@home.example", phone: "+14155550134" }]]);
  });

  it("an address book's vCard: Apple's grouped lines, folded lines, quoted-printable, a card with nothing to find it by", () => {
    const file = [
      "BEGIN:VCARD", "VERSION:3.0", "PRODID:-//Example//Address Book//EN", "N:Okafor;Maya;;;", "FN:Maya Okafor", "ORG:Northwind Labs;Sales", "TITLE:Head of Sales",
      `item1.EMAIL;type=INTERNET;type=WORK;type=pref:${MAYA.email}`, "item1.X-ABLabel:Work", "EMAIL;type=INTERNET;type=HOME:maya@home.example",
      "TEL;type=CELL;type=VOICE;type=pref:+1 (415) 555-0134", "X-SOCIALPROFILE;type=linkedin:https://www.linkedin.com/in/maya-okafor", " -northwind", "END:VCARD",
      "BEGIN:VCARD", "VERSION:2.1", "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Lef=C3=A8vre;Zo=C3=A9;;;", "ORG:Atelier Lef\\, Fils", "EMAIL;INTERNET:zoe@atelier-lef.example", "END:VCARD",
      "BEGIN:VCARD", "VERSION:4.0", "FN:Lena Brandt", "TEL;VALUE=uri:tel:+49-30-5550-0142", "URL:https://brandt.example", "END:VCARD",
    ].join("\r\n");
    const s = read(file);
    assert.equal(s.from, "vCard");
    assert.deepEqual(s.rows, [
      { ...MAYA, phone: "+1 (415) 555-0134", linkedinUrl: MAYA_IN },
      { name: "Zoé Lefèvre", company: "Atelier Lef, Fils", email: "zoe@atelier-lef.example" },
      { name: "Lena Brandt", phone: "+49-30-5550-0142" },
    ]);
    const p = peopleOf(s.rows, s.unreadable);
    assert.deepEqual([p.people.map((l) => [l.id, l.phone]), p.noAddress], [[[MAYA.email, "+14155550134"], ["zoe@atelier-lef.example", undefined]], 1]);
  });

  it("a sheet made by hand: odd headers, semicolons, a BOM, quoted separators, Excel's sep line, another language", () => {
    const want = [{ ...MAYA, linkedinUrl: MAYA_IN }];
    assert.deepEqual(rowsOf(`\uFEFFFirst Name;Last Name;E-mail;Company;Title;LinkedIn URL\r\nMaya;Okafor;${MAYA.email};Northwind Labs;Head of Sales;${MAYA_IN}\r\n`), want);
    assert.deepEqual(rowsOf(`sep=;\n"Last Name";"First Name";"E-Mail Address";"Company Name";"Job Title";"LinkedIn Profile"\n"Okafor";"Maya";"${MAYA.email.toUpperCase()}";"Northwind Labs";"Head of Sales";"linkedin.com/in/maya-okafor-northwind?trk=x"`), want);
    assert.deepEqual(rowsOf(`Prénom\tNom\tCourriel\tSociété\tFonction\tProfil LinkedIn\nMaya\tOkafor\t${MAYA.email}\tNorthwind Labs\tHead of Sales\thttp://fr.linkedin.com/in/maya-okafor-northwind/`), want);
    assert.deepEqual(rowsOf(`Contact,Email,Company,Title,Notes\n"Okafor, Maya",${MAYA.email},"Northwind ""Labs"", Inc.",Mrs,"likes; semicolons"`), [{ name: "Okafor, Maya", email: MAYA.email, company: 'Northwind "Labs", Inc.' }]);
  });

  it("no header at all: each line that holds an email or a profile is somebody", () => {
    assert.deepEqual(rowsOf(`${MAYA.email}\n\nTomas Rivera <tomas@norte-labs.example>\nLena Brandt, Brandt GmbH, ${MAYA_IN}\nnot somebody`), [
      { email: MAYA.email },
      { name: "Tomas Rivera", email: "tomas@norte-labs.example" },
      { name: "Lena Brandt", company: "Brandt GmbH", linkedinUrl: MAYA_IN },
    ]);
  });

  it("says what it cannot read", () => {
    for (const nothing of ["", "hello", "name,city\nMaya,Lagos", "BEGIN:VCARD\nFN:Half a card"]) assert.equal(typeof sheetOf(nothing), "string", nothing);
    assert.match(String(sheetOf("email,name\n")), /holds nobody/);
  });

  it("rows with the same email or the same LinkedIn address are one person, and each row left out has its reason", () => {
    const s = read(
      [
        "Name,Email,LinkedIn,Company,Title",
        `Maya Okafor,${MAYA.email},,Northwind Labs,`,
        `M. Okafor,${MAYA.email.toUpperCase()},${MAYA_IN},,Head of Sales`,
        `Maya O.,,${MAYA_IN.replace("https://www.", "http://")}/,Other Co,`,
        "Tomas Rivera,tomas@norte-labs.example,,Norte Labs,Founder",
        "No Address,,,Nowhere,",
        "Bad Address,tomas at norte-labs,,Norte Labs,",
        "A Company Page,,https://www.linkedin.com/company/norte-labs,Norte Labs,",
      ].join("\n"),
    );
    const p = peopleOf(s.rows, s.unreadable);
    assert.deepEqual(p.people, [
      { id: MAYA.email, ...MAYA, linkedinUrl: MAYA_IN },
      { id: "tomas@norte-labs.example", name: "Tomas Rivera", email: "tomas@norte-labs.example", company: "Norte Labs", role: "Founder" },
    ]);
    assert.deepEqual([p.repeated, p.noAddress, p.badAddress], [2, 1, 2]);
  });

  it("the answer says plainly what happened", () => {
    assert.deepEqual(importSaid({ added: 212, known: 3, repeated: 1, noAddress: 12, badAddress: 1, waiting: 0 }, "LinkedIn"), {
      title: "212 people added",
      lines: [
        "3 were already in your book and stay as they are.",
        "1 row repeats somebody of the same file (same email or LinkedIn profile): read as one person.",
        "12 rows were left out: no email and no LinkedIn profile, so nothing to recognise them by next time.",
        "1 row was left out: the email or the LinkedIn profile written there is not one.",
        "Read as a LinkedIn export.",
      ],
    });
    assert.deepEqual(importSaid({ added: 1, known: 0, repeated: 0, noAddress: 0, badAddress: 0, waiting: 0 }), { title: "1 person added", lines: [] });
    assert.deepEqual(importSaid({ added: 0, known: 1, repeated: 0, noAddress: 0, badAddress: 0, waiting: 0 }, "vCard"), { title: "Nobody new in that file", lines: ["1 was already in your book and stays as they are.", "Read as an address book (vCard)."] });
    assert.equal(importSaid({ added: 0, known: 0, repeated: 0, noAddress: 2, badAddress: 0, waiting: 0 }).title, "Nobody was added");
    assert.match(importSaid({ added: IMPORT_MAX, known: 0, repeated: 0, noAddress: 0, badAddress: 0, waiting: 1 }).lines[0]!, /^1 person more is in the file: an import adds 1,000 at a time\./);
  });
});
