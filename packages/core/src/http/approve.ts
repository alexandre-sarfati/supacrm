import type { Db } from "@gtmsync/db";
import { dealOf, NO_OFFER, OFFER_FIELD } from "../book/deal.ts";
import { ctxOf } from "./app.ts";
import { loginAt } from "./login.ts";
import { BLIND, esc, shell } from "./pages.ts";
import { sessionOf } from "./session.ts";

/**
 * THE OWNER APPROVES AN OFFER, HIMSELF. `/approve?person=<key>` lists the person's offers logged as drafts, each with
 * its amount, floor and the objections it answers; one press writes it again with `approvedBy` and `approvedAt`.
 * Only the workspace's owner, with a session opened with Google here: a key (in a header, in the address or typed on
 * the sign-in page) is what an assistant holds, so it approves nothing, and the tools refuse `approvedBy` whoever calls
 * (`book/log.ts`). The press approves the row that was shown (`shown`, its line number): rewritten since, nothing is
 * approved and the offers are shown again.
 */
export async function approve(d: Db, req: Request, url: URL, now = new Date()): Promise<Response | null> {
  if (url.pathname !== "/approve") return null;
  const person = url.searchParams.get("person") ?? "";
  const here = `/approve?${new URLSearchParams({ person })}`;
  const who = sessionOf(req);
  const c = who ? await ctxOf(d, who) : null;
  if (!who || !c?.who.member) return new Response(null, { status: 303, headers: { location: loginAt(here) } });
  const me = c.w.members.find((m) => m.key === c.who.member)!;
  if (me.role !== "owner") return shell("Approve an offer", `<h1>The <em>owner</em> approves offers.</h1><p>Ask the owner of this workspace to open this page. Nothing was approved.</p><p><a class="go" href="/pipeline">Back to the board</a></p>`, 403);
  if (!who.google)
    return shell("Approve an offer", `<h1>Only <em>you</em> approve an offer.</h1><p>Sign in as yourself, with Google or an email link. A key can\u2019t approve: that keeps an assistant from approving its own offer.</p><form method="post" action="/sign-out"><input type="hidden" name="next" value="${esc(here)}"><p><button>Sign in as myself</button></p></form>`, 403);
  const key = await c.store.findPerson(person);
  if (!key) return shell("Approve an offer", `${BLIND}<h1>We can\u2019t find <em>this person.</em></h1><p>This link points to nobody in your workspace. They may have been merged into another row.</p><p><a class="go" href="/pipeline">See everyone</a></p>`, 404);
  if (req.method === "POST") {
    const form = new URLSearchParams(await req.text());
    // One transaction, the writers queued behind it: what is read is what is approved.
    return c.store.tx(async () => {
      const row = (await c.store.facts(key)).find((f) => f.field === `${OFFER_FIELD}${form.get("name") ?? ""}`);
      if (!row?.value) return shell("Approve an offer", `<h1>This offer is <em>gone.</em></h1><p>It was renamed or removed since you opened the page.</p><p><a class="go" href="${esc(here)}">See the offers</a></p>`, 404);
      if (String(row.seq) !== form.get("shown")) return shell("Approve an offer", `<h1>This offer <em>changed.</em></h1><p>It was rewritten since you opened the page, so nothing was approved. Read it again before you say yes.</p><p><a class="go" href="${esc(here)}">See the offers</a></p>`, 409);
      const value = { ...(JSON.parse(row.value) as Record<string, unknown>), approvedBy: me.name, approvedAt: now.toISOString() };
      await c.store.appendFact({ person: key, field: row.field, value: JSON.stringify(value), source: row.source, actor: me.key, by: "human", at: now.toISOString() });
      return new Response(null, { status: 303, headers: { location: here } });
    });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  // The line numbers first: an offer rewritten between the two reads is shown newer than its number, and its press is refused.
  const lines = new Map((await c.store.facts(key)).map((f) => [f.field, f.seq]));
  const { offers, quote } = await dealOf(c.store, key, now);
  const money = (n: number | undefined, cur: string | undefined) => (n === undefined ? "" : `${cur ?? ""} ${n}`);
  const rows = offers.map((o) =>
    o.approved
      ? `<div class="offer done"><p><b>${esc(o.name)}</b> ${esc(money(o.amount, o.currency))}: approved by ${esc(o.approvedBy ?? "")} on ${esc((o.approvedAt ?? "").slice(0, 10))}.</p></div>`
      : `<form method="post" class="offer"><input type="hidden" name="name" value="${esc(o.name)}"><input type="hidden" name="shown" value="${lines.get(`${OFFER_FIELD}${o.name}`) ?? ""}"><p><b>${esc(o.name)}</b> ${o.name === NO_OFFER ? "no smaller step: time with you only" : `${esc(money(o.amount, o.currency))}, never under ${esc(money(o.floor, o.currency))}`}${o.validUntil ? `, until ${esc(o.validUntil)}` : ""}${o.forObjections?.length ? `; answers ${esc(o.forObjections.join(", "))}` : ""}.</p><p><button>Approve</button></p></form>`,
  );
  return shell(
    "Approve an offer",
    `<h1>Offers waiting <em>for your yes.</em></h1>${quote ? `<p class="muted">Quote ${esc(quote.reference)}, valid until ${esc(quote.validUntil)}.</p>` : ""}${rows.join("") || `<p>No offer waits for this person. Nothing to approve.</p>`}<p class="muted">Once you approve an offer, your assistant may say it. Signed in as ${esc(me.name)}.</p>`,
  );
}
