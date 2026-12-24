"use client";

import { useState, useTransition } from "react";
import type { SettingsAction, SettingsResult } from "@gtmsync/core/http/settings";
import { act } from "@/app/settings/actions";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { CopyLine } from "./copy-line";
import { field, fieldLabel, list } from "./bits";

/** A change sent to the server, its pending state and what it answered. */
export function useAct() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<SettingsResult | null>(null);
  const run = (a: SettingsAction, then?: (r: SettingsResult) => void) =>
    start(async () => {
      const r = await act(a).catch((): SettingsResult => ({ ok: false, message: "Could not save. Try again." }));
      setResult(r);
      then?.(r);
    });
  return { pending, result, run, clear: () => setResult(null) };
}

export function Failed({ result }: { result: SettingsResult | null }) {
  return result && !result.ok ? <p role="alert" className="mt-2 text-sm text-destructive">{result.message}</p> : null;
}

type KeyLine = { id: string; label: string; hint: string; created: string; used: string };

/** Keys listed by their end, made here (shown once), revoked here: the member's own, or (`read`, the owner's) the workspace's read keys. */
export function Keys({ keys, read = false }: { keys: KeyLine[]; read?: boolean }) {
  const create = useAct();
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {made && (
        <div className="animate-rise rounded-lg bg-wash p-4">
          <p className="text-sm font-medium text-ink">Your key is ready. Copy it now: it is shown only once.</p>
          <CopyLine text={made} label="The key" className="mt-2.5" />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink">{read ? "Your server or script sends it as" : "Your assistant sends it as"} <code className="font-mono">Authorization: Bearer …</code></p>
            <Button variant="ghost" size="md" onClick={() => setMade(null)} className="-mr-1.5 ml-auto text-ink hover:bg-ink/10 hover:text-ink">I saved it</Button>
          </div>
        </div>
      )}
      {keys.length > 0 && (
        <ul aria-label={read ? "Read keys" : "Your keys"} className={list}>
          {keys.map((k) => <KeyRow key={k.id} k={k} read={read} />)}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) create.run({ do: read ? "createReadKey" : "createKey", label: label.trim() }, (r) => { if (r.ok && r.key) { setMade(r.key); setLabel(""); } });
        }}
      >
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            {read ? "New read key name" : "New key name"}
            <Input value={label} onChange={(e) => { setLabel(e.target.value); create.clear(); }} placeholder={read ? "e.g. our admin page" : "e.g. ChatGPT, or Cursor on my laptop"} required minLength={2} maxLength={60} autoComplete="off" disabled={create.pending} className={field} />
          </label>
          <Button type="submit" disabled={label.trim().length < 2} loading={create.pending} size="sm">{read ? "Create read key" : "Create key"}</Button>
        </div>
        <Failed result={create.result} />
      </form>
    </div>
  );
}

function KeyRow({ k, read }: { k: KeyLine; read: boolean }) {
  const revoke = useAct();
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">
          <p className="text-sm leading-5 font-medium text-ink">{k.label} <span className="ml-1 font-mono text-sm font-normal text-ink-3">{read ? "br_" : "bk_"}…{k.hint}</span></p>
          <p className="text-sm leading-5 text-ink-2">Created {k.created} · last used {k.used}</p>
        </div>
        {confirming ? (
          <div role="group" aria-label={`Revoke ${k.label}`} className="flex flex-[1_1_100%] flex-wrap items-center justify-end gap-2 sm:flex-none" onKeyDown={(e) => { if (e.key === "Escape" && !revoke.pending) setConfirming(false); }}>
            <p className="flex-[1_1_100%] text-sm text-ink sm:flex-none">Revoke it? Anything that uses it stops working at once.</p>
            <Button variant="ghost" size="md" autoFocus disabled={revoke.pending} onClick={() => setConfirming(false)} className="text-ink-2">Keep</Button>
            <Button variant="destructive" size="md" loading={revoke.pending} onClick={() => revoke.run({ do: read ? "revokeReadKey" : "revokeKey", id: k.id }, (r) => { if (!r.ok) setConfirming(false); })}>Revoke</Button>
          </div>
        ) : (
          <Button variant="ghost" size="md" onClick={() => setConfirming(true)} aria-label={`Revoke ${k.label}`} className="text-ink-2 hover:bg-destructive/5 hover:text-destructive">Revoke</Button>
        )}
      </div>
      <Failed result={revoke.result} />
    </li>
  );
}
