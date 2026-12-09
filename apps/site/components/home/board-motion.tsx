"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * THE BOARD MOVES BY ITSELF, ONCE (components/home/board.tsx draws it, final state, on the server). Out of view, the
 * three people who will move wait as empty slots (`data-armed`); when the board comes into view each event is said,
 * then its person glides in from the column on the left, the stage they left, and lands. Only transform and opacity
 * move, in a slot that was always there: nothing around it shifts. A board already on screen when the page wakes, a
 * reader who asked for less motion or a crawler reads the final state.
 */
const WAIT = { start: 500, said: 900, next: 1700 } as const;

export function BoardMotion({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !motionWelcome() || !("animate" in root)) return;
    const r = root.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    const movers = [...root.querySelectorAll<HTMLElement>(".kb-card[data-m]")].sort((a, b) => Number(a.dataset.m) - Number(b.dataset.m));
    const say = (m: number | null) => root.querySelectorAll<HTMLElement>("[data-event]").forEach((e) => e.toggleAttribute("data-on", Number(e.dataset.event) === m));
    root.setAttribute("data-armed", "");
    say(null);

    const timers: number[] = [];
    const land = (card: HTMLElement) => {
      const col = card.closest(".kb-col")!;
      const was = col.previousElementSibling!.getBoundingClientRect(), now = col.getBoundingClientRect();
      const dx = was.left - now.left, dy = was.top - now.top;
      card.setAttribute("data-landed", "");
      card.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
          { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 10}px) rotate(-1.5deg) scale(1.03)`, opacity: 1, offset: 0.45 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 900, easing: "cubic-bezier(.3,.7,.2,1)" },
      );
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        movers.forEach((card, m) => {
          const at = WAIT.start + m * (WAIT.said + WAIT.next);
          timers.push(window.setTimeout(() => say(m), at), window.setTimeout(() => land(card), at + WAIT.said));
        });
      },
      { threshold: 0.35 },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      timers.forEach(window.clearTimeout);
    };
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
