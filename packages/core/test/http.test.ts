import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createKey, createWorkspace, issueOpenTicket, putAsset, redeemLoginLink, redeemOpenTicket, Store } from "@gtmsync/db";
import { testDb } from "@gtmsync/db/testing";
import { PRODUCT } from "@gtmsync/rules/product";
import { loadInstance } from "../src/config.ts";
import { handle, screen } from "../src/http/app.ts";
import { embeddedSession, readOnlySession } from "../src/http/settings.ts";
import { configOf } from "../src/config.ts";
import { handleOf, nameOf, ownerKeyOf, sumWords } from "../src/view/board.ts";
import { textWithoutIds } from "../src/view/words.ts";
import { account, NOW } from "./connectors/book.ts";

// The product over HTTP, on a workspace made from the example instance (instances/example/): the keys, the views, the
// page, the photos, the tools, and an assistant signing a member in by itself (OAuth 2.1, PKCE, registration).
process.env.SECRETS_KEY = "test";
const AT = "https://book.example.com";
const INSTANCE = join(import.meta.dirname, "..", "..", "..", "instances", "example");

async function hosted({ empty = false } = {}) {
  const d = await testDb();
  const slug = `t-${randomBytes(6).toString("hex")}`;
  const inst = loadInstance(INSTANCE, slug);
  const id = await createWorkspace(d, { ...inst, config: { ...inst.config, sources: [] } });
  for (const a of inst.assets) await putAsset(d, id, a.path, a.type, a.bytes);
  const store = new Store(d, id);
  if (!empty) await store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("a1"), account("a2"), account("a3", { signals: [{ kind: "checkout_opened", source: "product", at: "2026-12-02T08:00:00Z" }] })] }, NOW.toISOString());
  const [own, look] = [await createKey(d, id, "alexandre", "personal"), await createKey(d, id, null, "read")];
  const call = (path: string, init: RequestInit & { key?: string } = {}) => handle(new Request(`${AT}${path}`, { ...init, headers: { ...(init.key ? { authorization: `Bearer ${init.key}` } : {}), ...init.headers } }), d);
  const rpc = (key: string, name: string, args: unknown) => call("/mcp", { method: "POST", key, headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  return { d, id, slug, store, own, look, call, rpc, cfg: configOf({ config: inst.config as Record<string, unknown>, members: inst.members }) };
}

describe("over HTTP", () => {
  it("opens a browser with a ticket, once, for reading only: the key never rides in an address", async () => {
    const { call, own, look, d } = await hosted();
    assert.equal((await call("/open/ticket", { method: "POST" })).status, 401);
    const mint = async (key: string) => ((await (await call("/open/ticket", { method: "POST", key })).json()) as { ticket: string; expiresIn: number }).ticket;
    // Whatever key asked, a member's too, the session only reads.
    const top = await call(`/open?ticket=${await mint(own)}&next=${encodeURIComponent("/pipeline?p=x")}`);
    assert.deepEqual([top.status, top.headers.get("location")], [303, "/pipeline?p=x"]);
    assert.match(top.headers.get("set-cookie")!, /_session=[^;]+; HttpOnly; Secure; SameSite=Lax/);
    const session = top.headers.get("set-cookie")!.split(";")[0]!;
    assert.equal((await call("/view/board", { headers: { cookie: session } })).status, 200);
    assert.equal(readOnlySession(session), true);
    // Once: the same ticket again, a forged one, a late one, and a sign-in link's door all open nothing.
    const ticket = await mint(look);
    const framed = await call(`/open?ticket=${ticket}&next=/pipeline&embed=1`);
    assert.match(framed.headers.get("set-cookie")!, /_session_embed=[^;]+; HttpOnly; Secure; SameSite=None; Partitioned; Path=\/; Max-Age=28800/);
    const embed = framed.headers.get("set-cookie")!.split(";")[0]!;
    assert.deepEqual([(await call("/view/board", { headers: { cookie: embed } })).status, embeddedSession(embed), readOnlySession(embed), embeddedSession(session)], [200, true, true, false]);
    assert.equal((await call(`/open?ticket=${ticket}&next=/pipeline`)).status, 410);
    assert.equal((await call(`/open?ticket=bt_${"0".repeat(48)}&next=/pipeline`)).status, 410);
    assert.equal(await redeemOpenTicket(d, await issueOpenTicket(d, "w", Date.now() - 61_000)), null);
    assert.equal(await redeemLoginLink(d, (await mint(look)).replace(/^bt_/, "bl_")), null);
    assert.equal((await call(`/open?ticket=${await mint(look)}&next=/pipeline`, { method: "HEAD" })).headers.get("set-cookie"), null, "a preview that only asks for the head uses nothing");
  });

  it("serves the views and the page to a read key, and keeps the tools for a member's", async () => {
    const { d, call, rpc, own, look } = await hosted();
    assert.equal((await call("/view/board")).status, 401);
    assert.equal((await call("/view/board", { key: "bk_" + "0".repeat(40) })).status, 401);
    const board = await call("/view/board?owner=ben", { key: look });
    assert.equal(board.status, 200);
    assert.equal(((await board.json()) as { strip: unknown[] }).strip.length, 7);
    assert.equal(((await (await call("/view/person/shop%3Aa3", { key: look })).json()) as { header: { name: string } }).header.name, "Person a3");
    assert.equal(((await (await call("/view/person?p=shop:a3", { key: look })).json()) as { header: { name: string } }).header.name, "Person a3");
    assert.equal((await call("/view/person?p=u:nobody", { key: look })).status, 404);
    assert.equal((await call("/view/support")).status, 401);
    const { at: _at, ...support } = (await (await call("/view/support", { key: look })).json()) as Record<string, unknown>;
    assert.deepEqual(support, { timezone: support.timezone, waitingOnUs: 0, waitingOnThem: 0, decide: [], list: [], unverified: [] });
    // The two tabs are Next pages drawing `screen`: who looks is the browser's cookie.
    const login = await call(`/open?token=${look}&next=${encodeURIComponent("/pipeline?e=signup")}`);
    assert.deepEqual([login.status, login.headers.get("location")], [303, "/pipeline?e=signup"], "a key in the address becomes the session and leaves the address");
    const cookie = login.headers.get("set-cookie")!.split(";")[0]!;
    assert.match(login.headers.get("set-cookie")!, /_session=[^;]+; HttpOnly; Secure; SameSite=Lax/);
    const tab = await screen("support", new URLSearchParams("p=shop:a3"), cookie, d);
    assert.ok("tab" in tab && tab.tab === "support" && tab.person?.header.name === "Person a3" && tab.support.list.length === 0, "the Support tab and the open person");
    const page = await screen("pipeline", new URLSearchParams("p=shop:a3&e=signup"), cookie, d);
    assert.ok("tab" in page && page.tab === "pipeline" && page.person?.header.name === "Person a3" && page.q.e === "signup" && Array.isArray(page.board.columns) && Object.values(page.rows).some((r) => r.name === "Person a3"), "the board, what the list knows of its people, and the open person");
    const people = await screen("people", new URLSearchParams("q=a3"), cookie, d);
    assert.ok("tab" in people && people.tab === "people" && people.book.rows.some((r) => r.name === "Person a3"), "the list of everyone is its own page");
    // THE CONTRACT ANOTHER PRODUCT'S ADMIN READS (`/view/board`, `/view/person` with a read key): every field it draws
    // keeps its name and its kind. A field may be added; one renamed or dropped here breaks that admin's pipeline page.
    const has = (o: unknown, keys: string[], what: string) => assert.deepEqual(keys.filter((k) => !(k in (o as object))), [], `${what} keeps its fields`);
    const b = (await (await call("/view/board", { key: look })).json()) as Record<string, any>;
    has(b, ["at", "strip", "columns", "queue", "won", "lost", "counts", "entrances", "owners", "found"], "the board");
    has(b.counts, ["everybody", "dueToday", "overdue", "noNext", "moved", "churnRisk", "toRepair"], "the board's counts");
    has(b.strip[0], ["column", "title", "rule", "count"], "a strip cell");
    has(b.columns[0], ["id", "title", "count", "shown", "rest"], "a column");
    for (const end of [b.won, b.lost]) has(end, ["title", "count", "shown", "rest"], "an end");
    const cards = (b.columns as { shown: Record<string, unknown>[] }[]).flatMap((col) => col.shown);
    for (const card of cards) has(card, ["key", "name", "sub", "score", "amount", "proposal", "why", "last", "next", "owner", "moved", "churnRisk", "stage", "top", "later"], "a card");
    for (const card of cards) assert.equal(typeof card.score, "number");
    const one = (await (await call("/view/person?p=shop:a3", { key: look })).json()) as Record<string, any>;
    has(one, ["key", "at", "header", "heldOut", "proposal", "next", "brief", "score", "timeline", "money", "usage", "links", "product", "support"], "a person");
    has(one.header, ["name", "sub", "about", "phone", "country", "email", "linkedinUrl", "site"], "a person's header");
    has(one.score, ["total", "max", "why", "deadline", "parts"], "a person's score");
    for (const part of one.score.parts) has(part, ["label", "points"], "a score's part");
    for (const line of one.timeline) has(line, ["at", "kind", "title", "from"], "a timeline line");
    assert.deepEqual(await screen("support", new URLSearchParams(), null, d), { redirect: "/login?next=%2Fsupport" });
    assert.deepEqual(await screen("pipeline", new URLSearchParams("e=signup"), null, d), { redirect: "/login?next=%2Fpipeline%3Fe%3Dsignup" });
    assert.deepEqual(await screen("pipeline", new URLSearchParams(`token=${look}&e=signup`), null, d), { redirect: `/open?token=${look}&next=%2Fpipeline%3Fe%3Dsignup` });
    assert.deepEqual(await screen("pipeline", new URLSearchParams(), `${cookie}x`, d), { redirect: "/login?next=%2Fpipeline" }, "a cookie that was touched is nobody");
    assert.equal((await call("/")).headers.get("location"), "/pipeline");
    assert.match(await (await call("/login")).text(), /<link rel="icon" href="\/icon\.svg"/, "the page names its icon: no request for /favicon.ico");
    const typed = await call("/login", { method: "POST", body: new URLSearchParams({ key: own, next: "/pipeline?e=cold" }) });
    assert.deepEqual([typed.status, typed.headers.get("location")], [303, "/pipeline?e=cold"]);
    assert.equal((await call("/login", { method: "POST", body: new URLSearchParams({ key: "nope" }) })).status, 401);

    // The tools: a member's key only. A read key is refused, a cookie never writes, nobody is told where to sign in.
    assert.equal((await rpc(look, "supacrm_ask", {})).status, 403);
    assert.equal((await call("/mcp", { method: "POST", headers: { cookie: typed.headers.get("set-cookie")!.split(";")[0]! } })).status, 401, "a cookie never writes");
    const nobody = await call("/mcp", { method: "POST" });
    assert.match(nobody.headers.get("www-authenticate")!, /resource_metadata="https:\/\/book\.example\.com\/\.well-known\/oauth-protected-resource"/);
    const wrote = await rpc(own, "supacrm_log", { person: "a1@acme.fr", next: { channel: "call", due: "2026-12-04", what: "Call" } });
    assert.equal(((await wrote.json()) as { result: { isError?: boolean } }).result.isError, undefined);
    const todo = JSON.parse(((await (await rpc(own, "supacrm_ask", {})).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text) as { todo: { who: string; next: { owner: string } }[] };
    assert.equal(todo.todo.find((t) => t.who.includes("Person a1"))!.next.owner, "alexandre", "the line is signed with the key's member");
    assert.deepEqual(Object.keys(((await (await call("/view/last-touches", { key: look })).json()) as { accounts: object }).accounts), []);

    // THE ACTIVITY: every line that landed, newest first, by tool, by who spoke and by person; and the list of everyone.
    type Lines = { total: number; theirs: number; found: number; ways: { way: string; count: number }[]; lines: { name: string; theirs: boolean; key: string }[] };
    assert.equal((await call("/view/activity")).status, 401);
    assert.equal(((await (await call("/view/activity", { key: look })).json()) as Lines).total, 0, "a reminder is not something that happened");
    // The names installs made before the rename still call: answered, never listed, and a person's words are left alone.
    const old = (await (await rpc(own, "gtmsync_ask", { person: "a1@acme.fr" })).json()) as { result: { isError?: boolean; content: { text: string }[] } };
    assert.equal(old.result.isError, undefined);
    assert.match(old.result.content[0]!.text, /a1@acme\.fr/);
    assert.equal(PRODUCT.current(`{"name":"gtmsync_log","arguments":{"note":"she said \\"name\\": \\"gtmsync_ask\\" and gtmsync_log"}}`), `{"name":"supacrm_log","arguments":{"note":"she said \\"name\\": \\"gtmsync_ask\\" and gtmsync_log"}}`);
    const said = await rpc(own, "supacrm_log", { person: "a1@acme.fr", done: { channel: "email", outcome: "replied", note: "Yes, send it over." } });
    assert.equal(((await said.json()) as { result: { isError?: boolean } }).result.isError, undefined);
    const lines = (await (await call("/view/activity", { key: look })).json()) as Lines;
    assert.deepEqual([lines.total, lines.theirs, lines.found, lines.lines[0]!.name, lines.lines[0]!.theirs], [1, 1, 1, "Person a1", true]);
    assert.equal(lines.ways.length, 1);
    assert.equal(((await (await call(`/view/activity?way=${lines.ways[0]!.way}&theirs=1&q=a1`, { key: look })).json()) as Lines).found, 1);
    for (const none of ["way=nothing", "q=a2"]) assert.deepEqual(await (async (v: Lines) => [v.total, v.found])((await (await call(`/view/activity?${none}`, { key: look })).json()) as Lines), [1, 0], none);
    const feed = await screen("activity", new URLSearchParams(`p=${lines.lines[0]!.key}`), cookie, d);
    assert.ok("tab" in feed && feed.tab === "activity" && feed.activity.lines.length === 1 && feed.person?.header.name === "Person a1", "the Activity page and the open person");
    assert.equal(((await (await call("/view/people?q=a3", { key: look })).json()) as { rows: { name: string }[] }).rows[0]!.name, "Person a3");
    for (const col of [...(b.columns as { sum: unknown }[]), b.won as { sum: unknown }]) assert.ok(col.sum === null || typeof col.sum === "string", "a stage says what is on its table, or null");
    assert.equal(sumWords([{ currency: "EUR", amount: 1440 }, { currency: "USD", amount: 38400 }, { currency: "EUR", amount: 60 }, { currency: "USD", amount: 0 }]), "$38,400 · €1,500");
    assert.equal(sumWords([]), null);
    // A page draws no tool's own id, and a name stored in capitals reads as a name.
    assert.equal(textWithoutIds("One follow-up in thread 1a23c6a45eb23b71 if no answer (thread 1a23c6a45eb23b71), send the draft r-110077712345 today"), "One follow-up if no answer, send the draft today");
    assert.equal(textWithoutIds("Check Gmail thread 1a23c6a2d886b46f for his answer."), "Check Gmail for his answer.");
    assert.equal(nameOf({ name: null, email: "marie.dupont@atelier.example" }), "Marie Dupont");
    assert.equal(nameOf({ name: "hello@atelier.example", email: "hello@atelier.example", company: "Atelier Onze" }), "Atelier Onze");
    assert.equal(nameOf({ name: null, email: "j.smith42@atelier.example" }), "j.smith42@atelier.example");
    assert.equal(textWithoutIds("Setting up for Klose (thread 1a23c6a45eb23b71, message 1a23c6a45eb23b72)"), "Setting up for Klose");
    assert.equal(textWithoutIds("Booked a call on 7 Dec (Booked 2026-12-08 11:30 Europe/Paris with Alex (outreach, cal.com booking 8EDown3mkSTX1G7KFbofV6))"), "Booked a call on 7 Dec (Booked 8 Dec, 11:30 with Alex (outreach))");
    assert.equal(textWithoutIds("2026-12-08T11:30:00.000Z"), "2026-12-08T11:30:00.000Z", "a date field is left as it is");
    assert.equal(textWithoutIds("Call at 12:00 about the thread of 2026, 40 messages"), "Call at 12:00 about the thread of 2026, 40 messages");
    assert.equal(nameOf({ name: "Thomas LURME", email: null }), "Thomas Lurme");
    assert.equal(nameOf({ name: "AJ Li", email: null }), "AJ Li");

    // A WORKSPACE THAT READS NO PRODUCT speaks plainly: New, Proposal, no word about an account nobody has; and a yes wins.
    const plain = await hosted({ empty: true });
    type Plain = { product: boolean; columns: { id: string; title: string; count: number; shown: { name: string; stage: string; movedFrom: string | null }[] }[]; won: { count: number; sum: string | null; shown: { name: string; amount: string | null }[] }; entrances: { title: string }[] };
    const log = async (args: unknown) => assert.equal(((await (await plain.rpc(plain.own, "supacrm_log", args)).json()) as { result: { isError?: boolean } }).result.isError, undefined);
    await log({ lead: { name: "Jane Doe", email: "jane@example.org" }, done: { channel: "email", outcome: "proposed", proposal: { amount: 900, currency: "CHF", per: "once", scope: "A year for the team." }, at: "2026-12-01T09:00:00Z" } });
    await log({ lead: { name: "John Roe", email: "john@example.org" }, done: { channel: "email", outcome: "sent", note: "Hello John." } });
    const open = (await (await plain.call("/view/board", { key: plain.look })).json()) as Plain;
    assert.deepEqual([open.product, open.columns.map((c) => c.title), open.entrances.map((e) => e.title)], [false, ["New", "Contacted", "In conversation", "Meeting", "Proposal"], ["Signed up", "Customers", "Leads"]]);
    assert.deepEqual(open.columns.flatMap((c) => c.shown.map((x) => [c.id, x.name, x.stage])), [["contacted", "John Roe", ""], ["trial", "Jane Doe", ""]]);
    await log({ person: "jane@example.org", done: { channel: "email", outcome: "accepted", note: "Yes, go ahead." } });
    const won = (await (await plain.call("/view/board", { key: plain.look })).json()) as Plain;
    assert.deepEqual([won.won.count, won.won.sum?.replace(/\s/g, " "), won.won.shown[0]!.name, won.won.shown[0]!.amount, won.columns.find((c) => c.id === "trial")!.count], [1, "CHF 900", "Jane Doe", "CHF 900", 0]);
    // An address names a member by first name; a month's money is never added to money paid once.
    const team = [{ key: "alexandre", name: "Alex Founder", emails: [] }, { key: "ben", name: "Ben Second", emails: [] }, { key: "b2", name: "Ben Third", emails: [] }];
    assert.deepEqual(["alex", "alexandre", "ben", "b2", "nobody", null].map((said) => ownerKeyOf(team, said)), ["alexandre", "alexandre", "ben", "b2", "nobody", null]);
    assert.deepEqual(team.map((o) => handleOf(team, o)), ["alex", "ben", "b2"]);
    assert.equal(sumWords([{ currency: "EUR", amount: 500, per: "month" }, { currency: "EUR", amount: 900, per: "once" }, { currency: "USD", amount: 40, per: "month" }])?.replace(/\s/g, " "), "€500/mo · $40/mo · €900");
    assert.equal(b.product, true, "a book that holds accounts keeps the product's words");
    assert.equal(b.columns[0].title, "To contact");
  });

  it("an old address of one person opens them on the board; an unknown one is a search, never a dead end", async () => {
    const { call, look, store } = await hosted();
    const cookie = (await call(`/open?token=${look}&next=/pipeline`)).headers.get("set-cookie")!.split(";")[0]!;
    const page = (path: string, signedIn = true) => call(path, { headers: { accept: "text/html", ...(signedIn ? { cookie } : {}) } });
    const key = (await store.findPerson("shop:a3"))!;
    const there = `/pipeline?p=${encodeURIComponent(key)}`;
    // The product's own id (what its pages and emails link with), the key, an email: every shape, one person.
    for (const path of ["/leads/a3", "/lead/a3/", "/person/a3", "/p/a3", "/people/a3", "/customers/a3", `/leads/${encodeURIComponent(key)}`, "/person/a3%40acme.fr", "/p/A3%40ACME.fr"]) {
      const res = await page(path);
      assert.deepEqual([res.status, res.headers.get("location")], [303, there], path);
    }
    // Signed out: the sign-in first, then back to the same address.
    const out = await page("/leads/a3", false);
    assert.deepEqual([out.status, out.headers.get("location")], [303, `/login?next=${encodeURIComponent("/leads/a3")}`]);
    // Nobody by that id: the 404 with the search filled in and the way back, and no line under the card.
    const none = await page("/leads/zz%22nobody");
    const html = await none.text();
    assert.equal(none.status, 404);
    assert.match(html, /<form method="get" action="\/people" role="search">/);
    assert.match(html, /name="q" value="zz&quot;nobody"/);
    assert.match(html, /href="\/pipeline"/);
    assert.doesNotMatch(html, /Privacy|never writes/);
    // Any other lost address: the same page, the search empty. A script is answered in JSON as before.
    assert.match(await (await page("/no/such/page")).text(), /name="q" value=""/);
    assert.deepEqual([(await call("/leads/a3", { key: look })).status, (await call("/leads/a3", { key: look })).headers.get("location")], [404, null]);
  });

  it("serves a workspace's photos to anybody, its health to its keys, and nothing of another workspace", async () => {
    const a = await hosted();
    const b = await hosted();
    const photo = await a.call(`/static/${a.slug}/team/ben-avatar.webp`);
    assert.deepEqual([photo.status, photo.headers.get("content-type")], [200, "image/webp"], "a photo needs no key: an admin of another origin loads it");
    assert.equal((await a.call(`/static/${a.slug}/..%2Fconfig.json`)).status, 404);
    assert.equal((await a.call(`/static/${a.slug}/team/nobody.webp`)).status, 404);
    const up = await a.call("/health");
    const said = (await up.json()) as { status: string; checks: object };
    assert.deepEqual([up.status, said.status, said.checks], [200, "up", { db: true, schema: true, redis: null, mail: null }], "without a key, only whether it can serve: the database, its schema, and no Redis or mail here");
    assert.ok("sources" in ((await (await a.call("/health", { key: a.own })).json()) as object));

    await b.store.saveFeed({ source: "shop", readAt: NOW.toISOString(), people: [account("only-b")] }, NOW.toISOString());
    assert.equal((await a.call("/view/person?p=shop:only-b", { key: a.own })).status, 404, "a's key never reads b's person");
    assert.equal((await b.call("/view/person?p=shop:only-b", { key: b.look })).status, 200);
    const sql = JSON.parse(((await (await a.rpc(a.own, "supacrm_ask", { sql: "SELECT count(*) AS n FROM person" })).json()) as { result: { content: { text: string }[] } }).result.content[0]!.text) as { rows: { n: number }[] };
    assert.equal(sql.rows[0]!.n, 3, "the assistant's own SELECT counts its workspace alone");
  });

  it("keeps a person's photo as a file of the workspace under a name nobody can guess, shows it, and drops it on `none`", async () => {
    const { call, rpc, own, look, slug } = await hosted();
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("an invented picture")]);
    const refused = async (avatar: string) => ((await (await rpc(own, "supacrm_log", { person: "shop:a3", facts: { avatar, source: "their profile page" } })).json()) as { result: { isError?: boolean } }).result.isError === true;
    assert.equal(await refused("https://media.example/photo.jpg"), true, "the address of an image elsewhere is refused: it expires");
    assert.equal(await refused(`data:image/png;base64,${jpeg.toString("base64")}`), true, "the bytes are not the image the address says");
    const header = async () => ((await (await call("/view/person?p=shop:a3", { key: look })).json()) as { header: { avatar: string | null } }).header;
    assert.equal((await header()).avatar, null, "a refused photo wrote nothing");
    assert.equal(await refused(`data:image/jpeg;base64,${jpeg.toString("base64")}`), false);
    const at = new URL((await header()).avatar!, AT).pathname;
    assert.match(at, new RegExp(`^/static/${slug}/people/[0-9a-f]{32}\\.jpeg$`));
    const file = await call(at);
    assert.deepEqual([file.status, file.headers.get("content-type"), Buffer.from(await file.arrayBuffer()).equals(jpeg)], [200, "image/jpeg", true]);
    const board = (await (await call("/view/board", { key: look })).json()) as { columns: { shown: { name: string; avatar: string | null }[] }[] };
    assert.deepEqual(board.columns.flatMap((c) => c.shown).filter((c) => c.avatar).map((c) => [c.name, new URL(c.avatar!, AT).pathname]), [["Person a3", at]], "their card carries it, nobody else's does");
    assert.equal(await refused("none"), false);
    assert.equal((await header()).avatar, null, "a profile that shows no photo");
    assert.equal((await call(at)).status, 404, "the file went with it");
  });

  it("signs an assistant in by itself: registration, consent, a code with PKCE, tokens, refresh, revoke", async () => {
    const { call, own, look } = await hosted();
    const meta = (await (await call("/.well-known/oauth-authorization-server")).json()) as { registration_endpoint: string; code_challenge_methods_supported: string[] };
    assert.deepEqual([meta.registration_endpoint, meta.code_challenge_methods_supported], [`${AT}/oauth/register`, ["S256"]]);
    const client = (await (await call("/oauth/register", { method: "POST", body: JSON.stringify({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }) })).json()) as { client_id: string };
    const verifier = randomBytes(32).toString("base64url");
    const ask = { response_type: "code", client_id: client.client_id, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", state: "s1", resource: `${AT}/mcp` };
    const page = await call(`/oauth/authorize?${new URLSearchParams(ask)}`);
    assert.ok((await page.text()).includes("Give Claude <em style=\"display:inline-block\">a memory for people.</em>"));
    const answer = (key: string) => call("/oauth/authorize/answer", { method: "POST", body: new URLSearchParams({ ...ask, key, answer: "allow" }) });
    assert.match((await answer(look)).headers.get("location")!, /\/oauth\/authorize\?.*error=key/, "a read key allows nothing");
    const back = new URL((await answer(own)).headers.get("location")!);
    assert.deepEqual([back.origin, back.searchParams.get("state")], ["https://claude.ai", "s1"]);
    const trade = (body: Record<string, string>) => call("/oauth/token", { method: "POST", body: new URLSearchParams({ client_id: client.client_id, ...body }) });
    const code = { grant_type: "authorization_code", code: back.searchParams.get("code")!, redirect_uri: ask.redirect_uri };
    assert.equal((await trade({ ...code, code_verifier: randomBytes(32).toString("base64url") })).status, 400, "another verifier gets nothing, and the code is spent");
    const again = new URL((await answer(own)).headers.get("location")!);
    const tokens = (await (await trade({ ...code, code: again.searchParams.get("code")!, code_verifier: verifier })).json()) as { access_token: string; refresh_token: string };
    const mcp = (token: string) => call("/mcp", { method: "POST", key: token, headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
    assert.deepEqual(((await (await mcp(tokens.access_token)).json()) as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name), ["supacrm_ask", "supacrm_log"]);
    const fresh = (await (await trade({ grant_type: "refresh_token", refresh_token: tokens.refresh_token })).json()) as { access_token: string; refresh_token: string };
    assert.equal((await trade({ grant_type: "refresh_token", refresh_token: tokens.refresh_token })).status, 400, "a refresh token is traded once");
    assert.equal((await mcp(fresh.access_token)).status, 200);
    await call("/oauth/revoke", { method: "POST", body: new URLSearchParams({ client_id: client.client_id, token: fresh.refresh_token }) });
    assert.equal((await mcp(fresh.access_token)).status, 401, "revoked: the connector stops at once");
  });
});

describe("Redis is production's", () => {
  it("a test never reaches it, even when the shell holds its address: no shared counter, no kept board", async () => {
    const { allowed, redis } = await import("../src/http/redis.ts");
    const before = { url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN };
    process.env.KV_REST_API_URL = "http://127.0.0.1:9/never";
    process.env.KV_REST_API_TOKEN = "x";
    try {
      assert.equal(await redis("INCR", "rate:test"), null);
      assert.equal(await allowed("sign-in", "1.2.3.4", 0), true);
    } finally {
      if (before.url === undefined) delete process.env.KV_REST_API_URL; else process.env.KV_REST_API_URL = before.url;
      if (before.token === undefined) delete process.env.KV_REST_API_TOKEN; else process.env.KV_REST_API_TOKEN = before.token;
    }
  });
});
