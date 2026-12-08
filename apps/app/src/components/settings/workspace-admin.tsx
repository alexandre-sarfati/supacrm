"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { field, fieldLabel, fine } from "./bits";
import { Failed, useAct } from "./keys";

// THE WORKSPACE'S OWN SETTINGS, each one form: your name (every member), and for the owner the short name (the old
// one keeps answering), whether channels add new people, and deleting the workspace.

/** The name the board and the lines show for you. Every member changes their own. */
export function YourName({ name }: { name: string }) {
  const save = useAct();
  const [n, setN] = useState(name);
  const changed = n.trim() !== name;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.run({ do: "renameSelf", name: n }); }}>
      <fieldset disabled={save.pending} className="min-w-0">
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            Your name
            <Input value={n} onChange={(e) => { setN(e.target.value); save.clear(); }} required maxLength={80} autoComplete="name" className={field} />
          </label>
          <Button type="submit" disabled={!changed} loading={save.pending} className="px-5">Save</Button>
        </div>
      </fieldset>
      {save.result?.ok && !changed && <p role="status" className="mt-2 text-[13px] text-sure-ink">Saved.</p>}
      <Failed result={save.result} />
    </form>
  );
}

/** The workspace's short name, in its addresses. The old one keeps working, so nothing pasted elsewhere breaks. */
export function ShortName({ slug, owner }: { slug: string; owner: boolean }) {
  const save = useAct();
  const [s, setS] = useState(slug);
  const changed = s.trim().toLowerCase() !== slug;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.run({ do: "slug", slug: s }); }}>
      <fieldset disabled={!owner || save.pending} className="min-w-0">
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            Short name
            <Input value={s} onChange={(e) => { setS(e.target.value); save.clear(); }} required minLength={3} maxLength={32} pattern="[a-z0-9][a-z0-9\-]{1,30}[a-z0-9]" autoComplete="off" spellCheck={false} className={`${field} font-mono`} />
          </label>
          {owner && <Button type="submit" disabled={!changed} loading={save.pending} className="px-5">Save</Button>}
        </div>
      </fieldset>
      <p className={`${fine} mt-2`}>Addresses made with the old short name keep working.</p>
      {save.result?.ok && !changed && <p role="status" className="mt-2 text-[13px] text-sure-ink">Saved.</p>}
      <Failed result={save.result} />
    </form>
  );
}

/** "Add new people automatically": somebody a channel names and the book does not hold is added, not left to confirm. */
export function AutoAdd({ on, owner }: { on: boolean; owner: boolean }) {
  const save = useAct();
  return (
    <div>
      <label className="flex items-start gap-3 text-[15px] text-ink">
        <input
          type="checkbox"
          checked={on}
          disabled={!owner || save.pending}
          onChange={(e) => save.run({ do: "autoAdd", on: e.target.checked })}
          className="mt-1 size-4 shrink-0 accent-[var(--color-action)]"
        />
        <span>
          <span className="font-medium">Add new people automatically</span>
          <span className={`${fine} block`}>When a channel brings somebody new with an email, a phone number or a profile address, they join your people. Automatic senders (no-reply, newsletters) and anyone who could be two people still wait under To confirm.</span>
        </span>
      </label>
      <Failed result={save.result} />
      {!owner && <p className="mt-2 text-[14px] text-ink-3">Only the owner can change this.</p>}
    </div>
  );
}

/** Deleting the workspace: the owner only, by typing its short name. Everything in it goes, and every key stops. */
export function DeleteWorkspace({ slug, owner }: { slug: string; owner: boolean }) {
  const del = useAct();
  const [typed, setTyped] = useState("");
  if (!owner) return <p className="text-[14px] text-ink-3">Only the owner can delete the workspace.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        del.run({ do: "deleteWorkspace", confirm: typed }, (r) => { if (r.ok && r.deleted) window.location.assign("/login"); });
      }}
    >
      <p className={fine}>This removes the workspace and everything in it: people, conversations, channels, members and keys. It can&rsquo;t be undone.</p>
      <fieldset disabled={del.pending} className="mt-3 min-w-0">
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            <span>Type <code className="font-mono">{slug}</code> to confirm</span>
            <Input value={typed} onChange={(e) => { setTyped(e.target.value); del.clear(); }} autoComplete="off" spellCheck={false} className={`${field} font-mono`} />
          </label>
          <Button type="submit" variant="destructive" disabled={typed.trim() !== slug} loading={del.pending} className="px-5">Delete workspace</Button>
        </div>
      </fieldset>
      <Failed result={del.result} />
    </form>
  );
}
