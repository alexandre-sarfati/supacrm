/**
 * SETTINGS, for the browser whose session this is (the Next page `/settings` draws `settingsScreen`; its server
 * actions call `settingsAct`). Through the same door as every other request (`ctxOf`): a session names a member of a
 * workspace, and that member is read again on each call. A member manages their own keys; the owner (`member.role`)
 * runs the team (members, their Google emails, the daily caps) and the workspace (name, short name, time zone, whether
 * channels add new people, and its deletion). Every member renames themselves. Nothing here
 * sends anything: the owner invites by a link they pass on themselves (`/join/…`, seven days, one in force), or adds
 * somebody's Google email; either way the teammate signs in with Google.
 */
import { addMember, changeSlug, connectedClients, createKey, db, eraseWorkspace, mcpSeen, memberKeys, readKeys, renameMember, removeMember, replaceReadKeys, revokeMemberKey, setSecret, Store, setMemberEmails, updateWorkspace } from "@gtmsync/db";
import type { Db, KeyRow, Role } from "@gtmsync/db";
import { randomBytes } from "node:crypto";
import { isEmail } from "@gtmsync/rules";
import { notifyOn } from "../config.ts";
import { DOORS_SECRET, doorKey, doorsSecret } from "../book/any.ts";
import { presetOf } from "../connectors/presets.ts";
import { ctxOfCookie } from "./app.ts";
import type { Ctx } from "./app.ts";
import { loginAt, MAX_MEMBERS, memberKey, newInvite, RESERVED, SLUG, validZone } from "./login.ts";
import type { Invite } from "./login.ts";
import { touched } from "./redis.ts";
import { sessionOfCookie } from "./session.ts";

type SettingsView = {
  at: string;
  /** The member looking (null: a browser signed in with the workspace's read key) and whether they own the workspace. */
  me: { key: string | null; name: string | null; owner: boolean };
  workspace: { name: string; slug: string; timezone: string };
  members: { key: string; name: string; emails: string[]; avatar: string | null; role: Role; cap: number | null; mcpAt: string | null }[];
  /** The looking member's own keys and the assistants they connected by OAuth. */
  keys: KeyRow[];
  assistants: { name: string; lastAt: string }[];
  /** The workspace's read keys, for its owner alone (null: somebody else is looking). */
  readKeys: KeyRow[] | null;
  notify: { on: boolean; webhook: string | null; webhookSet: boolean };
  /** Until when the invitation link in force opens (the link itself is shown once, when made); null: none. */
  inviteUntil: string | null;
  /** For the owner, after removing a member: what that member may have copied, to change on the owner's word. */
  shared: Shared | null;
};

/** `after`: who was removed. `readKeys`: the read keys' labels. `channels`: the channels that have an address. */
export type Shared = { after: string; readKeys: string[]; channels: string[] };
/** What was changed, shown once: each new read key, and each channel's new address (a path on the app's origin). */
export type Changed = { keys: { label: string; key: string }[]; addresses: { name: string; vendor: string | null; path: string }[] };

/** The channels with an address somebody could have copied: none while no address was ever made. */
async function addressed(d: Db, workspaceId: string) {
  return (await doorsSecret(d, workspaceId, false)) ? new Store(d, workspaceId).doors() : [];
}
async function sharedOf(d: Db, workspaceId: string, after: string): Promise<Shared | null> {
  const [keys, doors] = await Promise.all([readKeys(d, workspaceId), addressed(d, workspaceId)]);
  return keys.length || doors.length ? { after, readKeys: keys, channels: doors.map((x) => x.name) } : null;
}

/** A browser signed in with the workspace's read key (`/open?token=`): it reads, it changes nothing; the rail says so. */
/** The page is drawn inside another site's page: that site has its own name on top. */
export const embeddedSession = (cookie: string | null) => sessionOfCookie(cookie)?.embed === true;
export const readOnlySession = (cookie: string | null) => sessionOfCookie(cookie)?.member === null;
const isOwner = (c: Ctx) => Boolean(c.who.member && c.w.members.some((m) => m.key === c.who.member && m.role === "owner"));

export async function settingsScreen(cookie: string | null, d: Db = db(), now = new Date()): Promise<{ redirect: string } | { settings: SettingsView }> {
  const c = await ctxOfCookie(d, cookie);
  if (!c) return { redirect: loginAt("/settings") };
  const member = c.who.member;
  const caps = (c.w.config.dailyCap ?? {}) as Record<string, number>;
  const [seen, keys, assistants, env, reads] = await Promise.all([
    mcpSeen(d, c.w.id),
    member ? memberKeys(d, c.w.id, member) : [],
    member ? connectedClients(d, c.w.id, member) : [],
    c.env(),
    isOwner(c) ? memberKeys(d, c.w.id, null) : null,
  ]);
  const me = c.w.members.find((m) => m.key === member);
  const left = c.w.config.removed as string | undefined;
  const shared = left && isOwner(c) ? await sharedOf(d, c.w.id, left) : null;
  return {
    settings: {
      at: now.toISOString(),
      me: { key: member, name: me?.name ?? null, owner: isOwner(c) },
      workspace: { name: c.w.name, slug: c.w.slug, timezone: c.cfg.timezone },
      members: c.w.members.map((m) => ({ key: m.key, name: m.name, emails: m.emails, avatar: c.cfg.owners.find((o) => o.key === m.key)?.avatar ?? null, role: m.role ?? "member", cap: caps[m.key] ?? null, mcpAt: seen[m.key] ?? null })),
      keys,
      assistants,
      readKeys: reads,
      notify: { on: notifyOn(c.cfg), webhook: c.cfg.notify?.webhookEnv ?? null, webhookSet: Boolean(c.cfg.notify?.webhookEnv && env[c.cfg.notify.webhookEnv]) },
      inviteUntil: ((until) => (until && until > now.toISOString() ? until : null))((c.w.config.invite as Invite | undefined)?.until),
      shared,
    },
  };
}

export type SettingsAction =
  | { do: "createKey"; label: string }
  | { do: "revokeKey"; id: string }
  | { do: "createReadKey"; label: string }
  | { do: "revokeReadKey"; id: string }
  | { do: "setCap"; member: string; cap: number | null }
  | { do: "addEmail"; member: string; email: string }
  | { do: "removeEmail"; member: string; email: string }
  | { do: "invite"; name: string; email: string }
  | { do: "removeMember"; member: string }
  | { do: "changeShared" }
  | { do: "keepShared" }
  | { do: "inviteLink" }
  | { do: "endInvite" }
  | { do: "workspace"; name: string; timezone: string }
  | { do: "renameSelf"; name: string }
  | { do: "slug"; slug: string }
  | { do: "autoAdd"; on: boolean }
  | { do: "deleteWorkspace"; confirm: string };
export type SettingsResult = { ok: true; key?: string; /** A new invitation's path, shown once. */ link?: string; /** The workspace is gone: the browser leaves. */ deleted?: true; changed?: Changed } | { ok: false; message: string };

const MAX_CAP = 100;
const no = (message: string): SettingsResult => ({ ok: false, message });

/** One change from the Settings page, by the browser whose session this is. Owner-only changes are refused to others here. */
export async function settingsAct(cookie: string | null, a: SettingsAction, d: Db = db()): Promise<SettingsResult> {
  const c = await ctxOfCookie(d, cookie);
  if (!c) return no("Your session ended. Sign in again.");
  const me = c.who.member;
  if (!me) return no("You\u2019re on a read key. Sign in as yourself to change settings.");
  const ws = c.w.id;

  if (a.do === "createKey" || a.do === "createReadKey") {
    const label = a.label.trim();
    if (label.length < 2 || label.length > 60) return no("Name the key in 2 to 60 characters.");
    if (a.do === "createReadKey") return isOwner(c) ? { ok: true, key: await createKey(d, ws, null, label) } : no("Only the owner can change this.");
    return { ok: true, key: await createKey(d, ws, me, label) };
  }
  if (a.do === "revokeKey") return (await revokeMemberKey(d, ws, me, a.id)) ? { ok: true } : no("That key isn\u2019t yours, or it is already revoked.");
  if (a.do === "revokeReadKey") {
    if (!isOwner(c)) return no("Only the owner can change this.");
    return (await revokeMemberKey(d, ws, null, a.id)) ? { ok: true } : no("That key is already revoked.");
  }
  if (a.do === "renameSelf") {
    const name = a.name.trim();
    if (!name || name.length > 80) return no("Type your name, 80 characters at most.");
    await renameMember(d, ws, me, name);
    await touched(ws);
    return { ok: true };
  }

  if (!isOwner(c)) return no("Only the owner can change this.");
  const member = "member" in a ? c.w.members.find((m) => m.key === a.member) : undefined;
  if ("member" in a && !member) return no("That teammate isn\u2019t in this workspace any more.");
  const taken = (email: string) => c.w.members.some((m) => m.emails.includes(email));

  if (a.do === "setCap") {
    if (a.cap !== null && (!Number.isInteger(a.cap) || a.cap < 1 || a.cap > MAX_CAP)) return no(`A daily cap is a whole number from 1 to ${MAX_CAP}, or empty for none.`);
    const caps = { ...((c.w.config.dailyCap ?? {}) as Record<string, number>) };
    if (a.cap === null) delete caps[a.member];
    else caps[a.member] = a.cap;
    await updateWorkspace(d, ws, { config: { dailyCap: caps } });
  } else if (a.do === "addEmail") {
    const email = a.email.trim().toLowerCase();
    if (!isEmail(email)) return no("That doesn\u2019t look like an email address.");
    if (taken(email)) return no("Someone in this workspace already signs in with that email.");
    await setMemberEmails(d, ws, member!.key, [...member!.emails, email]);
  } else if (a.do === "removeEmail") {
    const left = member!.emails.filter((e) => e !== a.email);
    if (left.length === member!.emails.length) return no("This member has no such email.");
    if (!left.length) return no("A member keeps at least one email to sign in with.");
    await setMemberEmails(d, ws, member!.key, left);
  } else if (a.do === "invite") {
    const email = a.email.trim().toLowerCase();
    const name = a.name.trim();
    if (!isEmail(email)) return no("That doesn\u2019t look like an email address.");
    if (!name || name.length > 80) return no("Who is it? Add their name.");
    if (taken(email)) return no("Someone in this workspace already signs in with that email.");
    if (c.w.members.length >= MAX_MEMBERS) return no(`A workspace holds ${MAX_MEMBERS} members.`);
    await addMember(d, ws, { key: memberKey(email, [...c.w.members, ...(c.w.former ?? [])].map((m) => m.key)), name, emails: [email] });
  } else if (a.do === "removeMember") {
    // The one who asks is the owner, so this refuses them themselves too: a workspace always keeps its owner.
    if (member!.role === "owner") return no("The owner stays: a workspace always has one.");
    if (!(await removeMember(d, ws, member!.key))) return no("That teammate isn\u2019t in this workspace any more.");
    const caps = { ...((c.w.config.dailyCap ?? {}) as Record<string, number>) };
    delete caps[member!.key];
    // A link they could have kept would let them back in: it ends with them.
    // What they may have copied is offered to be changed (`Shared`), never changed by itself: tools would stop arriving.
    await updateWorkspace(d, ws, { config: { invite: undefined, removed: member!.name, ...(c.w.config.dailyCap ? { dailyCap: caps } : {}) } });
  } else if (a.do === "keepShared") {
    await updateWorkspace(d, ws, { config: { removed: undefined } });
    return { ok: true };
  } else if (a.do === "changeShared") {
    // Offered once: a second click would end what was just pasted.
    if (!c.w.config.removed) return no("This was already done. Reload the page.");
    const doors = await addressed(d, ws);
    const secret = randomBytes(32).toString("base64url");
    if (doors.length) await setSecret(d, ws, DOORS_SECRET, secret);
    const keys = await replaceReadKeys(d, ws);
    await updateWorkspace(d, ws, { config: { removed: undefined } });
    await touched(ws);
    return { ok: true, changed: { keys, addresses: doors.map((x) => ({ name: x.name, vendor: presetOf(x.preset ?? x.name)?.vendor ?? null, path: `/in/${c.w.slug}/any/${x.name}?key=${doorKey(secret, x.name)}` })) } };
  } else if (a.do === "inviteLink") {
    return { ok: true, link: await newInvite(d, c.w, me) };
  } else if (a.do === "endInvite") {
    await updateWorkspace(d, ws, { config: { invite: undefined } });
    return { ok: true };
  } else if (a.do === "slug") {
    const slug = a.slug.trim().toLowerCase();
    if (slug === c.w.slug) return { ok: true };
    if (!SLUG.test(slug)) return no("The short name takes 3 to 32 lowercase letters, digits or hyphens, and starts and ends with a letter or a digit.");
    if (RESERVED.has(slug) || !(await changeSlug(d, ws, slug))) return no(`\u201c${slug}\u201d is taken. Pick another short name.`);
  } else if (a.do === "autoAdd") {
    await updateWorkspace(d, ws, { config: { autoAdd: a.on } });
  } else if (a.do === "deleteWorkspace") {
    // Typed as it is, to the letter: the short name, the one thing nobody types by accident.
    if (a.confirm.trim() !== c.w.slug) return no(`Type ${c.w.slug} to delete this workspace.`);
    await eraseWorkspace(d, ws);
    await touched(ws);
    return { ok: true, deleted: true };
  } else if (a.do === "workspace") {
    const name = a.name.trim();
    const timezone = a.timezone.trim();
    if (!name || name.length > 80) return no("Name the workspace in 1 to 80 characters.");
    if (!validZone(timezone)) return no("That isn\u2019t a time zone. Try one like Europe/Paris.");
    await updateWorkspace(d, ws, { name, ...(timezone !== c.cfg.timezone ? { config: { timezone } } : {}) });
  }
  // The board kept for this revision of the book is stale: caps, members and the time zone change what it shows.
  await touched(ws);
  return { ok: true };
}
