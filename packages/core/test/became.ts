import type { Store } from "@gtmsync/db";

type Sent = { externalId: string; status: string; duplicate?: true };

/**
 * The door tells a sender only that an event arrived; what became of it is the book's (`inbox`), where the tests read
 * it: the response's events, each with the status, person and reason the book kept.
 */
export async function became(store: Store, channel: string, res: Response): Promise<Response> {
  if (res.status !== 200) return res;
  const said = (await res.json()) as { events?: Sent[] };
  if (!said.events) return Response.json(said);
  const events = await Promise.all(said.events.map(async (e) => {
    const row = (await store.db.pool.query<{ status: string; person: string | null; mapped: { why?: string } | null }>(
      "SELECT status, person, mapped FROM inbox WHERE workspace_id=$1 AND channel=$2 AND (external_id=$3 OR starts_with(external_id, $3 || ':')) ORDER BY seq DESC LIMIT 1",
      [store.workspace, channel, e.externalId],
    )).rows[0];
    const why = row?.mapped?.why;
    return { ...e, status: e.duplicate ? "skipped" : (row?.status ?? e.status), person: e.duplicate ? null : (row?.person ?? null), ...(why && !e.duplicate ? { why } : {}) };
  }));
  return Response.json({ ...said, events });
}
