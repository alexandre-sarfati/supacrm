"use client";

import { createContext, useCallback, useContext, useEffect, useTransition, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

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
export function OpenLink({ href, className, children, current, label }: { href: string; className?: string; children: ReactNode; current?: boolean; label?: string }) {
  const { go } = useOpening();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(href);
  }
  return (
    <Link href={href} scroll={false} onClick={onClick} aria-current={current ? "true" : undefined} aria-label={label} className={className}>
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
export function BesideSheet({ open, children, className, room }: { open: boolean; children: ReactNode; className?: string; room: string }) {
  const { pending } = useOpening();
  return <div className={cn(className, (open || pending) && room)}>{children}</div>;
}

/** The panel's keys: Esc closes, → or j the next person, ← or k the previous one. */
export function PanelKeys({ close, prev, next }: { close: string; prev: string | null; next: string | null }) {
  const { go } = useOpening();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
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
  // On a phone the board shows one column: it opens on the first one somebody is in, never on an empty one.
  useEffect(() => {
    const board = document.querySelector<HTMLElement>(".board");
    if (!board || board.scrollLeft > 0 || !window.matchMedia("(max-width: 640px)").matches) return;
    board.querySelector<HTMLElement>(".stage:has(.deal)")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
  }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        if (event.key === "Escape") target.blur();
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
        const stages = [...document.querySelectorAll<HTMLElement>(".board .stage")].filter((s) => s.querySelector(".deal[href], .end-row[href]"));
        if (!stages.length) return;
        event.preventDefault();
        const here = stages.findIndex((s) => s.contains(document.activeElement));
        const stage = stages[here < 0 ? (side > 0 ? 0 : stages.length - 1) : Math.min(stages.length - 1, Math.max(0, here + side))]!;
        const card = stage.querySelector<HTMLAnchorElement>(".deal[href], .end-row[href]")!;
        card.focus();
        card.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      const step = event.key === "j" ? 1 : event.key === "k" ? -1 : 0;
      if (!step) return;
      const rows = [...document.querySelectorAll<HTMLAnchorElement>(".ppl-row[href], .deal[href], .end-row[href], .act-row[href], .sup-row[href]")];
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
