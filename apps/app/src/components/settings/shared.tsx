"use client";

import { useState } from "react";
import type { Changed, Shared } from "@gtmsync/core/http/settings";
import { Button } from "../ui/button";
import { CopyLine } from "./copy-line";
import { Failed, useAct } from "./keys";

const and = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

/** After a member is removed: what they may have copied, changed in one step when the owner says so, never by itself. */
export function SharedSecrets({ shared, origin }: { shared: Shared | null; origin: string }) {
  const change = useAct();
  const keep = useAct();
  const [changed, setChanged] = useState<Changed | null>(null);

  if (changed) {
    return (
      <div role="status" className="animate-rise space-y-4 rounded-lg bg-wash p-4">
        <p className="text-sm font-medium text-ink">Changed. The old ones no longer open. Paste the new ones now: the keys are shown only once.</p>
        {changed.addresses.map((a) => (
          <div key={a.name}>
            <p className="text-sm text-ink">Channel <b>{a.name}</b>: paste this address in {a.vendor ?? "the tool that sends to it"}, in place of the old one.</p>
            <CopyLine text={`${origin}${a.path}`} label={`The address of ${a.name}`} className="mt-1.5" />
          </div>
        ))}
        {changed.addresses.length > 0 && <p className="text-sm text-ink-2">If a tool also signs its calls with the key, give it the new one: the part after <code className="font-mono">?key=</code>. Until a tool has its new address, what it sends is refused, and may not be sent again. The new addresses also stay on the Channels page.</p>}
        {changed.keys.map((k) => (
          <div key={k.label}>
            <p className="text-sm text-ink">Read key <b>{k.label}</b>: paste it in the server or script that used the old one, and send your team a new link if they opened the board with it.</p>
            <CopyLine text={k.key} label={`The read key ${k.label}`} className="mt-1.5" />
          </div>
        ))}
        <Button variant="ghost" size="md" onClick={() => setChanged(null)} className="-ml-3 text-ink hover:bg-ink/10 hover:text-ink">I pasted them</Button>
      </div>
    );
  }
  if (!shared) return null;
  const what = [
    ...(shared.channels.length ? [`the address${shared.channels.length > 1 ? "es" : ""} of ${and(shared.channels)}`] : []),
    ...(shared.readKeys.length ? [`the workspace’s read key${shared.readKeys.length > 1 ? "s" : ""} (${and(shared.readKeys)})`] : []),
  ];
  return (
    <div role="group" aria-label="What they may have copied" className="animate-rise rounded-lg border border-row bg-wash p-4">
      <p className="text-sm font-medium text-ink">{shared.after} is out. They may still have a copy of {and(what)}.</p>
      <p className="mt-1 text-sm text-ink-2">
        You can change {what.length > 1 || shared.channels.length + shared.readKeys.length > 1 ? "them" : "it"} now. The old ones stop at once:
        {shared.channels.length > 0 && " each tool that sends to a channel needs its new address pasted in, and what it sends before that is refused."}
        {shared.readKeys.length > 0 && " Whatever reads your board with the read key needs the new one."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="md" loading={change.pending} disabled={keep.pending} onClick={() => change.run({ do: "changeShared" }, (r) => { if (r.ok && r.changed) setChanged(r.changed); })}>Change now</Button>
        <Button variant="ghost" size="md" loading={keep.pending} disabled={change.pending} onClick={() => keep.run({ do: "keepShared" })} className="text-ink-2">Keep them as they are</Button>
      </div>
      <Failed result={change.result ?? keep.result} />
    </div>
  );
}
