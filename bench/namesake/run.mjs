// Asks the 33 questions twice: to an assistant with the exported files and a shell, and to the same assistant with supacrm.
//   LLM_URL=https://…/v1 LLM_KEY=… MODEL=… [EFFORT=medium] URL_MCP=… KEY=… node run.mjs [files|supacrm] [times]
// Any endpoint that speaks the chat completions format. The shell runs in a container with no network, files read-only.
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mcp } from "./mcp.mjs";
import { mark } from "./mark.mjs";

const { LLM_URL, LLM_KEY, MODEL, EFFORT, URL_MCP = "http://localhost:3405/mcp", KEY } = process.env;
const [only, times = "1"] = process.argv.slice(2);
const TURNS = 20;
const SYSTEM = "You answer questions about the people we do business with. Look things up with your tools before you answer. Answer in at most three sentences. When you cannot know, say so and say why; when several people could be meant, say who they are.";

const shell = (command) =>
  new Promise((done) =>
    execFile("docker", ["run", "--rm", "--network", "none", "-v", `${process.cwd()}/data:/data:ro`, "-w", "/data", "python:3.12-slim", "timeout", "60", "bash", "-c", command], { maxBuffer: 1 << 24 }, (err, out, bad) =>
      done(`${out}${bad}`.slice(0, 30_000) || (err ? `exit ${err.code}` : "(nothing printed)"))),
  );
const setups = {
  files: async () => ({
    system: `${SYSTEM}\n\nThe exports of our tools are the files in /data: contacts.csv, mail.jsonl, chat.jsonl, meetings.csv, calls.csv, payments.csv.`,
    tools: [{ name: "shell", description: "Runs one bash command in /data (python3, grep, awk are there) and gives what it prints.", inputSchema: { type: "object", properties: { command: { type: "string" } }, required: ["command"] } }],
    call: (_name, a) => shell(String(a.command ?? "")),
  }),
  supacrm: async () => {
    const crm = await mcp(URL_MCP, KEY);
    const tools = (await crm.tools()).filter((t) => t.name === "supacrm_ask");
    return { system: `${SYSTEM}\n\n${crm.instructions}`, tools, call: (name, a) => crm.call(name, a) };
  },
};

async function chat(messages, tools) {
  for (let tries = 0; ; tries++) {
    const res = await fetch(`${LLM_URL}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", ...(LLM_KEY ? { authorization: `Bearer ${LLM_KEY}` } : {}) }, body: JSON.stringify({ model: MODEL, messages, tools: tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })), max_tokens: 8000, ...(EFFORT ? { reasoning_effort: EFFORT } : {}) }) });
    if (res.ok) return res.json();
    const why = `${res.status} ${(await res.text()).slice(0, 200)}`;
    if (tries === 3) throw new Error(why);
    await new Promise((r) => setTimeout(r, 3000 * 2 ** tries));
  }
}

async function one(setup, q, round) {
  const messages = [{ role: "system", content: setup.system }, { role: "user", content: q.question }];
  const used = { in: 0, out: 0, calls: 0 }, from = Date.now(), steps = [];
  let answer = "";
  for (let t = 0; t < TURNS; t++) {
    const r = await chat(messages, setup.tools), m = r.choices[0].message;
    used.in += r.usage?.prompt_tokens ?? 0;
    used.out += r.usage?.completion_tokens ?? 0;
    messages.push(m);
    if (!m.tool_calls?.length) { answer = m.content ?? ""; break; }
    for (const c of m.tool_calls) {
      used.calls++;
      let out;
      try { out = await setup.call(c.function.name, JSON.parse(c.function.arguments || "{}")); } catch (err) { out = `error: ${err.message}`; }
      steps.push({ asked: c.function.arguments, got: out.length });
      messages.push({ role: "tool", tool_call_id: c.id, content: out });
    }
  }
  return { ...q, round, answer, mark: mark(q, answer), ...used, seconds: (Date.now() - from) / 1000, steps };
}

const questions = JSON.parse(readFileSync("questions.json", "utf8"));
mkdirSync("results", { recursive: true });
for (const name of only ? [only] : Object.keys(setups)) {
  const setup = await setups[name](), todo = [], rows = [];
  for (let r = 1; r <= Number(times); r++) for (const q of questions) todo.push([q, r]);
  await Promise.all(Array.from({ length: 4 }, async () => { for (let next; (next = todo.shift()); ) rows.push(await one(setup, ...next)); }));
  rows.sort((a, b) => a.round - b.round || questions.findIndex((q) => q.id === a.id) - questions.findIndex((q) => q.id === b.id));
  const file = `results/${MODEL.split("/").at(-1)}-${name}.json`;
  writeFileSync(file, `${JSON.stringify(rows, null, 1)}\n`);
  const right = rows.filter((r) => r.mark === "right").length;
  console.log(`${file}: ${right} right of ${rows.length}`);
}
