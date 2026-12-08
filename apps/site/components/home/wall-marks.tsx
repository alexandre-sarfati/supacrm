"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * THE WALL'S MARKS LOAD LAST (components/home/logo-wall.tsx). Every chip is drawn by the server with its name and an
 * empty mark of its final size, its sprite address in `data-href`; the sprite (public/logos.svg) is asked for only once
 * the wall comes within a screen of view, so it never competes with the hero's fonts and portrait. Nothing moves when it
 * arrives: the mark's box was already there.
 */
export function WallMarks({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = () => el.querySelectorAll<SVGUseElement>("use[data-href]").forEach((u) => u.setAttribute("href", u.dataset.href!));
    // The rows' second copies are drawn by the browser (wall-copy.tsx): any chip that arrives after the marks did shows its own.
    const late = new MutationObserver(show);
    const on = () => {
      show();
      late.observe(el, { childList: true, subtree: true });
    };
    if (!("IntersectionObserver" in window)) {
      on();
      return () => late.disconnect();
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        on();
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      late.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className="wall">
      {children}
    </div>
  );
}
