"use client";

import { useState, useTransition } from "react";
import type { SettingsAction, SettingsResult } from "@gtmsync/core/http/settings";
import { act } from "@/app/settings/actions";
import { cn } from "@/lib/utils";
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
  return result && !result.ok ? <p role="alert" className="mt-2 text-[13px] text-destructive">{result.message}</p> : null;
}

type KeyLine = { id: string; label: string; hint: string; created: string; used: string };

/** The member's own personal keys: listed by their end, made here (shown once), revoked here. */
export function Keys({ keys }: { keys: KeyLine[] }) {
  const create = useAct();
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {made && (
        <div className="animate-rise rounded-xl bg-wash p-4">
          <p className="text-[15px] font-medium text-ink">Your key is ready. Copy it now: it is shown only once.</p>
          <CopyLine text={made} label="The key" className="mt-2.5" />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-ink">Your assistant sends it as <code className="font-mono">Authorization: Bearer …</code></p>
            <Button variant="ghost" size="sm" onClick={() => setMade(null)} className="-mr-1.5 ml-auto px-3 text-[13px] text-ink hover:bg-ink/10 hover:text-ink">I saved it</Button>
          </div>
        </div>
      )}
      {keys.length > 0 && (
        <ul aria-label="Your keys" className={list}>
          {keys.map((k) => <KeyRow key={k.id} k={k} />)}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (label.trim()) create.run({ do: "createKey", label: label.trim() }, (r) => { if (r.ok && r.key) { setMade(r.key); setLabel(""); } });
        }}
      >
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            New key name
            <Input value={label} onChange={(e) => { setLabel(e.target.value); create.clear(); }} placeholder="e.g. ChatGPT, or Cursor on my laptop" required minLength={2} maxLength={60} autoComplete="off" disabled={create.pending} className={field} />
          </label>
          <Button type="submit" disabled={label.trim().length < 2} loading={create.pending} className="px-5">Create key</Button>
        </div>
        <Failed result={create.result} />
      </form>
    </div>
  );
}

function KeyRow({ k }: { k: KeyLine }) {
  const revoke = useAct();
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">
          <p className="text-[15px] leading-5 font-medium text-ink">{k.label} <span className="ml-1 font-mono text-[13px] font-normal text-ink-3">bk_…{k.hint}</span></p>
          <p className="text-[13px] leading-[18px] text-ink-2">Created {k.created} · last used {k.used}</p>
        </div>
        {confirming ? (
          <div role="group" aria-label={`Revoke ${k.label}`} className="flex flex-[1_1_100%] flex-wrap items-center justify-end gap-2 sm:flex-none" onKeyDown={(e) => { if (e.key === "Escape" && !revoke.pending) setConfirming(false); }}>
            <p className="flex-[1_1_100%] text-[13px] text-ink sm:flex-none">Revoke it? Anything that uses it stops working at once.</p>
            <Button variant="ghost" size="sm" autoFocus disabled={revoke.pending} onClick={() => setConfirming(false)} className="px-3.5 text-[13px] text-ink-2">Keep</Button>
            <Button variant="destructive" size="sm" loading={revoke.pending} onClick={() => revoke.run({ do: "revokeKey", id: k.id }, (r) => { if (!r.ok) setConfirming(false); })} className="px-3.5 text-[13px]">Revoke</Button>
          </div>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} aria-label={`Revoke ${k.label}`} className={cn("px-3.5 text-[13px] text-ink-2 hover:bg-destructive/5 hover:text-destructive")}>Revoke</Button>
        )}
      </div>
      <Failed result={revoke.result} />
    </li>
  );
}
