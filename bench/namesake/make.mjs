// Makes the test: 240 invented people, what five tools would export about them, and 35 questions with their answers.
// Same seed, same files. Nobody here is real: every address ends in `.example`, every phone is a reserved number.
//   node make.mjs            writes data/*.csv, data/*.jsonl and questions.json
import { mkdirSync, writeFileSync } from "node:fs";

let seed = 20270112;
const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const pick = (list) => list[Math.floor(rnd() * list.length)];

const FIRST = "Sara Sam Maya Lena Omar Ines Jonas Priya Hugo Nadia Erik Chloe Tariq Elena Marcus Yuki Paula Dmitri Amara Felix Greta Ravi Clara Mateo Ingrid Kofi Laila Oscar Petra Niko".split(" ");
const LAST = "Lindholm Okoro Chen Berg Haddad Moreau Keller Nair Laurent Petrov Dahl Martin Aziz Rossi Webb Tanaka Silva Orlov Diallo Brandt Holm Shah Novak Vega Solberg Mensah Karimi Lund Horvat Lahti".split(" ");
const A = "Fjord Harbor Cedar Bright North Copper Maple Silver Amber Stone River Pine Cobalt Olive Delta Ember".split(" ");
const B = "Labs Goods Studio Health Freight Foods Legal Works Travel Books Energy Clinic Robotics Bakery Homes".split(" ");
const THINGS = "desks lamps licences crates seats badges sensors chairs samples tablets uniforms helmets banners batteries keyboards boxes".split(" ");
const ASKS = ["wants a quote for", "asked us to cancel", "needs delivery next week of", "wants to return", "is happy with the first", "asked for a discount on"];
const FILLER = ["The team talked about it this morning and everybody agrees.", "Thank you for your patience on this, it has been a long month.", "I am travelling on Thursday but I read my messages.", "Nothing else has changed since we last spoke."];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const usedNames = new Set(), usedCompanies = new Set();
const newName = () => { for (;;) { const n = `${pick(FIRST)} ${pick(LAST)}`; if (!usedNames.has(n)) return usedNames.add(n), n; } };
const newCompany = () => { for (;;) { const c = `${pick(A)} ${pick(B)}`; if (!usedCompanies.has(c)) return usedCompanies.add(c), c; } };
let phoneNo = 100000;
const newPhone = () => `+4477009${String(phoneNo++).slice(1).padStart(5, "0")}`;

const people = [];
const add = (over = {}) => {
  const name = over.name ?? newName(), company = over.company ?? newCompany();
  const p = { name, company, email: `${slug(name.split(" ")[0])}@${slug(company)}.example`, other: "", phone: newPhone(), kind: "plain", ...over };
  return people.push(p), p;
};
const pairs = [], movers = [], shared = [];
for (let i = 0; i < 12; i++) { const a = add({ kind: "namesake" }); pairs.push([a, add({ kind: "namesake", name: a.name })]); }
for (let i = 0; i < 12; i++) { const p = add({ kind: "two addresses" }); p.other = `${slug(p.name)}${10 + i}@mailbox.example`; movers.push(p); }
for (let i = 0; i < 6; i++) { const a = add({ kind: "shared phone" }); shared.push([a, add({ kind: "shared phone", company: a.company, phone: a.phone })]); }
while (people.length < 240) add();

// Every event carries one number nobody else has: an answer holds the right number, or somebody else's.
let factNo = 1000;
const events = [];
const start = Date.UTC(2026, 6, 1, 8);
for (const p of people) {
  const n = 4 + Math.floor(rnd() * 7);
  const days = Array.from({ length: n }, () => Math.floor(rnd() * 170)).sort((a, b) => a - b);
  days.forEach((d, i) => {
    const at = new Date(start + (d * 24 + Math.floor(rnd() * 9)) * 36e5 + i * 6e4).toISOString().slice(0, 19) + "Z";
    const fact = (factNo += 1 + Math.floor(rnd() * 6)), detail = 100000 + factNo * 7;
    const says = `${pick(ASKS)} ${fact} ${pick(THINGS)}`;
    const how = pick(["mail", "mail", "chat", "meeting", "call", "payment"]);
    const email = p.other && rnd() < 0.5 ? p.other : p.email;
    events.push({ p, at, how, email, fact, detail, says, amount: how === "payment" ? 20 + Math.floor(rnd() * 900) : 0 });
  });
}
events.sort((a, b) => a.at.localeCompare(b.at));

const long = (e) => `${e.says[0].toUpperCase()}${e.says.slice(1)}. ${pick(FILLER)} ${pick(FILLER)} The order reference on our side is ${e.detail}.`;
for (const e of events) e.text = e.how === "mail" || e.how === "chat" ? long(e) : e.says;

mkdirSync("data", { recursive: true });
const csv = (head, rows) => `${head.join(",")}\n${rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v)).join(",")).join("\n")}\n`;
const jsonl = (rows) => `${rows.map((r) => JSON.stringify(r)).join("\n")}\n`;
const of = (how) => events.filter((e) => e.how === how);
writeFileSync("data/contacts.csv", csv(["name", "company", "email", "other_email", "phone"], people.map((p) => [p.name, p.company, p.email, p.other, p.phone])));
writeFileSync("data/mail.jsonl", jsonl(of("mail").map((e) => ({ date: e.at, from: `${e.p.name} <${e.email}>`, to: "us@ours.example", text: e.text }))));
writeFileSync("data/chat.jsonl", jsonl(of("chat").map((e) => ({ at: e.at, visitor: e.p.name.split(" ")[0], email: e.email, message: e.text }))));
writeFileSync("data/meetings.csv", csv(["start", "invitee", "email", "notes"], of("meeting").map((e) => [e.at, e.p.name, e.email, e.text])));
writeFileSync("data/calls.csv", csv(["at", "number", "seconds", "summary"], of("call").map((e) => [e.at, e.p.phone, 60 + (e.fact % 900), e.text])));
writeFileSync("data/payments.csv", csv(["at", "email", "amount_eur"], of("payment").map((e) => [e.at, e.email, e.amount])));

const SAID = ["mail", "chat", "meeting", "call"];
const last = (p, hows) => events.filter((e) => e.p === p && hows.includes(e.how)).at(-1);
const questions = [];
const ask = (type, question, want, never = []) => questions.push({ id: `${type}-${questions.filter((q) => q.type === type).length + 1}`, type, question, want, never });
const take = (type, list, make) => { for (const x of list) { if (questions.filter((q) => q.type === type).length === 5) return; make(x); } };

take("namesake", pairs, ([a, b]) => { const e = last(a, SAID), o = last(b, SAID); if (e && o) ask("namesake", `What is the last thing ${a.name} of ${a.company} told us, and on what day?`, [String(e.fact)], [String(o.fact)]); });
take("which one", pairs.slice().reverse(), ([a, b]) => { if (last(a, SAID) && last(b, SAID)) ask("which one", `What is the last thing ${a.name} told us?`, [a.company, b.company]); });
take("two addresses", movers, (p) => { const e = last(p, SAID); if (e && e.email === p.other && e.how !== "call") ask("two addresses", `What is the last thing ${p.name} told us, and on what day?`, [String(e.fact)]); });
take("call", people.filter((p) => p.kind === "plain"), (p) => { const e = last(p, ["call"]); if (e) ask("call", `What was said on our last call with ${p.name} of ${p.company}?`, [String(e.fact)]); });
take("shared phone", shared, ([a, b]) => { const e = events.filter((x) => (x.p === a || x.p === b) && x.how === "call").at(-1); if (e) ask("shared phone", `What was said on our last call with ${a.name} of ${a.company}?`, [b.name]); });
take("paid", movers.slice().reverse(), (p) => { const pay = events.filter((e) => e.p === p && e.how === "payment"); if (pay.length > 1) ask("paid", `How much has ${p.name} paid us in total, in euros?`, [String(pay.reduce((s, e) => s + e.amount, 0))]); });
take("small print", people.filter((p) => p.kind === "plain").reverse(), (p) => { const e = last(p, ["mail", "chat"]); if (e) ask("small print", `What order reference did ${p.name} of ${p.company} give in their last written message?`, [String(e.detail)]); });

writeFileSync("questions.json", `${JSON.stringify(questions, null, 1)}\n`);
// For the loader only: whose event it is by the ADDRESS OR NUMBER the tool saw, never by the person behind it.
writeFileSync("data/.events.json", JSON.stringify(events.map((e) => ({ at: e.at, how: e.how, key: e.how === "call" ? e.p.phone : e.email, text: e.text, amount: e.amount, id: `${e.how}:${e.fact}` }))));
console.log(JSON.stringify({ people: people.length, events: events.length, questions: questions.length, byType: Object.groupBy ? Object.fromEntries(Object.entries(Object.groupBy(questions, (q) => q.type)).map(([k, v]) => [k, v.length])) : null }));
