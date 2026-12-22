import type { Store } from "@gtmsync/db";
import type { Config, SourceConfig } from "../config.ts";
import { takeCalls } from "./calls.ts";
import { calls } from "../connectors/calls.ts";
import { feed, paymentsOf } from "../connectors/feed.ts";
import { instantly } from "../connectors/instantly.ts";
import type { Connector, Pulled, SourceReport } from "../connectors/types.ts";
import { PAYMENTS_DAYS } from "./ask.ts";

/** Every connector a pass reads, by the `type` of its entry in `config.sources` (docs/architecture.md, "Connectors"). */
const CONNECTORS: Record<string, (s: SourceConfig) => Connector> = { feed, instantly, calls };

/**
 * What one pass read, written through the book's own doors: accounts by `saveFeed` (and what each paid lately as a
 * `payment` signal, `paymentsOf`), a lead by `saveLead` (so a lead
 * whose email or LinkedIn address the book holds is that person), a signal by `saveSignal` (once per external id),
 * a recorded call by `takeCalls` (a line on whoever the book holds by the call's email or phone, the call once).
 * One transaction with the cursor: a pass is written whole and its cursor moves, or neither.
 */
async function write(store: Store, cfg: Config, source: SourceConfig, name: string, pulled: Pulled, now: Date): Promise<SourceReport> {
  const nowIso = now.toISOString();
  const actor = `connector:${name}`;
  const out = { name: pulled.accounts?.source ?? name, people: 0, signals: 0 };
  await store.tx(async () => {
    if (pulled.accounts) {
      out.people += (await store.saveFeed(pulled.accounts, nowIso)).people;
      // What each account paid lately, on its person: the window "who paid" reads, so a pass that changes nothing writes nothing.
      const since = new Date(now.getTime() - PAYMENTS_DAYS * 86_400_000);
      const paid = pulled.accounts.people.flatMap((p) => paymentsOf(p, since).map((s) => ({ id: p.id, s })));
      const who = paid.length ? await store.accountPeople(out.name, [...new Set(paid.map((x) => x.id))]) : new Map<string, string>();
      for (const { id, s } of paid) if (who.has(id) && (await store.saveSignal({ ...s, person: who.get(id)!, source: out.name }, actor, nowIso))) out.signals++;
    }
    for (const { lead, signals } of pulled.leads ?? []) {
      const person = await store.saveLead({ ...lead, source: name }, nowIso);
      out.people++;
      for (const s of signals) if (await store.saveSignal({ ...s, person, source: name }, actor, nowIso)) out.signals++;
    }
    if (pulled.lists) {
      for (const l of pulled.lists.lists) await store.saveList(l, nowIso);
      await store.saveListRows(pulled.lists.rows, nowIso);
    }
    if (pulled.calls?.length) for (const c of await takeCalls(store, cfg, name, pulled.calls, now, typeof source.owner === "string" ? source.owner : undefined)) out.people += c.people.length;
    if (pulled.cursor !== null) await store.setMeta(`cursor:${name}`, pulled.cursor);
  });
  return { ...out, ms: 0, error: null, ...(pulled.note ? { note: pulled.note } : {}) };
}

/** One pass of every configured source. A source that fails keeps what the book held of it, and its cursor. */
export async function pullAll(store: Store, cfg: Config, now: Date, env: Record<string, string | undefined> = process.env, connectors: typeof CONNECTORS = CONNECTORS): Promise<SourceReport[]> {
  const reports: SourceReport[] = [];
  for (const s of cfg.sources) {
    const t0 = Date.now();
    let name = s.name ?? s.type;
    // A pushed source (`webhook: true`) is read at its door, never by a pass: its pass reads nothing, and says it is alive.
    if (s.webhook === true) {
      reports.push({ name, people: 0, ms: 0, error: null });
      continue;
    }
    try {
      const build = connectors[s.type];
      if (!build) throw new Error(`no connector of type \`${s.type}\` (known: ${Object.keys(connectors).join(", ")}; a source that pushes is \`webhook: true\`)`);
      const connector = build(s);
      name = connector.name;
      const pulled = await connector.pull({ cursor: await store.meta(`cursor:${name}`), now, env });
      reports.push({ ...(await write(store, cfg, s, name, pulled, now)), ms: Date.now() - t0 });
    } catch (err) {
      reports.push({ name, people: 0, ms: Date.now() - t0, error: String((err as Error).message ?? err) });
    }
  }
  // Whoever signed up, wrote or was added since is linked to the lists they are on.
  await store.settleLists(now.toISOString());
  return reports;
}
