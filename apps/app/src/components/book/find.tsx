"use client";

import { useState } from "react";

/**
 * THE PAGE'S SEARCH BOX: every letter narrows what the page shows at once (each `[data-find]`, by name and company),
 * with no wait; Enter asks the whole book. ↓ goes to the first one left, Esc clears.
 */
export function FindInput({ defaultValue }: { defaultValue: string }) {
  const [hits, setHits] = useState<number | null>(null);
  function narrow(text: string) {
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const el of document.querySelectorAll<HTMLElement>("[data-find]")) {
      el.hidden = !words.every((w) => el.dataset.find!.includes(w));
      if (!el.hidden) shown++;
    }
    // A fold that holds somebody found opens; a stage with nobody found steps aside (`[data-finding]` in the sheet).
    if (words.length) for (const d of document.querySelectorAll<HTMLDetailsElement>("details.fold, details.stage-rail")) if (d.querySelector("[data-find]:not([hidden])")) d.open = true;
    document.documentElement.toggleAttribute("data-finding", words.length > 0);
    setHits(words.length ? shown : null);
  }
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      const first = document.querySelector<HTMLElement>("[data-find]:not([hidden])");
      const link = first?.matches("a[href]") ? first : first?.querySelector<HTMLElement>("a[href]");
      if (!link) return;
      e.preventDefault();
      link.focus();
    } else if (e.key === "Escape" && e.currentTarget.value) {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.value = "";
      narrow("");
    }
  }
  return (
    <>
      <input name="q" type="search" defaultValue={defaultValue} onInput={(e) => narrow(e.currentTarget.value)} onKeyDown={onKeyDown} placeholder="Find anybody" aria-label="Find anybody by name, company or email" autoComplete="off" spellCheck={false} />
      {hits === null ? <kbd aria-hidden="true">/</kbd> : <output aria-live="polite" title="On this page; Enter searches everybody">{hits === 0 ? "none here, ↵" : hits}</output>}
    </>
  );
}
