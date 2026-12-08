/**
 * A BROWSER SIGNS IN: Continue with Google (`google.ts`), a link mailed to the address (`mail.ts`), or a key typed once (the fallback: a personal key `bk_`, or a
 * read key `br_` for the views). Either ends in the session cookie (`session.ts`). A Google account is a member by its
 * verified email (`member.emails`): one workspace, signed in; several, the browser picks; none, it names its own
 * workspace (its team's name; the short name is made from it) and lands on `/welcome`, when `GTMSYNC_SIGNUP=1`; else a page that says to ask the team,
 * and nothing is made. A teammate joins by the owner's link (`/join/<slug>/<token>`, made in Settings): Google signs
 * them in and makes them a member.
 *
 *   GET /login, POST /login        the page; a typed key
 *   POST /login/google             Google's ID token: `credential` from Google's library on the page, `id_token` from Google's picker (`relay`)
 *   POST /login/email              an email link asked for: a letter to that address (`mail.ts`), the same answer whoever it is
 *   GET, POST /login/email/<token>  the link: in the browser that asked for it, signed in at once; anywhere else a page
 *                                  that asks to confirm (a mail scanner opening it uses nothing), then the address
 *                                  proven, as a verified Google email is (one use, 15 minutes)
 *   POST /login/pick, /login/create   a ticket from the step before (signed, 10 minutes): one membership, or a new workspace
 *   GET /join/<slug>/<token>       an invitation: Continue with Google, then a member of that workspace
 *   POST /sign-out                 the cookie is dropped
 */
import { randomBytes } from "node:crypto";
import { addMember, hashKey, issueLoginLink, loginLink, openWorkspace, membersOfEmail, redeemLoginLink, slugFree, updateWorkspace, verifyKey, workspace } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { isDisposableEmail } from "@gtmsync/rules";
import { PRODUCT } from "@gtmsync/rules/product";
import { publicOrigins } from "../config.ts";
import { googleButton, googleRedirect, googleSignIn, noNonce } from "./google.ts";
import { mailOn, sendMail } from "./mail.ts";
import { originOf } from "./oauth.ts";
import { BOOK, esc, PITCH, shell } from "./pages.ts";
import { allowed } from "./redis.ts";
import { cookieOf, noCookie, opened, sessionCookie, signed } from "./session.ts";
import { measure } from "./measure.ts";
import { nameInEmail } from "../view/board.ts";

/** Calls a minute one address may make on a door that takes a secret. */
export const DOOR_CALLS = 20;
const TICKET_MS = 600_000;
/** Workspaces one address may make in a day (an office, a campus or a phone carrier is one address), and every address together in an hour. */
const SIGNUPS_A_DAY = 20;
const SIGNUPS_AN_HOUR = 300;
/** A throwaway inbox may sign up, far less often: workspaces one address may make with one in a day, and every address together in an hour. */
const THROWAWAY_A_DAY = 1;
const THROWAWAY_AN_HOUR = 5;
/** Email links one place may ask for throwaway inboxes in an hour. */
const THROWAWAY_LINKS_AN_HOUR = 2;
/** Fair use: how many members a workspace holds, and how long an invitation opens. */
export const MAX_MEMBERS = 25;
const INVITE_MS = 7 * 86_400_000;
/** Email links: asked from one place in an hour, and for one address in fifteen minutes. */
const LINKS_AN_HOUR = 10;
const LINKS_AN_ADDRESS = 3;
export const WELCOME = "/welcome";
export const FAIR_USE = `${PRODUCT.title} is free. Fair use: one workspace per team, up to ${MAX_MEMBERS} members, within the rate limits.`;

const signupOpen = () => PRODUCT.envValue("SIGNUP") === "1";
/** Where a browser may be sent after signing in: this site only. A browser reads `\` as `/` and drops tabs and
 *  newlines, so `/\evil.example` is another site: the path is kept only when it resolves on this one. */
const HERE = "https://here.invalid";
export const localPath = (next: string | null | undefined) =>
  next && next.startsWith("/") && !/[\\\u0000-\u001f\u007f]/.test(next) && URL.canParse(next, HERE) && new URL(next, HERE).origin === HERE ? next : "/pipeline";
export const loginAt = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") ?? "local").split(",")[0]!.trim();
const seeOther = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ location });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 303, headers });
};
const hidden = (fields: Record<string, string>) => Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
/** The link a browser asked for, kept in that browser for its 15 minutes: opened there, it needs no second press. */
const LINK_COOKIE = `${PRODUCT.name}_link`;
const linkCookie = (token: string) => `${LINK_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/login/email; Max-Age=900`;
const noLink = `${LINK_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/login/email; Max-Age=0`;

const LOGIN_ERRORS: Record<string, string> = {
  key: `That key opens nothing. A personal key starts with <code>bk_</code>, a read key with <code>br_</code>.`,
  google: "Google didn\u2019t sign you in. Try again, or get a link by email.",
  expired: "That took too long, so we stopped. Sign in again.",
  email: "That doesn\u2019t look like an email address. Check it and try again.",
};

const EMAIL = /^[^\s@<>()",;]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/;

/** The email link's form, when letters can be sent: the address, then where the link brings the browser. */
export const emailForm = (next: string, first: boolean) =>
  mailOn()
    ? `${first ? "" : `<div class="or">or</div>`}<form method="post" action="/login/email">${hidden({ next })}
<label>Your work email<input name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@company.com" required></label>
<p><button${first ? "" : ` class="quiet"`}>Email me a sign-in link</button></p></form>`
    : "";

/** The sign-in page: Google's button (with its nonce cookie), then the key. */
async function loginPage(req: Request, next: string, error: string | null = null): Promise<Response> {
  const google = await googleButton(req, next);
  // A stranger has no key: Google's button is the page, the key is one line under it, open when it was the key that failed.
  const key = `<form method="post" action="/login">${hidden({ next })}
<label>Your key<input name="key" type="password" autocomplete="off" placeholder="bk_…" required${google ? "" : " autofocus"}></label>
<p><button${google ? ` class="quiet"` : ""}>Sign in</button></p></form>`;
  return shell(
    `${PRODUCT.title}: the CRM that fills itself`,
    `<h2>Sign in</h2><p>${signupOpen() ? "Free. New here? Your workspace is ready in a minute." : "Everyone you talk to is waiting inside."}</p>${error ? `<p class="err" role="alert">${LOGIN_ERRORS[error] ?? "You\u2019re not signed in yet. Try again."}</p>` : ""}
${google ? google.html : ""}${emailForm(next, !google)}${google || mailOn() ? `<details class="key"${error === "key" ? " open" : ""}><summary>Have a key? Sign in with it</summary>${key}</details>` : key}`,
    error === "key" ? 401 : 200,
    google ? { "set-cookie": google.cookie } : {},
    PITCH,
  );
}

type Pick = { w: string; m: string; n: string };
/** How a browser proved its address: Google, or a link mailed to it. Only ever measured, never shown. */
type Method = "google" | "email";
type Create = { e: string; name: string | null; n?: string; m?: Method };
/** A handed-back Google sign-in (`/login/handoff`): the origin it is for, its one-use link, the name Google gave. */
type Handoff = { o: string; l: string; name: string | null };
/** How long a handed-back sign-in opens: the one redirect between two origins of the app. */
const HANDOFF_MS = 60_000;
/** The owner's invitation in force, in the workspace's config: the SHA-256 of its token, who made it, until when. */
export type Invite = { hash: string; by: string; until: string };

/** A member's key from their email: its local part, made unique among `taken`. */
export function memberKey(email: string, taken: string[] = []): string {
  const base = email.split("@")[0]!.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "member";
  let key = base;
  for (let i = 2; taken.includes(key); i++) key = `${base}-${i}`;
  return key;
}

/** A new invitation for a workspace (the one before opens nothing from now): its path, shown to the owner once. */
export async function newInvite(d: Db, w: { id: string; slug: string }, by: string, now = Date.now()): Promise<string> {
  const token = `bi_${randomBytes(20).toString("hex")}`;
  await updateWorkspace(d, w.id, { config: { invite: { hash: hashKey(token), by, until: new Date(now + INVITE_MS).toISOString() } satisfies Invite } });
  return `/join/${w.slug}/${token}`;
}

/** The workspace an invitation path opens, while it is in force; else null. */
async function invited(d: Db, path: string, now = Date.now()) {
  const m = /^\/join\/([a-z0-9-]+)\/(bi_[0-9a-f]{40})$/.exec(path);
  const w = m ? await workspace(d, m[1]!) : null;
  const inv = w?.config.invite as Invite | undefined;
  return w && inv && inv.hash === hashKey(m![2]!) && inv.until > new Date(now).toISOString() ? w : null;
}

export const SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
/** Words an address of the product already means, or that would pass for the product's own. */
export const RESERVED = new Set(["login", "join", "welcome", "settings", "pipeline", "support", "static", "mcp", "oauth", "in", "jobs", "view", "health", "open", "api", "www", "admin", "app", "example", PRODUCT.name, PRODUCT.title]);
const slugOf = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "");

export function validZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The page where a Google account that is nobody's names its workspace. The ticket carries the verified email. */
function createPage(email: string, name: string | null, method: Method, v: { team?: string; me?: string; error?: string } = {}, next = WELCOME): Response {
  const domain = email.split("@")[1]!.split(".")[0]!;
  const personal = ["gmail", "googlemail", "outlook", "hotmail", "yahoo", "icloud", "proton", "protonmail"].includes(domain);
  const team = v.team ?? (personal ? "" : domain.charAt(0).toUpperCase() + domain.slice(1));
  return shell(
    "Create your workspace",
    `<h1>Name <em>your workspace.</em></h1><p>Signed in as <b>${esc(email)}</b>. One workspace holds everyone your team talks to. You own it, and teammates join with a link you send.</p>${v.error ? `<p class="err" role="alert">${esc(v.error)}</p>` : ""}
<form method="post" action="/login/create">${hidden({ ticket: signed({ e: email, name, n: next, m: method } satisfies Create, TICKET_MS), tz: "" })}
${name ? "" : `<label>Your name<input name="me" value="${esc(v.me ?? "")}" maxlength="80" placeholder="Jane Doe" autocomplete="name" required autofocus></label>\n`}<label>Team name<input name="team" value="${esc(team)}" maxlength="80" placeholder="Acme" required${name ? " autofocus" : ""}></label>
<p><button>Create my workspace</button></p></form>
<p class="muted">${esc(FAIR_USE)}</p>
<p class="muted">Your team is already here? Ask its owner for the invite link. <a href="/login">Use another account</a></p>
<script>document.querySelector('[name=tz]').value=Intl.DateTimeFormat().resolvedOptions().timeZone||""</script>`,
    v.error ? 400 : 200,
    { "set-cookie": noNonce },
    BOOK,
  );
}

/** A free short name for a new workspace, from its team's name: the name itself, else with a few random letters after it. */
async function freeSlug(d: Db, team: string, email: string): Promise<string> {
  const base = [slugOf(team), slugOf(email.split("@")[0]!), "team"].find((s) => SLUG.test(s) && !RESERVED.has(s))!.slice(0, 27).replace(/-+$/, "");
  if (await slugFree(d, base)) return base;
  for (;;) {
    const slug = `${base}-${randomBytes(2).toString("hex")}`;
    if (await slugFree(d, slug)) return slug;
  }
}

/** What a verified Google email signs in as. `next` an invitation in force: a member of that workspace from now. */
async function asMember(d: Db, email: string, name: string | null, next: string, method: Method): Promise<Response> {
  const found = await membersOfEmail(d, email);
  const join = next.startsWith("/join/") ? await invited(d, next) : null;
  if (next.startsWith("/join/")) {
    const mine = join && found.find((f) => f.workspace === join.id);
    if (mine) return seeOther("/pipeline", [sessionCookie(mine, Date.now(), true), noNonce]);
    if (!join) return inviteGone({ "set-cookie": noNonce });
    if (join.members.length >= MAX_MEMBERS) return shell("This workspace is full", `<h1>This workspace is <em>full.</em></h1><p>A workspace holds ${MAX_MEMBERS} members. Ask the owner to free a seat.</p>`, 403, { "set-cookie": noNonce });
    const key = memberKey(email, join.members.map((m) => m.key));
    // An email link brings no name: the address spells one ("ana.lima@" is Ana Lima, "joiner@" is Joiner), never the key.
    await addMember(d, join.id, { key, name: name ?? nameInEmail(email) ?? key.replace(/^./, (c) => c.toUpperCase()), emails: [email] });
    measure("signup_completed", { method, via: "invite" });
    return seeOther(WELCOME, [sessionCookie({ workspace: join.id, member: key }, Date.now(), true), noNonce]);
  }
  if (found.length === 1) return seeOther(next, [sessionCookie(found[0]!, Date.now(), true), noNonce]);
  if (found.length > 1) {
    const rows = await Promise.all(
      found.map(async (f) => {
        const w = await workspace(d, f.workspace);
        const me = w?.members.find((m) => m.key === f.member);
        return `<form method="post" action="/login/pick">${hidden({ ticket: signed({ w: f.workspace, m: f.member, n: next }, TICKET_MS) })}<p><button class="quiet">${esc(w?.name ?? f.workspace)}, as ${esc(me?.name ?? f.member)}</button></p></form>`;
      }),
    );
    return shell("Pick a workspace", `<h1>Which <em>workspace?</em></h1><p><b>${esc(email)}</b> belongs to ${found.length}. Pick one.</p>${rows.join("")}`, 200, { "set-cookie": noNonce });
  }
  if (signupOpen()) {
    measure("signup_started", { method });
    return createPage(email, name, method, {}, next);
  }
  return shell(
    "Ask your team for access",
    `<h1>Ask your team <em>for the link.</em></h1><p><b>${esc(email)}</b> isn\u2019t in a workspace here yet. Whoever runs your team\u2019s ${esc(PRODUCT.title)} has an invite link: open it and you\u2019re in.</p><p><a href="${esc(loginAt(next))}">Use another account</a></p>`,
    403,
    { "set-cookie": noNonce },
  );
}

const expired = () => seeOther(`${loginAt("/pipeline")}&error=expired`);
const inviteGone = (headers: Record<string, string> = {}) => shell("This invite has expired", `<h1>This invite has <em>expired.</em></h1><p>An invite lasts 7 days, and a new one replaces the old. Ask the owner for a fresh link.</p>`, 410, headers);
const linkGone = () => shell("This link has expired", `<h1>This link has <em>expired.</em></h1><p>A sign-in link works once, for 15 minutes.</p><p><a class="go" href="/login">Get a fresh one</a></p>`, 410);

/**
 * GOOGLE THROUGH ANOTHER ORIGIN OF THE APP (`googleHome` in `google.ts`), while Google does not list this one: the
 * listed origin sends the browser straight to Google's account picker for `to`, an origin of `PUBLIC_URL` only, and
 * hands the verified email back there as one link (`login_link`, one use) inside a ticket signed for that origin,
 * alive one minute. Only that origin redeems it; a second use, another origin, a late or forged ticket opens nothing.
 */
function relay(req: Request, url: URL): Response {
  const to = url.searchParams.get("to") ?? "";
  const next = localPath(url.searchParams.get("next"));
  const google = publicOrigins().includes(to) && to !== originOf(req) ? googleRedirect(req, next, to) : null;
  return google ? seeOther(google.location, [google.cookie]) : seeOther(loginAt(next));
}

async function handBack(d: Db, req: Request, back: string, id: { email: string; name: string | null }, next: string): Promise<Response> {
  if (!publicOrigins().includes(back) || back === originOf(req)) return seeOther(`${loginAt(next)}&error=google`, [noNonce]);
  const link = await issueLoginLink(d, id.email, next, Date.now(), HANDOFF_MS);
  return seeOther(`${back}/login/handoff?${new URLSearchParams({ t: signed({ o: back, l: link, name: id.name } satisfies Handoff, HANDOFF_MS) })}`, [noNonce]);
}

async function handoff(d: Db, req: Request, url: URL): Promise<Response> {
  const t = opened<Handoff>(url.searchParams.get("t"));
  // The origin it was made for, by the request's own host too: an address the app answers on that `PUBLIC_URL` does not
  // name is answered as its first origin, and must not redeem that origin's sign-in.
  if (!t || t.o !== originOf(req) || t.o !== new URL(req.url).origin || !publicOrigins().includes(t.o)) return expired();
  const held = await redeemLoginLink(d, t.l);
  return held ? asMember(d, held.email, t.name, localPath(held.next), "google") : expired();
}

/** Every sign-in address; null when the path is not one. */
export async function login(d: Db, req: Request, url: URL): Promise<Response | null> {
  const path = url.pathname;
  if (path === "/sign-out" && req.method === "POST") {
    const form = new URLSearchParams(await req.text());
    return seeOther(loginAt(localPath(form.get("next"))), [noCookie]);
  }
  if (path.startsWith("/join/")) {
    if (req.method !== "GET" && req.method !== "HEAD") return null;
    const w = await invited(d, path);
    const google = await googleButton(req, path);
    if (!w || !(google || mailOn())) return inviteGone();
    return shell(`Join ${w.name}`, `<h1>Join <em>${esc(w.name)}</em></h1><p>Everyone your team talks to, one row each. Sign in with your work account and you\u2019re in.</p>${google?.html ?? ""}${emailForm(path, !google)}`, 200, google ? { "set-cookie": google.cookie } : {});
  }
  if (path !== "/login" && !path.startsWith("/login/")) return null;
  const link = /^\/login\/email\/(bl_[0-9a-f]{48})$/.exec(path)?.[1];
  if (req.method === "GET" || req.method === "HEAD") {
    if (path === "/login") return loginPage(req, localPath(url.searchParams.get("next")));
    if (path === "/login/google/relay") return relay(req, url);
    if (path === "/login/handoff") return handoff(d, req, url);
    if (!link) return null;
    const held = await loginLink(d, link);
    if (!held) return linkGone();
    // Opened in the browser that asked for it: that browser holds the link already, so it signs in at once. Anywhere
    // else (a mail scanner, another device) a page asks first, and opening it uses nothing.
    if (cookieOf(req, LINK_COOKIE) === link) {
      const used = await redeemLoginLink(d, link);
      if (!used) return linkGone();
      const res = await asMember(d, used.email, null, localPath(used.next), "email");
      res.headers.append("set-cookie", noLink);
      return res;
    }
    return shell("One tap and you\u2019re in", `<h1>One tap and <em>you\u2019re in.</em></h1><p>Signing in as <b>${esc(held.email)}</b>.</p><form method="post" action="${esc(path)}"><p><button autofocus>Sign me in</button></p></form><p class="muted">Not you? Close this page. Nothing happens.</p>`);
  }
  if (req.method !== "POST") return null;
  const form = new URLSearchParams(await req.text());
  if (!(await allowed("sign-in", ipOf(req), DOOR_CALLS))) return shell("Give it a minute", `<h1>Give it <em>a minute.</em></h1><p>Too many tries from this network. Wait a minute, then sign in again.</p>`, 429);
  if (path === "/login") {
    const next = localPath(form.get("next"));
    const who = await verifyKey(d, form.get("key")?.trim() ?? "");
    return who ? seeOther(next, [sessionCookie(who)]) : loginPage(req, next, "key");
  }
  if (path === "/login/email") {
    const next = localPath(form.get("next"));
    const email = (form.get("email") ?? "").trim().toLowerCase();
    if (!mailOn()) return seeOther(loginAt(next));
    if (!EMAIL.test(email)) return loginPage(req, next, "email");
    if (!(await allowed("link", ipOf(req), LINKS_AN_HOUR, 3_600)) || (isDisposableEmail(email) && !(await allowed("link-throwaway", ipOf(req), THROWAWAY_LINKS_AN_HOUR, 3_600)))) return shell("Give it an hour", `<h1>That\u2019s a lot <em>of links.</em></h1><p>Too many were asked from this network. Wait an hour, or continue with Google now.</p><p><a href="${esc(loginAt(next))}">Back to sign-in</a></p>`, 429);
    // The same answer whether the address is a member, new, or was sent a link a minute ago: nothing to learn here.
    let token: string | null = null;
    if (await allowed("link", email, LINKS_AN_ADDRESS, 900)) {
      token = await issueLoginLink(d, email, next);
      const sent = await sendMail({
        to: email,
        subject: `Your ${PRODUCT.title} sign-in link`,
        text: `Hello,\n\nHere is your sign-in link for ${PRODUCT.title}:\n\n${originOf(req)}/login/email/${token}\n\nIt works once, for the next 15 minutes.\n\nYou didn't ask for it? Ignore this email. Nobody gets in without the link.\n\n${PRODUCT.title}\nThe CRM that fills itself. Just ask your AI.\n`,
      });
      if (!sent) return shell("The email didn\u2019t leave", `<h1>The email <em>didn\u2019t leave.</em></h1><p>Our side, not yours. Try again in a minute${(await googleButton(req, next)) ? ", or continue with Google" : ""}.</p><p><a class="go" href="${esc(loginAt(next))}">Try again</a></p>`, 502);
    }
    return shell("Check your inbox", `<h1>Check <em>your inbox.</em></h1><p>Your sign-in link is on its way to <b>${esc(email)}</b>. Open it within 15 minutes. It works once.</p><p class="muted">Nothing yet? Look in spam, or <a href="${esc(loginAt(next))}">send another</a>.</p>`, 200, token ? { "set-cookie": linkCookie(token) } : {});
  }
  if (link) {
    const held = await redeemLoginLink(d, link);
    return held ? asMember(d, held.email, null, localPath(held.next), "email") : linkGone();
  }
  if (path === "/login/google") {
    const { id, next, back } = await googleSignIn(req, form.get("credential") ?? form.get("id_token"));
    if (!id) return seeOther(`${loginAt(localPath(next))}&error=google`, [noNonce]);
    if (back) return handBack(d, req, back, id, localPath(next));
    return asMember(d, id.email, id.name, localPath(next), "google");
  }
  if (path === "/login/pick") {
    const t = opened<Pick>(form.get("ticket"));
    // The membership is read again: one removed since the ticket opens nothing.
    const still = t ? Boolean((await workspace(d, t.w))?.members.some((m) => m.key === t.m)) : false;
    return t && still ? seeOther(localPath(t.n), [sessionCookie({ workspace: t.w, member: t.m }, Date.now(), true)]) : expired();
  }
  if (path === "/login/create") {
    const t = signupOpen() ? opened<Create>(form.get("ticket")) : null;
    if (!t) return expired();
    // Made once: an email that is a member by now (a second click, a second tab) signs in instead.
    const method = t.m ?? "google";
    if ((await membersOfEmail(d, t.e)).length) return asMember(d, t.e, t.name, WELCOME, method);
    const team = (form.get("team") ?? "").trim();
    // An email link proves the address and no name: the owner types it.
    const me = t.name ?? (form.get("me") ?? "").trim();
    const again = (error: string) => createPage(t.e, t.name, method, { team, me, error }, t.n);
    if (!me || me.length > 80) return again("Type your name, 80 characters at most.");
    if (!team || team.length > 80) return again("Give your team a name, 80 characters at most.");
    const ip = ipOf(req);
    const throwaway = isDisposableEmail(t.e);
    if ((throwaway && (!(await allowed("signup-throwaway", ip, THROWAWAY_A_DAY, 86_400)) || !(await allowed("signup-throwaway", "all", THROWAWAY_AN_HOUR, 3_600)))) || !(await allowed("signup", ip, SIGNUPS_A_DAY, 86_400)) || !(await allowed("signup", "all", SIGNUPS_AN_HOUR, 3_600))) return shell("Try again tomorrow", `<h1>Try again <em>tomorrow.</em></h1><p>Too many workspaces were created from this network today. Your team already has one? Ask its owner for the invite link.</p>`, 429);
    const tz = form.get("tz") ?? "";
    const member = memberKey(t.e);
    // Empty: no source, no catalogue, no channel, nothing of anybody else's. The rules are the core's own.
    let id: string | null = null;
    while (!id) id = await openWorkspace(d, { slug: await freeSlug(d, team, t.e), name: team, config: { actor: member, timezone: tz && validZone(tz) ? tz : "UTC", autoAdd: true }, owner: { key: member, name: me, email: t.e } });
    measure("workspace_created", { method, via: t.n?.startsWith("/oauth/authorize?") ? "assistant" : "site" });
    measure("signup_completed", { method, via: "workspace" });
    // Back to an assistant's consent when that is where they came from; else the first steps.
    return seeOther(t.n?.startsWith("/oauth/authorize?") ? t.n : WELCOME, [sessionCookie({ workspace: id, member }, Date.now(), true)]);
  }
  return null;
}
