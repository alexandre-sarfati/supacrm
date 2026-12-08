"use client";

import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { field, fieldLabel } from "./bits";
import { Failed, useAct } from "./keys";

/** The workspace's name and its time zone (what "today" and "late" are counted in); the owner's to change. */
export function WorkspaceForm({ name, timezone, owner }: { name: string; timezone: string; owner: boolean }) {
  const save = useAct();
  const [n, setN] = useState(name);
  const [tz, setTz] = useState(timezone);
  // The browser's own list of zones, once it runs (the server's may differ by a name or two).
  const [zones, setZones] = useState<string[]>([]);
  useEffect(() => setZones(Intl.supportedValuesOf("timeZone")), []);
  const changed = n.trim() !== name || tz.trim() !== timezone;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.run({ do: "workspace", name: n, timezone: tz });
      }}
    >
      <fieldset disabled={!owner || save.pending} className="min-w-0">
        <legend className="sr-only">Workspace</legend>
        <div className="grid items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className={fieldLabel}>
            Name
            <Input value={n} onChange={(e) => { setN(e.target.value); save.clear(); }} required maxLength={80} autoComplete="off" className={field} />
          </label>
          <label className={fieldLabel}>
            Time zone
            <Input value={tz} onChange={(e) => { setTz(e.target.value); save.clear(); }} list="time-zones" required autoComplete="off" spellCheck={false} className={field} />
            <datalist id="time-zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
          </label>
          {owner && <Button type="submit" disabled={!changed} loading={save.pending} className="px-5">Save</Button>}
        </div>
      </fieldset>
      {save.result?.ok && !changed && <p role="status" className="mt-2 text-[13px] text-ink">Saved.</p>}
      <Failed result={save.result} />
      {!owner && <p className="mt-2 text-[14px] text-ink-3">Only the owner can change these.</p>}
    </form>
  );
}
