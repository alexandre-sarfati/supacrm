"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Avatar } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { field, fieldLabel, list } from "./bits";
import { CopyLine } from "./copy-line";
import { Failed, useAct } from "./keys";
import { SharedSecrets } from "./shared";
import type { Shared } from "@gtmsync/core/http/settings";

type TeamMember = { key: string; name: string; emails: string[]; avatar: string | null; owner: boolean; cap: number | null };

/** The workspace's members: their Google emails and daily caps; the owner changes them and adds people. */
export function Team({ members, me, owner, inviteUntil, origin, shared }: { members: TeamMember[]; me: string | null; owner: boolean; inviteUntil: string | null; origin: string; shared: Shared | null }) {
  return (
    <div className="space-y-5">
      {owner && <SharedSecrets shared={shared} origin={origin} />}
      <ul aria-label="Members" className={list}>
        {members.map((m) => <MemberRow key={m.key} m={m} me={m.key === me} owner={owner} />)}
      </ul>
      {owner && <InviteLink until={inviteUntil} origin={origin} />}
      {owner && <Invite />}
    </div>
  );
}

function MemberRow({ m, me, owner }: { m: TeamMember; me: boolean; owner: boolean }) {
  const change = useAct();
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [cap, setCap] = useState(m.cap === null ? "" : String(m.cap));
  const capChanged = cap.trim() !== (m.cap === null ? "" : String(m.cap));
  return (
    <li className="px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={m.name} src={m.avatar} size={28} />
          <span className="truncate text-sm font-semibold text-ink">{m.name}</span>
          {m.owner ? <Badge tone="outline">Owner</Badge> : <Badge>Member</Badge>}
          {me && <span className="text-sm text-ink-3">you</span>}
        </div>
        {owner ? (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              change.run({ do: "setCap", member: m.key, cap: cap.trim() ? Number(cap) : null });
            }}
          >
            <label className="flex items-center gap-1.5 text-sm text-ink-2">
              <span className="sr-only">Daily cap of {m.name}</span>
              <Input type="number" inputMode="numeric" min={1} max={100} step={1} value={cap} onChange={(e) => { setCap(e.target.value); change.clear(); }} placeholder="none" className="h-8 w-16 pointer-coarse:h-11 pointer-coarse:w-20 rounded-lg px-2 text-right text-sm tabular-nums sm:text-sm" />
              a day
            </label>
            {capChanged && <Button type="submit" size="xs" variant="outline" loading={change.pending} className="px-2.5">Save</Button>}
          </form>
        ) : (
          <span className="text-sm text-ink-2">{m.cap === null ? "No daily cap" : `${m.cap} a day`}</span>
        )}
      </div>
      <ul aria-label={`Google emails of ${m.name}`} className="mt-2 flex flex-wrap items-center gap-1.5 sm:pl-[38px]">
        {m.emails.map((e) => (
          <li key={e} className="inline-flex max-w-full items-center gap-1 rounded-full bg-wash py-0.5 pr-1 pl-2.5 font-mono text-sm text-ink-2">
            <span className="truncate">{e}</span>
            {owner && m.emails.length > 1 ? (
              <button type="button" aria-label={`Remove ${e}`} disabled={change.pending} onClick={() => change.run({ do: "removeEmail", member: m.key, email: e })} className="tap grid size-5 place-items-center rounded-full text-ink-3 hover:bg-ink/10 hover:text-ink pointer-coarse:size-7">
                <X aria-hidden="true" className="size-3" />
              </button>
            ) : <span className="w-1" />}
          </li>
        ))}
        {owner && !adding && (
          <li>
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm text-ink-2 hover:bg-ink/5 hover:text-ink pointer-coarse:min-h-11">
              <Plus aria-hidden="true" className="size-3" /> Add email
            </button>
          </li>
        )}
      </ul>
      {adding && (
        <form
          className="mt-2 flex flex-wrap items-center gap-2 sm:pl-[38px]"
          onSubmit={(e) => {
            e.preventDefault();
            change.run({ do: "addEmail", member: m.key, email }, (r) => { if (r.ok) { setEmail(""); setAdding(false); } });
          }}
        >
          <Input type="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); change.clear(); }} placeholder="name@company.com" aria-label={`Another Google email for ${m.name}`} required className="h-9 max-w-72 flex-1 rounded-lg text-sm sm:text-sm" />
          <Button type="submit" size="sm" loading={change.pending}>Add</Button>
          <Button variant="ghost" size="sm" onClick={() => { setAdding(false); change.clear(); }} className="text-ink-2">Cancel</Button>
        </form>
      )}
      <div className="sm:pl-[38px]"><Failed result={change.result} /></div>
      {owner && !m.owner && <Remove m={m} />}
    </li>
  );
}

/** The owner takes a member out, after saying yes to what stops and what stays. */
function Remove({ m }: { m: TeamMember }) {
  const remove = useAct();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-1 sm:pl-[38px]">
      {confirming ? (
        <div role="group" aria-label={`Remove ${m.name}`} className="flex flex-wrap items-center gap-2" onKeyDown={(e) => { if (e.key === "Escape" && !remove.pending) setConfirming(false); }}>
          <p className="flex-[1_1_100%] text-sm text-ink">Remove {m.name}? Their sign-in, keys and connected apps stop at once. What they wrote stays in the book. An invite link in force ends.</p>
          <Button variant="ghost" size="md" autoFocus disabled={remove.pending} onClick={() => setConfirming(false)} className="text-ink-2">Keep</Button>
          <Button variant="destructive" size="md" loading={remove.pending} onClick={() => remove.run({ do: "removeMember", member: m.key }, (r) => { if (!r.ok) setConfirming(false); })}>Remove</Button>
        </div>
      ) : (
        <Button variant="ghost" size="md" onClick={() => setConfirming(true)} aria-label={`Remove ${m.name}`} className="-ml-3 text-ink-2 hover:bg-destructive/5 hover:text-destructive">Remove from the workspace</Button>
      )}
      <Failed result={remove.result} />
    </div>
  );
}

function Invite() {
  const invite = useAct();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        invite.run({ do: "invite", name, email }, (r) => { if (r.ok) { setName(""); setEmail(""); } });
      }}
    >
      <fieldset disabled={invite.pending} className="min-w-0">
        <legend className="text-sm font-semibold text-ink">Add a teammate by email</legend>
        <div className="mt-2 grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]">
          <label className={fieldLabel}>
            Name
            <Input value={name} onChange={(e) => { setName(e.target.value); invite.clear(); }} placeholder="e.g. Marie Dupont" required maxLength={80} autoComplete="off" className={field} />
          </label>
          <label className={fieldLabel}>
            Their work email
            <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); invite.clear(); }} placeholder="marie@company.com" required autoComplete="off" className={field} />
          </label>
          <Button type="submit" disabled={!name.trim() || !email.trim()} loading={invite.pending} size="sm">Invite</Button>
        </div>
      </fieldset>
      {invite.result?.ok && <p role="status" className="mt-2 text-sm text-ink">Added. They can sign in now with that email.</p>}
      <Failed result={invite.result} />
      <p className="mt-2 text-sm text-ink-3">We don’t email them. Tell them to sign in with that address.</p>
    </form>
  );
}

/** The invitation link: whoever opens it and continues with Google becomes a member. One in force; a new one ends the last. */
function InviteLink({ until, origin }: { until: string | null; origin: string }) {
  const make = useAct();
  const end = useAct();
  const link = make.result?.ok && make.result.link ? `${origin}${make.result.link}` : null;
  return (
    <div>
      <p className="text-sm font-semibold text-ink">Invite by link</p>
      <p className="mt-0.5 text-sm leading-5 text-ink-2">One link for the whole team. Send it yourself: whoever opens it and signs in joins this workspace. It works for 7 days, and a new link replaces the old one.</p>
      {link && (
        <div className="mt-2.5 rounded-lg bg-wash p-3">
          <p className="text-sm font-medium text-ink">Copy it now: it is shown only once.</p>
          <CopyLine text={link} label="The invitation link" className="mt-2" />
        </div>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button size="md" variant="outline" loading={make.pending} onClick={() => make.run({ do: "inviteLink" })}>{until || link ? "Make a new link" : "Make a link"}</Button>
        {until && !link && <Button size="md" variant="ghost" loading={end.pending} onClick={() => end.run({ do: "endInvite" })} className="text-ink-2">Turn the link off</Button>}
        {until && !link && <span className="text-sm text-ink-3">The current link works until {new Date(until).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.</span>}
      </div>
      <Failed result={make.result} />
    </div>
  );
}
