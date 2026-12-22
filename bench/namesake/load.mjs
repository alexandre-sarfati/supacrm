// Puts the same exports in supacrm, through its own tool, the way a script that reads your tools would.
//   URL_MCP=http://localhost:3405/mcp KEY=<a member's key> node load.mjs
// Each event is given by the address or the number the tool saw. What supacrm refuses is counted, never worked around.
// A written message keeps its first twelve words, as a webhook channel of supacrm keeps them (docs/channels/README.md).
import { readFileSync } from "node:fs";
import { mcp } from "./mcp.mjs";

const crm = await mcp(process.env.URL_MCP ?? "http://localhost:3405/mcp", process.env.KEY);
const log = async (args) => JSON.parse(await crm.call("supacrm_log", args));
const rows = readFileSync("data/contacts.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const refused = {}, count = (why, what) => ((refused[why] ??= []).push(what));

for (let i = 0; i < rows.length; i += 100) {
  const people = rows.slice(i, i + 100).map(([name, company, email]) => ({ id: email, name, company, email }));
  const r = await log({ people });
  if (r.ok === false) throw new Error(JSON.stringify(r).slice(0, 600));
}
for (const [name, , email, other, phone] of rows) {
  for (const [kind, value] of [["phone", phone], ["email", other]]) {
    if (!value) continue;
    const r = await log({ person: email, contact: [{ kind, value, source: "contacts", confidence: "sure", seenAt: "2026-07-01T08:00:00Z" }] });
    if (r.ok === false) count(`${kind}: ${r.error}`, name);
  }
}
const LINE = { mail: ["email", "replied"], chat: ["chat", "replied"], meeting: ["meeting", "talked"], call: ["call", "talked"] };
const events = JSON.parse(readFileSync("data/.events.json", "utf8"));
let landed = 0;
for (const e of events) {
  const [channel, outcome] = LINE[e.how] ?? [];
  const what = channel
    ? { done: { channel, outcome, at: e.at, note: e.text.split(" ").slice(0, 12).join(" "), externalId: e.id, collected: true } }
    : { signal: { source: "payments", kind: "payment", at: e.at, amount: e.amount, currency: "EUR", externalId: e.id } };
  const r = await log({ person: e.key, ...what });
  if (r.ok === false) count(`${e.how}: ${r.error}`, e.id);
  else landed++;
}
console.log(JSON.stringify({ people: rows.length, events: events.length, landed, refused: Object.fromEntries(Object.entries(refused).map(([k, v]) => [k, v.length])) }, null, 1));
