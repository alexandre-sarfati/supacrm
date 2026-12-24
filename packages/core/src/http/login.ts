/**
 * A BROWSER SIGNS IN: Continue with Google (`google.ts`), a link mailed to the address (`mail.ts`), or a key typed once (the fallback: a personal key `bk_`, or a
 * read key `br_` for the views). Either ends in the session cookie (`session.ts`). A Google account is a member by its
 * verified email (`member.emails`): one workspace, signed in; several, the browser picks; none, it names its own
 * workspace (its team's name; the short name is made from it) and lands on `/welcome`, when `GTMSYNC_SIGNUP=1`; else a page that says to ask the team,
 * and nothing is made. A teammate joins by the owner's link (`/join/<slug>/<token>`, made in Settings): Google signs
 * them in and makes them a member.
 *
 *   GET /login, POST /login        the page; a typed key
 *   POST /login/google             Google's ID token (`credential`), posted by Google's library from the page
 *   POST /login/email              an email link asked for: a letter to that address (`mail.ts`), the same answer whoever it is
 *   GET, POST /login/email/<token>  the link: in the browser that asked for it, signed in at once; anywhere else a page
 *                                  that asks to confirm (a mail scanner opening it uses nothing), then the address
 *                                  proven, as a verified Google email is (one use, 15 minutes)
 *   POST /login/email/code         the letter's six digits, typed in the browser that asked (the letter read elsewhere)
 *   POST /login/pick, /login/create   a ticket from the step before (signed, 10 minutes): one membership, or a new workspace
 *   GET /join/<slug>/<token>       an invitation: Continue with Google, then a member of that workspace
 *   POST /sign-out                 the cookie is dropped
 */
import { createHmac, randomBytes } from "node:crypto";
import { addMember, hashKey, issueLoginLink, loginLink, openWorkspace, membersOfEmail, pastLoginLink, redeemLoginHash, redeemLoginLink, slugFree, tryLoginCode, updateWorkspace, verifyKey, workspace } from "@gtmsync/db";
import type { Db } from "@gtmsync/db";
import { isDisposableEmail } from "@gtmsync/rules";
import { PRODUCT } from "@gtmsync/rules/product";
import { googleButton, googleSignIn, noNonce } from "./google.ts";
import { mailOn, sendMail } from "./mail.ts";
import { mailedOrigin } from "./oauth.ts";
import { BOOK, esc, PITCH, shell } from "./pages.ts";
import { allowed } from "./redis.ts";
import { cookieOf, fromElsewhere, noCookie, opened, sessionCookie, sessionOf, signed } from "./session.ts";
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

export const signupOpen = () => PRODUCT.envValue("SIGNUP") === "1";
/** Where a browser may be sent after signing in: this site only. A browser reads `\` as `/` and drops tabs and
 *  newlines, so `/\evil.example` is another site: the path is kept only when it resolves on this one. */
const HERE = "https://here.invalid";
export const localPath = (next: string | null | undefined) =>
  next && next.startsWith("/") && !/[\\\u0000-\u001f\u007f]/.test(next) && URL.canParse(next, HERE) && new URL(next, HERE).origin === HERE ? next : "/today";
export const loginAt = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") ?? "local").split(",")[0]!.trim();
const seeOther = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ location });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 303, headers });
};
const hidden = (fields: Record<string, string>) => Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
/** The hash of the link a browser asked for, kept in that browser for its 15 minutes: the link opened there needs no
 *  second press. Never the link itself: whoever types an address gets this cookie, and only the letter may prove it. */
const LINK_COOKIE = `${PRODUCT.name}_link`;
const linkCookie = (token: string) => `${LINK_COOKIE}=${hashKey(token)}; HttpOnly; Secure; SameSite=Lax; Path=/login/email; Max-Age=900`;
const noLink = `${LINK_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/login/email; Max-Age=0`;

/** The six digits a letter carries beside its link, made from the link's hash and the deployment's key. */
const codeOf = (hash: string) => String(createHmac("sha256", `code:${process.env.SECRETS_KEY ?? ""}`).update(hash).digest().readUInt32BE(0) % 1_000_000).padStart(6, "0");
/** An assistant's consent is where this sign-in goes: the assistant waits in the browser that started it. */
const forAssistant = (next: string) => next.startsWith("/oauth/authorize?");

/** "Check your inbox", and the place for the letter's code: the link may be read on a screen that is not this one. */
const inboxPage = (email: string, next: string, error = "", headers: Record<string, string> = {}) =>
  shell(
    "Check your inbox",
    `<h1>Check <em>your inbox.</em></h1><p>${email ? `We sent a sign-in email to <b>${esc(email)}</b>` : "We sent you a sign-in email"}. Open its link <b>in this browser</b> within 15 minutes.</p>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
<form method="post" action="/login/email/code">${hidden({ next })}
<label>Reading it on your phone or in a mail app? Type its 6-digit code here<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" required></label>
<p><button class="quiet">Sign in with the code</button></p></form>
<p class="muted">Nothing yet? Look in spam, or <a href="${esc(loginAt(next))}">send another</a>.</p>`,
    error ? 401 : 200,
    headers,
  );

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
<label>Your email<input name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@company.com" required></label>
<p><button${first ? "" : ` class="quiet"`}>Email me a sign-in link</button></p></form>`
    : "";

/** The sign-in page: Google's button (with its nonce cookie), then the key. */
async function loginPage(req: Request, next: string, error: string | null = null): Promise<Response> {
  const google = googleButton(req, next);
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
  // Both boxes come filled when the address says enough: one press, and each can still be changed.
  const me = v.me ?? nameInEmail(email) ?? "";
  const first = (name ?? me).split(" ")[0]!;
  const team = v.team ?? (personal ? (first && `${first}\u2019s team`) : domain.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "));
  const empty = !name && !me ? "me" : team ? "" : "team";
  const focus = (field: string) => (empty === field ? " autofocus" : "");
  return shell(
    "Create your workspace",
    `<h1>Name <em>your workspace.</em></h1><p>Signed in as <b>${esc(email)}</b>. A workspace is where the people you talk to are kept: yours alone, or shared with teammates you invite later.</p>${v.error ? `<p class="err" role="alert">${esc(v.error)}</p>` : ""}
<form method="post" action="/login/create">${hidden({ ticket: signed("create", { e: email, name, n: next, m: method } satisfies Create, TICKET_MS), tz: "", next })}
${name ? "" : `<label>Your name<input name="me" value="${esc(me)}" maxlength="80" placeholder="Jane Doe" autocomplete="name" required${focus("me")}></label>\n`}<label>Team name<input name="team" value="${esc(team)}" maxlength="80" placeholder="Acme" required${focus("team")}></label>
<p><button${empty ? "" : " autofocus"}>Create my workspace</button></p></form>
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
    if (mine) return seeOther("/today", [sessionCookie(mine, Date.now(), true), noNonce]);
    if (!join) return inviteGone({ "set-cookie": noNonce });
    if (join.members.length >= MAX_MEMBERS) return shell("This workspace is full", `<h1>This workspace is <em>full.</em></h1><p>A workspace holds ${MAX_MEMBERS} members. Ask the owner to free a seat.</p>`, 403, { "set-cookie": noNonce });
    const key = memberKey(email, [...join.members, ...(join.former ?? [])].map((m) => m.key));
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
        return `<form method="post" action="/login/pick">${hidden({ ticket: signed("pick", { w: f.workspace, m: f.member, n: next }, TICKET_MS), next })}<p><button class="quiet">${esc(w?.name ?? f.workspace)}, as ${esc(me?.name ?? f.member)}</button></p></form>`;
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

/** A step that took too long: sign in again, and still land where this sign-in was going. */
const expired = (next: string | null) => seeOther(`${loginAt(localPath(next))}&error=expired`);
const inviteGone = (headers: Record<string, string> = {}) => shell("This invite has expired", `<h1>This invite has <em>expired.</em></h1><p>An invite lasts 7 days, and a new one replaces the old. Ask the owner for a fresh link.</p>`, 410, headers);
/** A link that no longer works: pressed again by whoever it signed in, on they go; else a fresh one, to the same place. */
async function linkGone(d: Db, req: Request, token: string): Promise<Response> {
  const past = await pastLoginLink(d, token);
  const next = localPath(past?.next);
  const who = past ? sessionOf(req) : null;
  if (who?.member && (await workspace(d, who.workspace))?.members.some((m) => m.key === who.member && m.emails.includes(past!.email))) return seeOther(next);
  return shell("This link has expired", `<h1>This link has <em>expired.</em></h1><p>A sign-in link works once, for 15 minutes.</p><p><a class="go" href="${esc(loginAt(next))}">Get a fresh one</a></p>`, 410);
}

/** Every sign-in address; null when the path is not one. */
export async function login(d: Db, req: Request, url: URL): Promise<Response | null> {
  const path = url.pathname;
  // Google's button posts from Google, and proves itself with the nonce of this browser (`google.ts`).
  if (req.method === "POST" && (path === "/sign-out" || path === "/login" || (path.startsWith("/login/") && path !== "/login/google")) && fromElsewhere(req)) return shell("Sign in from here", `<h1>Sign in <em>from here.</em></h1><p>That button was on another site\u2019s page, so nothing happened.</p><p><a class="go" href="/login">Sign in</a></p>`, 403);
  if (path === "/sign-out" && req.method === "POST") {
    const form = new URLSearchParams(await req.text());
    return seeOther(loginAt(localPath(form.get("next"))), [noCookie]);
  }
  if (path.startsWith("/join/")) {
    if (req.method !== "GET" && req.method !== "HEAD") return null;
    const w = await invited(d, path);
    const google = googleButton(req, path);
    if (!w || !(google || mailOn())) return inviteGone();
    return shell(`Join ${w.name}`, `<h1>Join <em>${esc(w.name)}</em></h1><p>Everyone your team talks to, one row each. Sign in with your work account and you\u2019re in.</p>${google?.html ?? ""}${emailForm(path, !google)}`, 200, google ? { "set-cookie": google.cookie } : {});
  }
  if (path !== "/login" && !path.startsWith("/login/")) return null;
  const link = /^\/login\/email\/(bl_[0-9a-f]{48})$/.exec(path)?.[1];
  if (req.method === "GET" || req.method === "HEAD") {
    if (path === "/login") {
      const next = localPath(url.searchParams.get("next"));
      // On the way to an assistant's consent, that page says what is asked and signs in itself.
      return forAssistant(next) && !url.searchParams.has("error") ? seeOther(next) : loginPage(req, next, url.searchParams.get("error"));
    }
    if (!link) return null;
    const held = await loginLink(d, link);
    if (!held) return linkGone(d, req, link);
    // Opened in the browser that asked for it: that browser holds the link's hash, so it signs in at once. Anywhere
    // else (a mail scanner, another device) a page asks first, and opening it uses nothing.
    if (cookieOf(req, LINK_COOKIE) === hashKey(link)) {
      const used = await redeemLoginLink(d, link);
      if (!used) return linkGone(d, req, link);
      const res = await asMember(d, used.email, null, localPath(used.next), "email");
      res.headers.append("set-cookie", noLink);
      return res;
    }
    const code = codeOf(hashKey(link)).replace(/^(\d{3})/, "$1 ");
    // An assistant waits in the browser that asked: signing in here would end nowhere. The code goes there.
    if (forAssistant(held.next)) return shell("Your sign-in code", `<h1>Type this <em>where you started.</em></h1><p class="code"><b>${code}</b></p><p>Your assistant waits on the screen where you asked for this email. Type the code there to go on.</p><p class="muted">You didn\u2019t ask for it? Close this page. Nothing happens.</p>`);
    return shell("One tap and you\u2019re in", `<h1>One tap and <em>you\u2019re in.</em></h1><p>Signing in as <b>${esc(held.email)}</b>.</p><form method="post" action="${esc(path)}"><p><button autofocus>Sign me in</button></p></form><p class="muted">Asked for it on another screen? Type <b>${code}</b> there instead. Not you? Close this page.</p>`);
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
        text: `Hello,\n\nHere is your sign-in link for ${PRODUCT.title}:\n\n${mailedOrigin(req)}/login/email/${token}\n\nOpen it in the browser where you asked for it. Reading this on another device? Type this code on the page where you asked: ${codeOf(hashKey(token)).replace(/^(\d{3})/, "$1 ")}\n\nBoth work once, for the next 15 minutes.\n\nYou didn't ask for it? Ignore this email, and give the code to nobody.\n\n${PRODUCT.title}\nThe CRM that fills itself. Just ask your AI.\n`,
      });
      if (!sent) return shell("The email didn\u2019t leave", `<h1>The email <em>didn\u2019t leave.</em></h1><p>Our side, not yours. Try again in a minute${googleButton(req, next) ? ", or continue with Google" : ""}.</p><p><a class="go" href="${esc(loginAt(next))}">Try again</a></p>`, 502);
    }
    return inboxPage(email, next, "", token ? { "set-cookie": linkCookie(token) } : {});
  }
  if (path === "/login/email/code") {
    const next = localPath(form.get("next"));
    // The code opens only the link this browser asked for: its cookie holds that link's hash.
    const hash = cookieOf(req, LINK_COOKIE);
    const held = hash ? await tryLoginCode(d, hash) : null;
    if (!hash || !held) return shell("Ask for a new email", `<h1>Ask for <em>a new email.</em></h1><p>That code no longer works: it lasts 15 minutes, works once, and allows a few tries.</p><p><a class="go" href="${esc(loginAt(next))}">Send another</a></p>`, 410);
    if ((form.get("code") ?? "").replace(/\D/g, "") !== codeOf(hash)) return inboxPage(held.email, next, "That isn\u2019t the code in the email. Check it and type it again.");
    const used = await redeemLoginHash(d, hash);
    if (!used) return expired(next);
    const res = await asMember(d, used.email, null, localPath(used.next), "email");
    res.headers.append("set-cookie", noLink);
    return res;
  }
  if (link) {
    const held = await redeemLoginLink(d, link);
    return held ? asMember(d, held.email, null, localPath(held.next), "email") : linkGone(d, req, link);
  }
  if (path === "/login/google") {
    const { id, next } = await googleSignIn(req, form.get("credential"));
    if (!id) return seeOther(`${loginAt(localPath(next))}&error=google`, [noNonce]);
    return asMember(d, id.email, id.name, localPath(next), "google");
  }
  if (path === "/login/pick") {
    const t = opened<Pick>("pick", form.get("ticket"));
    // The membership is read again: one removed since the ticket opens nothing.
    const still = t ? Boolean((await workspace(d, t.w))?.members.some((m) => m.key === t.m)) : false;
    return t && still ? seeOther(localPath(t.n), [sessionCookie({ workspace: t.w, member: t.m }, Date.now(), true)]) : expired(form.get("next"));
  }
  if (path === "/login/create") {
    const t = signupOpen() ? opened<Create>("create", form.get("ticket")) : null;
    if (!t) return expired(form.get("next"));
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
