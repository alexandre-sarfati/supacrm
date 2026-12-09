// THE DEMO'S BOOK: writes `story.json` into a workspace made from this folder (`pnpm cli workspace demo --from
// instances/demo`), through `log` like any assistant would, every day counted back from today so the book is always
// fresh. Run again, it changes nothing: each line carries its own id. Usage: `pnpm demo [slug]` (default `demo`).
import "../../packages/core/src/dotenv.ts";
import { readFileSync } from "node:fs";
import { closeDb, db, Store, workspace } from "../../packages/db/src/index.ts";
import { log, type LogArgs } from "../../packages/core/src/book/log.ts";
import { configOf } from "../../packages/core/src/config.ts";

type Line = [days: number, hour: number, channel: string, outcome: string, tool: string | null, note: string, owner?: string | null, proposal?: Record<string, unknown>];
type Person = { name: string; email: string; role: string; company: string; country: string; phone?: string; linkedin?: string; lines: Line[]; /** A reminder: days from today (before today: late), the channel, the line. */ next?: [days: number, channel: string, what: string]; /** Whose they are, when not the actor's. */ owner?: string };

const slug = process.argv[2] ?? "demo";
const { people } = JSON.parse(readFileSync(new URL("./story.json", import.meta.url), "utf8")) as { people: Person[] };
const d = db();
const w = (await workspace(d, slug)) ?? (console.error(`no workspace \`${slug}\`: pnpm cli workspace ${slug} --from instances/demo`), process.exit(1));
const cfg = configOf(w);
const store = new Store(d, w.id);
const now = new Date();
const at = (days: number, hour: number) => {
  const t = new Date(now);
  t.setUTCDate(t.getUTCDate() - days);
  t.setUTCHours(hour, (days * 7 + hour * 13) % 60, 0, 0);
  // A line of today still to come is moved to the hour before now.
  return (t > now ? new Date(now.getTime() - 3_600_000 * (1 + days)) : t).toISOString();
};

let written = 0;
for (const p of people) {
  const done = p.lines.map(([days, hour, channel, outcome, tool, note, owner, proposal], i) => ({
    channel,
    outcome,
    ...(note && !proposal ? { note } : {}),
    at: at(days, hour),
    ...(owner ?? p.owner ? { owner: owner ?? p.owner } : {}),
    ...(proposal ? { proposal } : {}),
    ...(tool ? { externalId: `${tool}:demo-${p.email}-${i}`, collected: true as const } : {}),
  }));
  const args = { lead: { name: p.name, email: p.email, role: p.role, company: p.company, country: p.country, ...(p.phone ? { phone: p.phone } : {}), ...(p.linkedin ? { linkedinUrl: p.linkedin } : {}) }, ...(done.length ? { done } : {}), ...(p.next ? { next: { channel: p.next[1], due: new Date(now.getTime() + p.next[0] * 86_400_000).toISOString().slice(0, 10), what: p.next[2], ...(p.owner ? { owner: p.owner } : {}) } } : {}) } as LogArgs;
  const out = (await log(store, cfg, args, cfg.actor, now)) as { ok?: boolean };
  if (out.ok === false) console.error(p.name, JSON.stringify(out));
  else written++;
}
// A story is written in one go, but it happened over a month: each line is dated as written the day it happened, so
// "moved this week" is true of who really moved (the board compares with what was written a week ago).
await d.pool.query("UPDATE touch SET written_at = at WHERE workspace_id = $1 AND outcome <> 'planned' AND at < written_at", [w.id]);
// This workspace reads no product: the six sample accounts an older version of the instance fed are taken out (their people stay).
await d.pool.query("DELETE FROM record WHERE workspace_id = $1 AND kind = 'account' AND source = 'demo'", [w.id]);
console.log(`${written} of ${people.length} people written into \`${slug}\``);
await closeDb(d);
