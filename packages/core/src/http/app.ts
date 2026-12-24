/**
 * THE PRODUCT OVER HTTP, as one function from a Request to a Response (the Next app's one route calls it; the tests
 * call it directly).
 *
 *   POST /mcp                       the two tools (Streamable HTTP, stateless): a member's personal key or an OAuth token
 *   /.well-known/oauth-*, /oauth/*  how an assistant signs a member in by itself (`oauth.ts`)
 *   GET /view/board, /view/support, /view/people(.csv), /view/lists(.csv), /view/activity, /view/person     the view models: a member, or a workspace's read key
 *   GET /, /open                    to the board (`/pipeline`, a Next page that draws `screen`); `/open?token=` makes a read key the session first
 *   /login, /login/*, POST /sign-out   a browser's session: Continue with Google, or a key typed once (`login.ts`)
 *   GET /health                     up or down (503): the database, its schema against this code, Redis, the mail's settings (`watch.ts`); with a key, the workspace's whole health document
 *   GET /static/<workspace>/<path>  a workspace's own small images (the members' photos; a person's, under a name nobody can guess), public
 *   GET /jobs/sync                  the clock (Vercel Cron): one message a workspace on the queue
 *   POST /jobs/sync/<workspace>     one workspace's pass: every source, then its team's channel
 *   GET /jobs/watch, /jobs/digest   the operator's clocks (`watch.ts`): what this app watches from outside, and yesterday's errors in one letter
 *   POST /in/<workspace>/any/<channel>   any tool pushes any JSON, proved by the door's key and read with the door's mapping (`book/any.ts`)
 *   POST /in/<workspace>/<source>   a source pushes (a source with `webhook: true`): a recorder its calls (`calls`; its secret as the bearer), a LinkedIn account its events (`linkedin`, signed with its secret), cal.com its bookings (`calcom`, signed), Instantly its replies (`instantly`; its secret as the bearer)
 *
 * WHO CALLS (`callerOf`): `Authorization: Bearer` with a personal key (`bk_`), a read key (`br_`) or an OAuth access
 * token (`ba_`); a browser has its session cookie, for reading only (a cookie never reaches the tools). A read key
 * and a browser signed in with one read the views and the board, never the tools. Whoever calls, the `Store` is made
 * for their workspace and nothing else is reachable from it.
 */
import { createHmac } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { asset, db, grantStands, issueOpenTicket, mcpSeen, redeemOpenTicket, secrets, seenOnMcp, Store, verifyAccessToken, verifyKey, workspace, workspaceIds } from "@gtmsync/db";
import type { Caller, Db, RecordRow, Workspace } from "@gtmsync/db";
import { pushedCall, upmeetCall } from "../connectors/calls.ts";
import { calcomPush, calSigned } from "../connectors/calcom.ts";
import { readDetail } from "../connectors/feed.ts";
import { filterOf, instantlyPush, ownerOfMailbox } from "../connectors/instantly.ts";
import { chatwootSigned, same, signedBy } from "../connectors/signed.ts";
import { wordsOf } from "../connectors/types.ts";
import type { PushedCall } from "../connectors/calls.ts";
import { PRODUCT } from "@gtmsync/rules/product";
import { personPath } from "@gtmsync/rules";
import { takePush } from "../book/push.ts";
import { doorKey, doorsSecret, settleStrangers, takeAny, vendorSecretName } from "../book/any.ts";
import { accountFeedOf } from "../book/detail.ts";
import { DOOR_NAME, parseJson } from "../connectors/any.ts";
import { presetOf } from "../connectors/presets.ts";
import { takeCalls } from "../book/calls.ts";
import { sync } from "../book/sync.ts";
import { configOf, notifyOn } from "../config.ts";
import type { Config } from "../config.ts";
import { buildServer } from "../mcp/server.ts";
import { alert, alertStale, health } from "../notify/health.ts";
import { notify, webhookPost } from "../notify/notify.ts";
import { failed } from "./errors.ts";
import { digest, up, watch } from "./watch.ts";
import { boardQuery, boardView } from "../view/board.ts";
import { readBook } from "../book/people.ts";
import { findOnLists, listStrip, listsCsv, listsQuery, listsView } from "../view/lists.ts";
import type { ListStrip, ListsQuery, ListsView } from "../view/lists.ts";
import { personasView } from "../view/personas.ts";
import type { PersonasView } from "../view/personas.ts";
import { bookCsv, bookQuery, bookRows, bookView } from "../view/book.ts";
import { todayView } from "../view/today.ts";
import type { TodayView } from "../view/today.ts";
import { activityQuery, activityView } from "../view/activity.ts";
import type { ActivityQuery, ActivityView } from "../view/activity.ts";
import type { BookQuery, BookRow, BookView } from "../view/book.ts";
import type { BoardView } from "../view/board.ts";
import { personView } from "../view/person.ts";
import type { FeedDetail, PersonView, ProductLines } from "../view/person.ts";
import { supportView } from "../view/support.ts";
import type { SupportView } from "../view/support.ts";
import type { PageQuery } from "../web/page.ts";
import { challenge, CORS, json, oauth, originOf, resourceOf } from "./oauth.ts";
import { allowed, lastGood, redis, touched } from "./redis.ts";
import { DOOR_CALLS, ipOf, loginAt, login, localPath } from "./login.ts";
import { BLIND, esc, shell } from "./pages.ts";
import { askedOrigin, cookiesOver, embedCookie, sessionCookie, sessionOf, sessionOfCookie } from "./session.ts";
import { approve } from "./approve.ts";
import { measure, mcpClientOf } from "./measure.ts";

/** How long a panel waits for the product's own lines before it is drawn without them. */
const DETAIL_MS = 1200;
/** How long the last good detail of an account is kept, to stand in when its feed is late. */
const DETAIL_KEPT_S = 7 * 86_400;
/** How long a board computed for one revision of the book is served as is (its "late" and "due today" move with the clock). */
const BOARD_FRESH_S = 120;
/** Calls a minute one caller may make on the tools. */
const TOOL_CALLS = 120;
/** Calls a minute a whole workspace may make on the tools, whoever its members are. */
const WORKSPACE_CALLS = 600;

export type Ctx = { d: Db; store: Store; cfg: Config; who: Caller; slug: string; w: Workspace; env: () => Promise<Record<string, string>> };

const readOnly = () => json({ error: "read_only", message: "This is a read key: it reads the views and the board. The tools need a member's personal key (bk_…) or a sign-in." }, 403);
const denied = () => new Response(null, { status: 401, headers: { "www-authenticate": "Bearer" } });
/** Refused at a door, with why: whoever points a tool at an address reads the answer in that tool's delivery log. */
const shut = () => new Response(JSON.stringify({ error: "unauthorized", message: "This address needs its key, or the tool's own signature. Copy the whole address, key included, from the Channels page." }), { status: 401, headers: { "www-authenticate": "Bearer", "content-type": "application/json" } });
/** What a tool that signs the Standard Webhooks way sends beside the body. */
const signatureOf = (req: Request) => ({ id: req.headers.get("webhook-id"), timestamp: req.headers.get("webhook-timestamp"), signature: req.headers.get("webhook-signature") });
const bearerOf = (req: Request) => /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1] ?? null;

async function callerOf(d: Db, req: Request): Promise<Caller | null> {
  const token = bearerOf(req);
  if (!token) return null;
  if (!token.startsWith("ba_")) return verifyKey(d, token);
  const t = await verifyAccessToken(d, token);
  // A token is for this server's /mcp only (RFC 8707).
  return t?.resource === resourceOf(originOf(req)) ? t : null;
}

/** Who a caller is in their workspace, or null when the workspace or the member is gone. The one door to a book. */
export async function ctxOf(d: Db, who: Caller): Promise<Ctx | null> {
  const w = await workspace(d, who.workspace);
  if (!w || (who.member && !w.members.some((m) => m.key === who.member))) return null;
  // A session is a cookie nothing stores: one made from a key or an app's grant ends when that is taken back.
  if (who.from && !(await grantStands(d, w.id, who.from))) return null;
  let env: Promise<Record<string, string>> | undefined;
  return { d, who, w, slug: w.slug, store: new Store(d, w.id, who.member ?? null), cfg: configOf(w), env: () => (env ??= secrets(d, w.id)) };
}
/** The same for a browser's cookie header read outside a request (a Next page); null when it holds no session. */
export async function ctxOfCookie(d: Db, cookie: string | null): Promise<Ctx | null> {
  const who = sessionOfCookie(cookie);
  return who ? ctxOf(d, who) : null;
}

/**
 * The product's own lines about one person (docs/architecture.md, "The feed"), within `ms`. A feed that is late or fails never
 * holds the book's own answer: the last good detail stands in (`kept`), else the lines are said missing (`unread`).
 */
export async function productLines(key: string, read: () => Promise<FeedDetail | null>, ms = DETAIL_MS): Promise<ProductLines> {
  const late = Symbol("late");
  const got = await Promise.race([read().catch(() => late), sleep(ms, late, { ref: false })]);
  if (got !== late) {
    const detail = got as FeedDetail | null;
    if (detail) void redis("SET", key, JSON.stringify(detail), "EX", DETAIL_KEPT_S);
    return { detail, state: detail ? "read" : "none" };
  }
  const kept = await redis<string>("GET", key);
  return kept ? { detail: JSON.parse(kept) as FeedDetail, state: "kept" } : { detail: null, state: "unread" };
}

async function detailOf(c: Ctx, key: string, records: RecordRow[]): Promise<ProductLines> {
  const held = await accountFeedOf(c.store, c.cfg, key, records);
  if (!held) return { detail: null, state: "none" };
  const env = await c.env();
  return productLines(`detail:${c.store.workspace}:${held.account.source}:${held.account.source_id}`, () => readDetail(held.location, held.tokenEnv ? (env[held.tokenEnv] ?? null) : null, held.account.source_id));
}

/** A kept page is one member's: what another marked personal is not in theirs (`Store.viewer`). */
const readBy = (c: Ctx, name: string) => `${name}|${c.store.viewer ?? ""}`;
// The feed is asked while the book is read, not before it: the panel costs the slower of the two, never their sum.
async function readPerson(c: Ctx, ref: string, now: Date): Promise<PersonView | null> {
  const member = c.who.member;
  const [view, seen] = await Promise.all([personView(c.store, c.cfg, ref, now, (key, records) => detailOf(c, key, records)), member ? mcpSeen(c.d, c.store.workspace) : null]);
  return view && seen && !seen[member!] ? { ...view, unconnected: true } : view;
}
const readBoard = (c: Ctx, params: URLSearchParams, now: Date) => {
  const q = boardQuery(params);
  return lastGood(c.store.workspace, readBy(c, `board:4:${JSON.stringify(q)}`), BOARD_FRESH_S, () => boardView(c.store, c.cfg, q, now));
};
/** The board, and beside each person on it what the list knows of them (their ways, their last line, their photo): one read of the book. */
const readPipeline = (c: Ctx, params: URLSearchParams, now: Date) => {
  const q = boardQuery(params);
  return lastGood(c.store.workspace, readBy(c, `pipeline:2:${JSON.stringify(q)}`), BOARD_FRESH_S, async () => {
    const book = readBook(c.store, c.cfg, now);
    const board = await boardView(c.store, c.cfg, q, now, book);
    const lines = [...board.columns.flatMap((col) => [...col.shown, ...col.rest]), ...board.queue, ...[board.won, board.lost].flatMap((end) => [...end.shown, ...end.rest]), ...(board.found ?? [])];
    return { board, rows: await bookRows(c.store, c.cfg, now, new Set(lines.map((l) => l.key)), book) };
  });
};
const readBookList = (c: Ctx, q: BookQuery, now: Date) => lastGood(c.store.workspace, readBy(c, `book:2:${JSON.stringify(q)}`), BOARD_FRESH_S, () => bookView(c.store, c.cfg, q, now));
const readLists = (c: Ctx, q: ListsQuery, now: Date) => lastGood(c.store.workspace, readBy(c, `lists:6:${JSON.stringify(q)}`), BOARD_FRESH_S, () => listsView(c.store, c.cfg, q, now));
const readPersonas = (c: Ctx, id: string | null, now: Date) => lastGood(c.store.workspace, readBy(c, `personas:3:${id ?? ""}`), BOARD_FRESH_S, () => personasView(c.store, id, c.cfg.timezone));
const readSupport = (c: Ctx, now: Date) => lastGood(c.store.workspace, readBy(c, "support:4"), BOARD_FRESH_S, () => supportView(c.store, c.cfg, now));
const readToday = (c: Ctx, owner: string | null, now: Date) => lastGood(c.store.workspace, readBy(c, `today:1:${owner ?? ""}`), BOARD_FRESH_S, () => todayView(c.store, c.cfg, { owner }, now));
const readActivity = (c: Ctx, q: ActivityQuery, now: Date) => lastGood(c.store.workspace, readBy(c, `activity:3:${JSON.stringify(q)}`), BOARD_FRESH_S, () => activityView(c.store, c.cfg, q, now));

/**
 * What a tab of the product's own shows (the Next pages `/pipeline`, `/people` and `/support` draw it), for the browser whose
 * cookie this is: the board, the list of everyone or the support list, the open person (`?p=`), and the member looking. A visitor without
 * a session is sent to sign in; a key in the address (`?token=`) goes through `/open` (a read key only becomes the session).
 */
type Screen =
  | { redirect: string }
  | { tab: "pipeline"; board: BoardView; /** What the list knows of each person on the board, by key: a card's ring, logos and last line. */ rows: Record<string, BookRow>; person: PersonView | null; q: PageQuery; me: string | null }
  | { tab: "people"; book: BookView; /** A list, a campaign or a persona is held: the page links to them. */ lists: boolean; strip: ListStrip; /** Who a search finds on the lists but not in the book. */ onLists: Awaited<ReturnType<Store["listPeople"]>>; person: PersonView | null; p: string | null; /** The member looking, and whether they may change anything (a read key's browser may not). */ me: string | null }
  | { tab: "people/lists"; lists: ListsView; person: PersonView | null; p: string | null; me: string | null }
  | { tab: "people/personas"; personas: PersonasView; person: PersonView | null; p: string | null; me: string | null }
  | { tab: "support"; support: SupportView; person: PersonView | null; p: string | null; me: string | null }
  | { tab: "activity"; activity: ActivityView; person: PersonView | null; p: string | null; me: string | null }
  | { tab: "today"; today: TodayView; lists: ListStrip; person: PersonView | null; p: string | null; me: string | null; /** Whose list is shown, as the address says; null for everybody's. */ owner: string | null };
export async function screen(tab: "today" | "pipeline" | "people" | "people/lists" | "people/personas" | "support" | "activity", params: URLSearchParams, cookie: string | null, d: Db = db(), now = new Date()): Promise<Screen> {
  const rest = new URLSearchParams(params);
  const token = rest.get("token");
  rest.delete("token");
  const here = `/${tab}${rest.size ? `?${rest}` : ""}`;
  if (token) return { redirect: `/open?${new URLSearchParams({ token, next: here })}` };
  const c = await ctxOfCookie(d, cookie);
  if (!c) return { redirect: loginAt(here) };
  const p = params.get("p") || null;
  const person = p ? readPerson(c, p, now) : null;
  if (tab === "today") {
    const owner = params.get("owner");
    const [today, lists, open] = await Promise.all([readToday(c, owner, now), listStrip(c.store), person]);
    return { tab, today, lists, person: open, p, me: c.who.member, owner };
  }
  if (tab === "activity") {
    const [activity, open] = await Promise.all([readActivity(c, activityQuery(params), now), person]);
    return { tab, activity, person: open, p, me: c.who.member };
  }
  if (tab === "support") {
    const [support, open] = await Promise.all([readSupport(c, now), person]);
    return { tab, support, person: open, p, me: c.who.member };
  }
  if (tab === "people/lists") {
    const [lists, open] = await Promise.all([readLists(c, listsQuery(params), now), person]);
    return { tab, lists, person: open, p, me: c.who.member };
  }
  if (tab === "people/personas") {
    const [personas, open] = await Promise.all([readPersonas(c, params.get("id"), now), person]);
    return { tab, personas, person: open, p, me: c.who.member };
  }
  if (tab === "people") {
    const query = bookQuery(params);
    const [book, strip, cards, onLists, open] = await Promise.all([readBookList(c, query, now), listStrip(c.store), c.store.personas(), query.q ? c.store.listPeople(query.q, 20) : [], person]);
    return { tab, book, lists: strip.length > 0 || cards.length > 0, strip, onLists, person: open, p, me: c.who.member };
  }
  const q = { ...boardQuery(params), p };
  // The board by stage, and beside each card what the list knows of that person (their ways, their last line).
  const [{ board, rows }, open] = await Promise.all([readPipeline(c, params, now), person]);
  return { tab, board, rows, person: open, q, me: c.who.member };
}

async function views(c: Ctx, url: URL, now: Date): Promise<Response | null> {
  const path = url.pathname;
  if (path === "/view/board") return json(await readBoard(c, url.searchParams, now));
  if (path === "/view/support") return json(await readSupport(c, now));
  if (path === "/view/lists") return json(await readLists(c, listsQuery(url.searchParams), now));
  if (path === "/view/lists/find") return json(await findOnLists(c.store, url.searchParams.get("q")?.trim() ?? ""));
  if (path === "/view/lists.csv") {
    const csv = await listsCsv(c.store, listsQuery(url.searchParams), now, c.cfg.timezone);
    return csv === null ? json({ error: "no_list", message: "No list has this address." }, 404) : new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="list-${now.toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  }
  if (path === "/view/people") return json(await readBookList(c, bookQuery(url.searchParams), now));
  // The list as a file, with the address's own filters and order: everybody found, not the first page.
  if (path === "/view/people.csv") {
    const only = new Set((url.searchParams.get("keys") ?? "").split(",").filter(Boolean));
    const book = await bookView(c.store, c.cfg, bookQuery(url.searchParams), now, true);
    return new Response(bookCsv(only.size ? { ...book, rows: book.rows.filter((r) => only.has(r.key)) } : book), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="people-${now.toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  }
  if (path === "/view/activity") return json(await readActivity(c, activityQuery(url.searchParams), now));
  if (path === "/view/person" || path.startsWith("/view/person/")) {
    const ref = url.searchParams.get("p") ?? decoded(path.slice("/view/person/".length));
    const view = ref ? await readPerson(c, ref, now) : null;
    return view ? json(view) : json({ error: "nobody", message: "Nobody in the book has this key." }, 404);
  }
  return null;
}

/** `since`: when the request came in. The answer says where its time went (`server-timing`: sign-in, the gate, the tool). */
async function mcp(c: Ctx, req: Request, since: number): Promise<Response> {
  const signed = Date.now();
  // The workspace's secrets are read while the counters are: an allowed call waits for one round trip, not two.
  const [mine, ours, env] = await Promise.all([allowed("mcp", `${c.who.workspace}:${c.who.member}`, TOOL_CALLS), allowed("mcp", c.who.workspace, WORKSPACE_CALLS), c.env()]);
  if (!mine || !ours) return json({ jsonrpc: "2.0", error: { code: -32029, message: `more than ${mine ? `${WORKSPACE_CALLS} calls a minute for the workspace` : `${TOOL_CALLS} calls a minute`}: wait a minute` }, id: null }, 429, { ...CORS, "retry-after": String(61 - new Date().getSeconds()) });
  // Stateless: a server and a transport per request, the answer as JSON, no session and no stream (only POST reaches here).
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  // Settings says when each member's assistant last called (at most one write a minute).
  const [, first] = await Promise.all([buildServer(c.store, c.cfg, c.who.member!, () => new Date(), env).connect(transport), seenOnMcp(c.d, c.store.workspace, c.who.member!)]);
  const sent = await req.text();
  if (first) measure("first_mcp_call", { client: mcpClientOf(sent) });
  const gated = Date.now();
  const res = await transport.handleRequest(new Request(req.url, { method: "POST", headers: req.headers, body: sent }));
  res.headers.set("server-timing", `auth;dur=${signed - since}, gate;dur=${gated - signed}, tool;dur=${Date.now() - gated}`);
  // A write changes the book: what Redis kept of it is stale from now. A read costs one counter more; simpler than asking each tool.
  if (sent.includes(`"${PRODUCT.tool.log}"`)) await touched(c.store.workspace);
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}

/** One workspace's pass: every source, then the team's channel. */
export async function pass(d: Db, id: string, now = new Date()) {
  const c = await ctxOf(d, { workspace: id, member: null });
  if (!c) return { error: "no such workspace" };
  const env = await c.env();
  const report = await sync(c.store, c.cfg, now, env);
  // Somebody the pass let in may be who a door's stranger was.
  await settleStrangers(c.store, c.cfg, now).catch((err) => failed("strangers not settled", err));
  await touched(id);
  const post = webhookPost(c.cfg, env);
  const told = notifyOn(c.cfg) ? await notify(c.store, c.cfg, now, post).then(async (n) => ({ ...n, alerts: await alertStale(c.store, c.cfg, now, post) })).catch((err) => ({ error: String(err) })) : null;
  return { workspace: c.slug, ...report, ...(told ? { told } : {}) };
}

async function jobs(d: Db, req: Request, url: URL): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || bearerOf(req) !== secret) return new Response(null, { status: 401 });
  if (url.pathname === "/jobs/watch") return json(await watch());
  if (url.pathname === "/jobs/digest") return json(await digest());
  const one = /^\/jobs\/sync\/([^/]+)$/.exec(url.pathname)?.[1];
  if (one) return json(await pass(d, decodeURIComponent(one)));
  if (url.pathname !== "/jobs/sync") return json({ error: "not_found" }, 404);
  // The clock: one message a workspace on the queue (QStash calls each back, retries it alone, and a slow
  // workspace holds nobody up). Without a queue (a laptop), each in turn, here.
  const ids = await workspaceIds(d);
  const queue = process.env.QSTASH_TOKEN;
  if (!queue) {
    const out = [];
    for (const id of ids) out.push(await pass(d, id).catch((err) => ({ workspace: id, error: String(err) })));
    return json({ ran: out });
  }
  const origin = originOf(req);
  const sent = await Promise.all(
    ids.map(async (id) => {
      const res = await fetch(`${process.env.QSTASH_URL ?? "https://qstash.upstash.io"}/v2/publish/${origin}/jobs/sync/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { authorization: `Bearer ${queue}`, "upstash-forward-authorization": `Bearer ${secret}`, "upstash-retries": "2", "upstash-timeout": "300s" },
      });
      return { workspace: id, queued: res.ok };
    }),
  );
  return json({ queued: sent });
}

/** A request's body may be this big at a generic door, in bytes, and nested this deep: no tool's event comes near either. */
const ANY_BODY_MAX = 512_000;
/** A sign-in, consent or approval form, a client's registration: nothing near this. */
const FORM_BODY_MAX = 65_536;
/** A source's push may carry a batch of calls with their transcripts. */
const PUSH_BODY_MAX = 5_000_000;

/** A request's body as text, or null once it is over `max` bytes: a sender no one has checked yet is not held in memory. */
async function bodyWithin(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > max) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.byteLength;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** A part of a path as it was written, or null when its `%` escapes say nothing. */
function decoded(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}
const ANY_BODY_DEPTH = 64;

/** Whether a parsed body nests past `max` levels, walked without recursion (found live, 7 Dec: 20,000 levels were a 500 when kept). */
function nestsPast(body: unknown, max: number): boolean {
  const stack: [unknown, number][] = [[body, 1]];
  while (stack.length) {
    const [v, depth] = stack.pop()!;
    if (v === null || typeof v !== "object") continue;
    if (depth > max) return true;
    for (const child of Object.values(v)) stack.push([child, depth + 1]);
  }
  return false;
}

/** A session opened from a link: the address it leads to, and the cookie, neither cached nor sent on as a referrer. */
const opening = (location: string, cookie?: string) => new Response(null, { status: 303, headers: { location, ...(cookie ? { "set-cookie": cookie } : {}), "cache-control": "no-store", "referrer-policy": "no-referrer" } });

/**
 * A LINK NEVER SWAPS A SESSION BY ITSELF: anybody can make one to their own workspace and send it. Already signed in
 * to the same workspace, the session stays and the page opens; to another one, the person is asked, and `again` is what
 * their press sends back to `POST /open` (a ticket is spent once read, so it gets a new one).
 */
async function byLink(d: Db, req: Request, reader: Caller, next: string, cookie: () => string, again: () => [string, string] | Promise<[string, string]>): Promise<Response> {
  const here = sessionOf(req);
  if (!here || !(await ctxOf(d, here))) return opening(next, cookie());
  if (here.workspace === reader.workspace) return opening(next);
  const [name, value] = await again();
  const theirs = (await ctxOf(d, reader))?.w.name ?? "another workspace";
  return shell(
    "Open this link?",
    `<h1>You\u2019re already <em>signed in.</em></h1><p>This link opens ${esc(theirs)}, to read only. Nothing changes unless you say so.</p><form method="post" action="/open"><input type="hidden" name="${name}" value="${esc(value)}"><input type="hidden" name="next" value="${esc(next)}"><p><button>Open ${esc(theirs)}</button></p></form><p><a class="go" href="/today">Stay where I am</a></p>`,
    200,
    // `same-origin`, not `no-referrer`: a form posted under that one sends `Origin: null`.
    { "cache-control": "no-store", "referrer-policy": "same-origin" },
  );
}

/**
 * ANY TOOL'S PUSH (`POST /in/<workspace>/any/<channel>`): any JSON (or a form), proved by the door's key, which a tool
 * gives the way it can: in the address (`?key=`), as the bearer, as a basic password, in `X-Channel-Key` or Telegram's
 * `X-Telegram-Bot-Api-Secret-Token`, or by signing the body with it (`X-Signature-256`, the hex HMAC-SHA256). Two
 * tools ask to be answered before they send anything: Slack's `url_verification` gets its `challenge` back, Zoom's
 * `endpoint.url_validation` its token signed with the secret Zoom gave (kept by the workspace for that door). A tool
 * whose preset signs its calls (BeReach, Chatwoot) is proved by its own secret once the workspace saved it for that
 * door: from then on an unsigned or stale call is refused, whatever key it carries. What each event became is
 * the answer (`book/any.ts`).
 */
async function anyInbound(d: Db, req: Request, url: URL, w: Workspace, channel: string): Promise<Response> {
  const secret = DOOR_NAME.test(channel) ? await doorsSecret(d, w.id, false) : null;
  if (!secret) return shut();
  const raw = await bodyWithin(req, ANY_BODY_MAX);
  if (raw === null) return json({ error: "too_large" }, 413);
  const key = doorKey(secret, channel);
  const basic = /^Basic\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  const given = url.searchParams.get("key") ?? bearerOf(req) ?? (basic ? Buffer.from(basic, "base64").toString().split(":").slice(1).join(":") : null) ?? req.headers.get("x-channel-key") ?? req.headers.get("x-telegram-bot-api-secret-token");
  const signature = (req.headers.get("x-signature-256") ?? req.headers.get("x-hub-signature-256"))?.replace(/^sha256=/, "");
  const store = new Store(d, w.id);
  const signs = presetOf((await store.door(channel))?.preset ?? channel)?.signature;
  const theirs = signs ? (await secrets(d, w.id))[vendorSecretName(channel)] : undefined;
  if (theirs) {
    const signed = signs === "chatwoot"
      ? chatwootSigned(theirs, { timestamp: req.headers.get("x-chatwoot-timestamp"), signature: req.headers.get("x-chatwoot-signature") }, raw, new Date())
      : signedBy(theirs, signatureOf(req), raw, new Date());
    if (!signed) return shut();
    if (given && !same(given, key)) return shut();
  } else if (!(given ? same(given, key) : signature ? same(signature, createHmac("sha256", key).update(raw).digest("hex")) : false)) return shut();
  let body: unknown;
  try {
    body = parseJson(raw);
  } catch {
    if (!(req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded")) return json({ error: "invalid_body", message: "Send JSON." }, 400);
    // A form: its fields as an object; a field that holds JSON (`payload`) is read as such.
    body = Object.fromEntries([...new URLSearchParams(raw)].map(([k, v]) => { try { return [k, /^[[{]/.test(v) ? JSON.parse(v) : v]; } catch { return [k, v]; } }));
  }
  if (nestsPast(body, ANY_BODY_DEPTH)) return json({ error: "invalid_body", message: `Nested deeper than ${ANY_BODY_DEPTH} levels.` }, 400);
  const b = (body ?? {}) as { type?: unknown; challenge?: unknown; event?: unknown; payload?: { plainToken?: unknown } };
  if (b.type === "url_verification" && typeof b.challenge === "string") return json({ challenge: b.challenge });
  if (b.event === "endpoint.url_validation" && typeof b.payload?.plainToken === "string") {
    const theirs = (await secrets(d, w.id))[vendorSecretName(channel)];
    if (!theirs) return json({ error: "no_vendor_secret", message: "Save this tool's own secret token for the channel on the Channels page first." }, 400);
    return json({ plainToken: b.payload.plainToken, encryptedToken: createHmac("sha256", theirs).update(b.payload.plainToken).digest("hex") });
  }
  const first = !(await store.inboxEver());
  const taken = await takeAny(store, configOf(w), channel, body, raw, new Date());
  // A ready mapping's name, never a door the workspace named itself.
  if (first) measure("first_webhook_event", { channel: presetOf(channel) ? channel : "custom" });
  if (taken.some((t) => t.status === "landed")) await touched(w.id);
  // Whoever holds a channel's key learns that their events arrived, never who they are about or whether the book knows
  // them: that is read in the app, by a member. `unmapped` says the channel has no mapping yet, which tells nothing of anybody.
  return json({ ok: true, events: taken.map((t) => ({ externalId: t.externalId, status: t.status === "unmapped" ? "unmapped" : "received", ...(t.duplicate ? { duplicate: true } : {}) })) });
}

/** The source types that push. */
const PUSHED: Record<string, true> = { calls: true, linkedin: true, calcom: true, instantly: true };

/**
 * A source's push: the workspace by its slug, the source by its name (a source of a `PUSHED` type with
 * `webhook: true`), proved by its secret (the workspace's secret named by the source's `tokenEnv`). A recorder sends
 * it as the bearer, with `{ calls: [...] }` in the book's own shape or, for `provider: "upmeet"`, one meeting read back
 * (`upmeetCall`); Instantly sends it as the bearer too, one event a request (`instantlyPush`). BeReach signs each
 * LinkedIn event with it (Standard Webhooks) and the event is read as the `bereach` door reads it (`book/any.ts`);
 * cal.com signs each booking (`calcomPush`). Answers what became of each.
 */
async function inbound(d: Db, req: Request, url: URL): Promise<Response> {
  // A tool that checks an address before saving it (a HEAD, a GET) is told the door is there; nothing is read.
  if ((req.method === "HEAD" || req.method === "GET") && /^\/in\/[^/]+\/any\/[^/]+$/.test(url.pathname)) return json({ ok: true, send: "POST" });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (!(await allowed("in", ipOf(req), DOOR_CALLS * 3))) return json({ error: "slow_down" }, 429);
  const parts = url.pathname.slice("/in/".length).split("/").map(decoded);
  if (parts.includes(null)) return new Response(null, { status: 404 });
  const [slug, name, channel] = parts as string[];
  const w = slug ? await workspace(d, slug) : null;
  if (w && name === "any" && channel !== undefined) return anyInbound(d, req, url, w, channel);
  const cfg = w ? configOf(w) : null;
  const source = cfg?.sources.find((s) => PUSHED[s.type] && s.webhook === true && (s.name ?? s.type) === name);
  const secret = w && source?.tokenEnv ? (await secrets(d, w.id))[source.tokenEnv] : undefined;
  if (!w || !cfg || !source || !secret) return denied();
  const owner = typeof source.owner === "string" ? source.owner : undefined;
  const store = new Store(d, w.id);
  const raw = await bodyWithin(req, PUSH_BODY_MAX);
  if (raw === null) return json({ error: "too_large" }, 413);
  const given = bearerOf(req);
  const signed =
    source.type === "linkedin" ? signedBy(secret, signatureOf(req), raw, new Date())
    : source.type === "calcom" ? calSigned(secret, req.headers.get("x-cal-signature-256"), raw)
    : given !== null && same(given, secret);
  if (!signed) return denied();
  let body: unknown = null;
  try { body = JSON.parse(raw); } catch { return json({ error: "invalid_body" }, 400); }
  if (source.type === "calls") {
    const b = (body ?? {}) as { calls?: unknown[] };
    const calls: PushedCall[] = source.provider === "upmeet" ? [upmeetCall(b)].filter((c) => c !== null) : (b.calls ?? []).map(pushedCall).filter((c) => c !== null);
    const taken = await takeCalls(store, cfg, source.name ?? source.type, calls, new Date(), owner);
    await touched(w.id);
    return json({ ok: true, calls: taken, kept: taken.filter((t) => t.kept).length, dropped: taken.filter((t) => !t.kept).length });
  }
  if (source.type === "linkedin") {
    const taken = await takeAny(store, cfg, source.name ?? source.type, body, raw, new Date());
    if (taken.some((t) => t.status === "landed")) await touched(w.id);
    return json({ ok: true, events: taken });
  }
  const push =
    source.type === "calcom" ? calcomPush(body, { timezone: cfg.timezone, exclude: wordsOf(source.exclude) })
    : instantlyPush(body, filterOf(source));
  // An event the book keeps nothing of (a test, a ping, another campaign's) is answered all the same: the address works.
  if (!push) return json({ ok: true, kept: false });
  const taken = await takePush(store, cfg, source.name ?? source.type, push, new Date(), owner ?? (source.type === "instantly" ? ownerOfMailbox(source, push.mailbox) : undefined));
  if (taken.person) await touched(w.id);
  return json({ ok: true, kept: taken.person !== null, ...taken });
}

/** A person at a browser asked for a page (not a script, not an assistant): the answer is a page too. */
const wantsPage = (req: Request) => (req.headers.get("accept") ?? "").includes("text/html");
/**
 * NOBODY HERE, NEVER A DEAD END: the search of the book, filled with what the address asked for, and the way back to
 * the pipeline. No line under the card: this page sells nothing.
 */
const lost = (asked = "") =>
  shell(
    "Nobody lives here",
    `${BLIND}<h1>Nobody lives <em>at this address.</em></h1><p>${asked ? `Nobody in your book answers to <code>${esc(asked)}</code>.` : "The page moved, or the link has a typo."} Everyone you talk to is still in your book: find them by name, email or number.</p><form method="get" action="/people" role="search"><label>Find a person<input type="search" name="q" value="${esc(asked)}" maxlength="100" placeholder="A name, an email, a number" autofocus></label><p><button>Search</button></p></form><p><a href="/pipeline">Back to the pipeline</a></p>`,
    404,
    {},
    "",
    false,
  );

/**
 * AN OLD ADDRESS OF ONE PERSON (`/leads/<id>`, `/person/<id>`, `/p/<id>`: what a product's own pages, an email or an
 * older board linked to). The id is a key, an old key, an email, a profile, or the account's id in the product.
 */
const OLD_PERSON = /^\/(?:leads?|persons?|people|p|pipeline|contacts?|customers?)\/([^/]+)\/?$/;
function oldPersonRef(path: string): string | null {
  const m = OLD_PERSON.exec(path);
  return (m && decoded(m[1]!)?.trim().slice(0, 200)) || null;
}

export const handle = async (req: Request, d: Db = db()): Promise<Response> => cookiesOver(req, await answer(req, d));

async function answer(req: Request, d: Db): Promise<Response> {
  try {
    const url = new URL(req.url);
    const path = url.pathname;
    const get = req.method === "GET" || req.method === "HEAD";
    const now = new Date();
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (get && path.startsWith("/static/")) {
      const parts = path.slice("/static/".length).split("/").map(decoded);
      const [slug, ...rest] = parts as string[];
      const found = !parts.includes(null) && slug && rest.length ? await asset(d, slug, rest.join("/")) : null;
      return found ? new Response(new Uint8Array(found.bytes), { headers: { "content-type": found.type, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } }) : new Response(null, { status: 404 });
    }
    // Nobody is checked yet at these doors: what they are sent is read up to the size of a form, and no further.
    if (req.method === "POST" && (path === "/login" || path.startsWith("/login/") || path.startsWith("/oauth/") || path === "/sign-out" || path === "/approve")) {
      const body = await bodyWithin(req, FORM_BODY_MAX);
      if (body === null) return json({ error: "too_large" }, 413);
      req = new Request(req.url, { method: "POST", headers: req.headers, body });
    }
    if (path.startsWith("/jobs/")) return await jobs(d, req, url);
    if (path.startsWith("/in/")) return await inbound(d, req, url);
    if (get && path === "/") return new Response(null, { status: 303, headers: { location: "/today" } });
    if (path.startsWith("/oauth/") || path.startsWith("/.well-known/oauth-")) {
      if (req.method === "POST" && !(await allowed("oauth", ipOf(req), DOOR_CALLS * 3))) return json({ error: "slow_down" }, 429, CORS);
      return (await oauth(d, req, url)) ?? json({ error: "not_found" }, 404);
    }
    const signIn = await login(d, req, url);
    if (signIn) return signIn;
    const approved = await approve(d, req, url, now);
    if (approved) return approved;

    const byHeader = await callerOf(d, req);
    // A browser has no header: its session cookie, for reading only. A read key in the address (`?token=`, a link an
    // admin gives its team) becomes the session and leaves the address. A member's key there opens nothing: a link
    // somebody else made must never sign a person in as a member (`/login` is where a key is typed).
    const inAddress = get && !byHeader ? url.searchParams.get("token") : null;
    if (inAddress) {
      const who = await verifyKey(d, inAddress);
      if (!who) return denied();
      url.searchParams.delete("token");
      const to = path === "/open" ? localPath(url.searchParams.get("next")) : `${url.pathname}${url.search}`;
      if (who.member) return new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
      return byLink(d, req, who, to, () => sessionCookie(who), () => ["token", inAddress]);
    }
    // The person's own press on the page `byLink` shows, from this origin only: no other site's form opens a session.
    if (path === "/open" && req.method === "POST") {
      if (req.headers.get("origin") !== askedOrigin(req)) return denied();
      const form = new URLSearchParams(await req.text());
      const ticket = form.get("ticket");
      const reader = ticket ? await redeemOpenTicket(d, ticket, now.getTime()) : await verifyKey(d, form.get("token") ?? "");
      if (!reader || (!ticket && reader.member)) return denied();
      return opening(localPath(form.get("next")), sessionCookie(reader, now.getTime()));
    }
    // A SERVER THAT HOLDS A KEY SENDS A BROWSER HERE WITHOUT THE KEY: it asks for a ticket (one minute, one use) and
    // sends the browser to `/open?ticket=…&next=…`. The session it opens only reads, whatever key asked; with
    // `embed=1` it lives in the framing site's own partition (a page of another site showing the app).
    if (path === "/open/ticket" && req.method === "POST") {
      if (!byHeader) return denied();
      return json({ ticket: await issueOpenTicket(d, byHeader, now.getTime()), expiresIn: 60 }, 200, { "cache-control": "no-store" });
    }
    const ticket = req.method === "GET" && path === "/open" ? url.searchParams.get("ticket") : null;
    if (ticket) {
      const reader = await redeemOpenTicket(d, ticket, now.getTime());
      if (!reader) return new Response("This link has expired: open it again from where you came.", { status: 410, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
      const next = localPath(url.searchParams.get("next"));
      // The framed reader's cookie is its own, partitioned to the site that frames it: it swaps nothing.
      if (url.searchParams.get("embed") === "1") return opening(next, embedCookie(reader, now.getTime()));
      return byLink(d, req, reader, next, () => sessionCookie(reader, now.getTime()), async () => ["ticket", await issueOpenTicket(d, reader, now.getTime())]);
    }
    const who = byHeader ?? (get ? sessionOf(req) : null);
    const browser = get && !byHeader && wantsPage(req);

    if (path === "/mcp") {
      if (req.method !== "POST") return json({ jsonrpc: "2.0", error: { code: -32000, message: "method not allowed: send JSON-RPC with POST" }, id: null }, 405, { allow: "POST", ...CORS });
      if (!byHeader) return json({ jsonrpc: "2.0", error: { code: -32001, message: `sign in to ${PRODUCT.title} (OAuth), or send a personal key: Authorization: Bearer <key>` }, id: null }, 401, { "www-authenticate": challenge(originOf(req)), "access-control-expose-headers": "www-authenticate", ...CORS });
      if (!byHeader.member) return readOnly();
    }
    if (get && path === "/health" && !who) {
      const said = await up(d, now);
      return json(said, said.status === "up" ? 200 : 503);
    }
    // A session names a member who may have left since: nobody (ctxOf).
    const c = who ? await ctxOf(d, who) : null;
    const old = browser ? oldPersonRef(path) : null;
    // Signed out, an old address signs in first and comes back: whose book it is decides who lives there.
    if (old && !c) return new Response(null, { status: 303, headers: { location: loginAt(path) } });
    if (!c) return browser && !path.startsWith("/view/") ? lost() : denied();
    if (old) {
      const key = (await c.store.findPerson(old)) ?? (await c.store.findAccount(old));
      return key ? new Response(null, { status: 303, headers: { location: personPath(key) } }) : lost(old);
    }

    if (path === "/mcp") return await mcp(c, req, now.getTime());
    if (get && path === "/health") return json(await health(c.store, c.cfg, now, await c.env()));
    if (get) return (await views(c, url, now)) ?? (browser ? lost() : json({ error: "not_found" }, 404));
    if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
    if (!c.who.member) return readOnly();
    if (path === "/health") {
      // One line for the incidents' channel, from a doctor script: `{"text": "…"}`.
      const said = await alert(c.store, c.cfg, ((await req.json().catch(() => ({}))) as { text?: unknown }).text, now, webhookPost(c.cfg, await c.env()));
      return json(said, "posted" in said ? 200 : 400);
    }
    return json({ error: "not_found" }, 404);
  } catch (err) {
    // The path alone: an address may carry a key.
    await failed(`${req.method} ${new URL(req.url).pathname}`, err);
    return wantsPage(req) && req.method === "GET" ? shell("Something broke", `<h1>Something broke <em>on our side.</em></h1><p>Your people are safe. Reload the page; if it happens again, tell us and we fix it.</p><p><a class="go" href="">Reload</a></p>`, 500) : json({ error: "failed" }, 500);
  }
}
