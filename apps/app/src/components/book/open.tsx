"use client";

import { createContext, useCallback, useContext, useEffect, useTransition, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn, typing } from "@/lib/utils";
import { besideSheet, besideWideSheet, SheetSkeleton } from "../ui/sheet";

export { SheetSkeleton };

// Opening a person is a change of address (`?p=`): the board stays where it was (no scroll), and the panel shows
// its skeleton from the click until the person is read.
const Opening = createContext<{ pending: boolean; go: (href: string) => void }>({ pending: false, go: () => {} });

export function OpenProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = useCallback((href: string) => start(() => router.push(href, { scroll: false })), [router]);
  return <Opening.Provider value={{ pending, go }}>{children}</Opening.Provider>;
}

const useOpening = () => useContext(Opening);

/** A link that opens a person beside the list; a modified click keeps the browser's own (new tab, new window). */
export function OpenLink({ href, className, children, current, label, find }: { href: string; className?: string; children: ReactNode; current?: boolean; label?: string; /** What the page's search box matches it by: name and company. */ find?: string }) {
  const { go } = useOpening();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(href);
  }
  return (
    <Link href={href} scroll={false} onClick={onClick} aria-current={current ? "true" : undefined} aria-label={label} className={className} data-find={find?.toLowerCase()}>
      {children}
    </Link>
  );
}

/** The panel's place: the person, or their skeleton while the next one is read; `open` when one is asked for. */
export function SheetSlot({ open, children, skeleton }: { open: boolean; children: ReactNode; skeleton: ReactNode }) {
  const { pending } = useOpening();
  if (pending) return skeleton;
  return open ? children : null;
}

/** The page beside the panel keeps its room for it on a laptop. */
export function BesideSheet({ open, wide, children, className }: { open: boolean; /** The sheet beside is the wide one. */ wide?: boolean; children: ReactNode; className?: string }) {
  const { pending } = useOpening();
  return <div className={cn(className, (open || pending) && (wide ? besideWideSheet : besideSheet))}>{children}</div>;
}

/** A new person is read from the top. */
export function TopOn({ id }: { id: string }) {
  useEffect(() => { window.scrollTo(0, 0); }, [id]); // braces: scrollTo answers a promise in some browsers
  return null;
}

/** The panel's keys: Esc closes, → or j the next person, ← or k the previous one. */
export function PanelKeys({ close, prev, next }: { close: string; prev: string | null; next: string | null }) {
  const { go } = useOpening();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
      const to = event.key === "Escape" ? close : event.key === "ArrowRight" || event.key === "j" ? next : event.key === "ArrowLeft" || event.key === "k" ? prev : null;
      if (!to) return;
      event.preventDefault();
      go(to);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, prev, next, go]);
  return null;
}

/** The list's keys: `/` finds somebody, j the next row, k the one before, h and l the stage before and after on the board; Enter opens it. With a person open, their panel has j and k. */
export function BookKeys({ open }: { open: boolean }) {
  // On a phone the board shows a stage a screen: it opens on the first one somebody is in, and the pill of the stage in
  // view is lit as the board is swiped.
  useEffect(() => {
    const board = document.querySelector<HTMLElement>(".board");
    const strip = document.querySelector<HTMLElement>(".stage-pills");
    if (!board || !strip || !window.matchMedia("(max-width: 899px)").matches) return;
    if (board.scrollLeft === 0) board.querySelector<HTMLElement>(".stage:has(.deal)")?.scrollIntoView({ inline: "start", block: "nearest", behavior: "instant" });
    const shown = new Set<Element>();
    const stages = [...board.querySelectorAll(":scope > [id]")];
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) shown.add(e.target); else shown.delete(e.target);
      // The leftmost stage in full view is the one named.
      const id = stages.find((s) => shown.has(s))?.id;
      if (!id) return;
      for (const a of strip.querySelectorAll<HTMLAnchorElement>("a")) {
        const on = a.hash === `#${id}`;
        if (on && !a.hasAttribute("aria-current")) strip.scrollTo({ left: a.offsetLeft - strip.offsetLeft - 12, behavior: "smooth" });
        a.toggleAttribute("aria-current", on);
      }
    }, { root: board, threshold: 0.6 });
    for (const s of stages) seen.observe(s);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (typing(event.target)) {
        if (event.key === "Escape") event.target.blur();
        return;
      }
      if (event.key === "/") {
        const search = document.querySelector<HTMLInputElement>('input[name="q"]');
        if (!search) return;
        event.preventDefault();
        search.focus();
        search.select();
        return;
      }
      if (open) return;
      const side = event.key === "l" ? 1 : event.key === "h" ? -1 : 0;
      if (side) {
        // The first card of the next stage that has one.
        const cards = ".deal[href]:not([hidden]), .end-row[href]:not([hidden])";
        const stages = [...document.querySelectorAll<HTMLElement>(".board .stage")].filter((s) => s.querySelector(cards));
        if (!stages.length) return;
        event.preventDefault();
        const here = stages.findIndex((s) => s.contains(document.activeElement));
        const stage = stages[here < 0 ? (side > 0 ? 0 : stages.length - 1) : Math.min(stages.length - 1, Math.max(0, here + side))]!;
        const card = stage.querySelector<HTMLAnchorElement>(cards)!;
        card.focus();
        card.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      const step = event.key === "j" ? 1 : event.key === "k" ? -1 : 0;
      if (!step) return;
      const rows = [...document.querySelectorAll<HTMLAnchorElement>(".today-row[href], .ppl-row[href], .deal[href], .end-row[href], .act-row[href], .sup-row[href], .lst-row[href]")].filter((r) => !r.closest("[hidden]"));
      if (!rows.length) return;
      event.preventDefault();
      const at = rows.indexOf(document.activeElement as HTMLAnchorElement);
      const to = rows[at < 0 ? (step > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + step))]!;
      to.focus();
      to.scrollIntoView({ block: "nearest" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return null;
}
