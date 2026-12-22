// Prints the table: right, mixed and wrong by kind of question, then what it took per question.
import { readdirSync, readFileSync } from "node:fs";
for (const f of readdirSync("results").sort()) {
  const rows = JSON.parse(readFileSync(`results/${f}`, "utf8")), types = [...new Set(rows.map((r) => r.type))];
  const n = (list, m) => list.filter((r) => r.mark === m).length, mean = (k) => rows.reduce((s, r) => s + r[k], 0) / rows.length;
  console.log(`\n${f}: ${n(rows, "right")} right, ${n(rows, "mixed")} mixed, ${n(rows, "wrong")} wrong of ${rows.length}`);
  for (const t of types) { const l = rows.filter((r) => r.type === t); console.log(`  ${t.padEnd(14)} ${n(l, "right")}/${l.length}${n(l, "mixed") ? `  mixed ${n(l, "mixed")}` : ""}`); }
  console.log(`  per question: ${Math.round(mean("in"))} tokens read, ${Math.round(mean("out"))} written, ${mean("calls").toFixed(1)} tool calls, ${mean("seconds").toFixed(1)} s`);
}
