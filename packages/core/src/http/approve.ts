import type { Db } from "@gtmsync/db";
import { dealOf, NO_OFFER, OFFER_FIELD } from "../book/deal.ts";
import { ctxOf } from "./app.ts";
import { loginAt } from "./login.ts";
import { BLIND, esc, shell } from "./pages.ts";
import { sessionOf } from "./session.ts";

/**
 * THE OWNER APPROVES AN OFFER, HIMSELF. `/approve?person=<key>` lists the person's offers logged as drafts, each with
 * its amount, floor and the objections it answers; one press writes it again with `approvedBy` and `approvedAt`.
 * Only a session opened with Google here: a key (in a header, in the address or typed on the sign-in page) is what
 * an assistant holds, so it approves nothing, and the tools refuse `approvedBy` whoever calls (`book/log.ts`).
 */
export async function approve(d: Db, req: Request, url: URL, now = new Date()): Promise<Response | null> {
  if (url.pathname !== "/approve") return null;
  const person = url.searchParams.get("person") ?? "";
  const here = `/approve?${new URLSearchParams({ person })}`;
  const who = sessionOf(req);
  const c = who ? await ctxOf(d, who) : null;
  if (!who || !c?.who.member) return new Response(null, { status: 303, headers: { location: loginAt(here) } });
  if (!who.google)
    return shell("Approve an offer", `<h1>Only <em>you</em> approve an offer.</h1><p>Sign in as yourself, with Google or an email link. A key can\u2019t approve: that keeps an assistant from approving its own offer.</p><form method="post" action="/sign-out"><input type="hidden" name="next" value="${esc(here)}"><p><button>Sign in as myself</button></p></form>`, 403);
  const key = await c.store.findPerson(person);
  if (!key) return shell("Approve an offer", `${BLIND}<h1>We can\u2019t find <em>this person.</em></h1><p>This link points to nobody in your workspace. They may have been merged into another row.</p><p><a class="go" href="/pipeline">See everyone</a></p>`, 404);
  const me = c.w.members.find((m) => m.key === c.who.member)!;
  if (req.method === "POST") {
    const name = new URLSearchParams(await req.text()).get("name") ?? "";
    const row = (await c.store.facts(key)).find((f) => f.field === `${OFFER_FIELD}${name}`);
    if (!row?.value) return shell("Approve an offer", `<h1>This offer is <em>gone.</em></h1><p>It was renamed or removed since you opened the page.</p><p><a class="go" href="${esc(here)}">See the offers</a></p>`, 404);
    const value = { ...(JSON.parse(row.value) as Record<string, unknown>), approvedBy: me.name, approvedAt: now.toISOString() };
    await c.store.appendFact({ person: key, field: row.field, value: JSON.stringify(value), source: row.source, actor: me.key, by: "human", at: now.toISOString() });
    return new Response(null, { status: 303, headers: { location: here } });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  const { offers, quote } = await dealOf(c.store, key, now);
  const money = (n: number | undefined, cur: string | undefined) => (n === undefined ? "" : `${cur ?? ""} ${n}`);
  const rows = offers.map((o) =>
    o.approved
      ? `<div class="offer done"><p><b>${esc(o.name)}</b> ${esc(money(o.amount, o.currency))}: approved by ${esc(o.approvedBy ?? "")} on ${esc((o.approvedAt ?? "").slice(0, 10))}.</p></div>`
      : `<form method="post" class="offer"><input type="hidden" name="name" value="${esc(o.name)}"><p><b>${esc(o.name)}</b> ${o.name === NO_OFFER ? "no smaller step: time with you only" : `${esc(money(o.amount, o.currency))}, never under ${esc(money(o.floor, o.currency))}`}${o.validUntil ? `, until ${esc(o.validUntil)}` : ""}${o.forObjections?.length ? `; answers ${esc(o.forObjections.join(", "))}` : ""}.</p><p><button>Approve</button></p></form>`,
  );
  return shell(
    "Approve an offer",
    `<h1>Offers waiting <em>for your yes.</em></h1>${quote ? `<p class="muted">Quote ${esc(quote.reference)}, valid until ${esc(quote.validUntil)}.</p>` : ""}${rows.join("") || `<p>No offer waits for this person. Nothing to approve.</p>`}<p class="muted">Once you approve an offer, your assistant may say it. Signed in as ${esc(me.name)}.</p>`,
  );
}
