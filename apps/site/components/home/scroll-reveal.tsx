"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * MOTION ON SCROLL, ONCE. Every piece draws its final state on the server, so a page with no script, a crawler or a
 * reader who asked for less motion reads it at once; the motion only starts after hydration, the first time the piece
 * scrolls into view.
 *
 * Calls `onIn` the first time `ref` scrolls into view, and returns whether motion is on for it (false on the server,
 * without an observer, with reduced motion or for a crawler: the piece then stays as the server drew it).
 */
export function useFirstInView(ref: RefObject<Element | null>, onIn: () => void, rootMargin = "0px 0px -5% 0px"): boolean {
  const [on, setOn] = useState(false);
  const cb = useRef(onIn);
  cb.current = onIn;
  useEffect(() => {
    const el = ref.current;
    if (!el || !motionWelcome()) return;
    // A piece already on screen when the page wakes stays as drawn: it never vanishes to come back.
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    setOn(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        cb.current();
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return on;
}

/**
 * Rises into place the first time it scrolls into view. Inside it, every element marked `data-arrive` comes in after
 * it, one by one, in the order its `--arrive` index says (a row's cells, a list's lines).
 */
export function ScrollReveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "figure" | "li" }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const on = useFirstInView(ref, () => setInView(true));
  return (
    <Tag
      ref={ref as never}
      className={`sm-reveal ${className}`}
      data-motion={on ? "on" : undefined}
      data-in={inView ? "" : undefined}
      style={{ ["--sm-delay" as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
