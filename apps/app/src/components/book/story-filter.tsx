"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "../marks";

/**
 * The story by tool: a chip per way they were talked to, with its count; one press keeps that tool's lines, a second
 * shows everything again. The lines are the list right after it (`li[data-way]`): nothing is read again.
 */
export function StoryFilter({ ways, theirs }: { ways: { way: string; name: string; count: number }[]; theirs: number }) {
  const [only, setOnly] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current?.parentElement;
    if (!root) return;
    for (const li of root.querySelectorAll<HTMLElement>("li[data-way]")) li.hidden = only !== null && (only === "@them" ? li.dataset.said === undefined : li.dataset.way !== only);
    // A filter reads the whole story, the folded part too.
    if (only) for (const d of root.querySelectorAll<HTMLDetailsElement>("details[data-rest]")) d.open = true;
  }, [only]);
  if (ways.length < 2) return null;
  const chip = (id: string | null, label: React.ReactNode, count: number) => (
    <button key={id ?? "all"} type="button" aria-pressed={only === id} onClick={() => setOnly(only === id ? null : id)} className="chip-btn">{label}<span>{count}</span></button>
  );
  return (
    <div ref={box} role="group" aria-label="Filter the story by tool" className="mb-2 flex flex-wrap gap-1">
      {chip(null, "All", ways.reduce((sum, w) => sum + w.count, 0))}
      {ways.map((w) => chip(w.way, <><Mark way={w.way} className="size-3.5" />{w.name}</>, w.count))}
      {theirs > 0 && chip("@them", "They said", theirs)}
    </div>
  );
}
