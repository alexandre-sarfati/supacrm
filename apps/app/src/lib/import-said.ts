import { importSaid } from "@gtmsync/core/http/sheet";
import type { WelcomeResult } from "@gtmsync/core/http/welcome";

/** What an import did, as it rides back in the address: the headline, a line for each reason, and how many of the file are in the book now. */
export function importParams(res: Extract<WelcomeResult, { ok: true }>): URLSearchParams {
  const { title, lines } = importSaid({ waiting: 0, repeated: 0, noAddress: 0, badAddress: 0, ...res }, res.from);
  return new URLSearchParams([["imported", title], ["held", String(res.added + res.known)], ...lines.map((l) => ["why", l])]);
}

export type Imported = { title: string; lines: string[]; held: number };
/** The same, read back by the page that shows it; null when the address carries no import. */
export function importedOf(q: URLSearchParams): Imported | null {
  const title = q.get("imported");
  return title ? { title, lines: q.getAll("why"), held: Number(q.get("held")) || 0 } : null;
}
