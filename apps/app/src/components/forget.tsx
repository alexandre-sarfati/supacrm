"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, LockOpen, MoreHorizontal, Trash2 } from "lucide-react";
import { act } from "@/app/people/actions";
import { Button, buttonVariants } from "./ui/button";

/**
 * The panel's menu. "Personal, not business" (a friend, family: a member's own call) takes them off the board and stops
 * every reader, nothing deleted; "Business again" takes it back. "Delete person" is asked twice (the item, then the red button with their name): it erases
 * them for good, and only the workspace's owner may; anybody else is told so by the book itself.
 */
export function PersonMenu({ person, name, close, personal }: { person: string; name: string; close: string; /** The channel said personal (`all`, the whole person), or null. */ personal: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"closed" | "menu" | "confirm">("closed");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state === "closed") return;
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setState("closed"); };
    // Escape closes the menu alone: the panel behind it stays open.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setState("closed"); } };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", key, true); };
  }, [state]);
  const forget = () =>
    start(async () => {
      const res = await act({ do: "forget", keys: [person] });
      if (!res.ok) return setError(res.message);
      setState("closed");
      router.push(close, { scroll: false });
    });
  const mark = () =>
    start(async () => {
      const res = await act({ do: "personal", key: person, channel: personal ?? "all", off: personal !== null });
      if (!res.ok) return setError(res.message);
      setState("closed");
    });
  return (
    <div ref={box} className="relative ml-auto">
      <button type="button" aria-haspopup="menu" aria-expanded={state !== "closed"} aria-label="More" onClick={() => { setError(null); setState(state === "closed" ? "menu" : "closed"); }} className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
        <MoreHorizontal aria-hidden="true" />
      </button>
      {state === "menu" && (
        <div role="menu" className="absolute top-10 right-0 z-20 min-w-44 rounded-lg border border-line bg-surface p-1 shadow-lg">
          <button type="button" role="menuitem" autoFocus disabled={busy} onClick={mark} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13.5px] text-ink hover:bg-wash">
            {personal ? <LockOpen aria-hidden="true" className="size-4" /> : <Lock aria-hidden="true" className="size-4" />} {personal ? "Business again" : "Personal, not business"}
          </button>
          {error && <p role="alert" className="px-2.5 py-1 text-[13px] text-destructive">{error}</p>}
          <button type="button" role="menuitem" onClick={() => setState("confirm")} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13.5px] text-destructive hover:bg-wash">
            <Trash2 aria-hidden="true" className="size-4" /> Delete person
          </button>
        </div>
      )}
      {state === "confirm" && (
        <div role="alertdialog" aria-label={`Delete ${name}`} className="absolute top-10 right-0 z-20 w-72 rounded-lg border border-line bg-surface p-3.5 shadow-lg">
          <p className="text-[14px] leading-5 font-semibold text-ink">Delete {name} for good?</p>
          <p className="mt-1 text-[13px] leading-[18px] text-ink-2">Who they are, everything said with them and their reminder are erased. This cannot be undone.</p>
          {error && <p role="alert" className="mt-2 text-[13px] text-destructive">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setState("closed")}>Cancel</Button>
            <Button variant="destructive" size="sm" loading={busy} autoFocus onClick={forget}>Delete</Button>
          </div>
        </div>
      )}
    </div>
  );
}
