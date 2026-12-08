"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * THE BOARD MOVES BY ITSELF (components/home/board.tsx draws it, final state, on the server). Each mover is drawn
 * twice, where it was (`data-at="from"`, hidden) and where it is (`data-at="to"`); a step says what came in
 * (`[data-event]`), then swaps the pair and glides every card from where it stood to where it stands. Only while the
 * board is on screen, never for a reader who asked for less motion or a crawler: they read the final state.
 */
const WAIT = { start: 1400, said: 900, moved: 2600, hold: 5200, dip: 320 } as const;

export function BoardMotion({ steps, children, className = "" }: { steps: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !motionWelcome() || !("animate" in root)) return;
    const cards = () => [...root.querySelectorAll<HTMLElement>(".kb-card:not([hidden]), .kb-more")];
    const pair = (m: number, at: string) => root.querySelector<HTMLElement>(`.kb-card[data-m="${m}"][data-at="${at}"]`)!;
    // A column's count and sum, read from the people standing in it.
    const count = () =>
      root.querySelectorAll<HTMLElement>(".kb-col").forEach((col) => {
        const inIt = [...col.querySelectorAll<HTMLElement>(".kb-card:not([hidden])")];
        const sum = inIt.reduce((a, c) => a + Number(c.dataset.eur ?? 0), Number(col.dataset.extraEur ?? 0));
        col.querySelector("[data-count]")!.textContent = String(inIt.length + Number(col.dataset.extra ?? 0));
        col.querySelector("[data-sum]")!.textContent = sum ? `€${sum.toLocaleString("en-US")}` : "";
      });
    const say = (m: number | null) => root.querySelectorAll<HTMLElement>("[data-event]").forEach((e) => e.toggleAttribute("data-on", Number(e.dataset.event) === m));
    const place = (m: number, moved: boolean) => {
      pair(m, "from").hidden = moved;
      pair(m, "to").hidden = !moved;
    };

    let timer = 0;
    let seen = false;
    let step = -1; // -1: about to start over; 0..steps-1: the step to play next
    const later = (ms: number, fn: () => void) => (timer = window.setTimeout(fn, ms));

    const move = (m: number) => {
      const from = pair(m, "from").getBoundingClientRect();
      const before = new Map(cards().map((c) => [c, c.getBoundingClientRect()]));
      place(m, true);
      count();
      const to = pair(m, "to");
      for (const c of cards()) {
        const was = c === to ? from : before.get(c);
        if (!was) continue;
        const now = c.getBoundingClientRect();
        const dx = was.left - now.left, dy = was.top - now.top;
        if (!dx && !dy) continue;
        if (c === to) {
          c.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)`, zIndex: 3 },
              { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 14}px) rotate(-2.5deg) scale(1.04)`, boxShadow: "0 0 0 1.5px var(--color-rule), 0 30px 50px -20px rgb(20 19 17 / 45%)", zIndex: 3 },
              { transform: "none", zIndex: 3 },
            ],
            { duration: 900, easing: "cubic-bezier(.3,.7,.2,1)" },
          );
          c.setAttribute("data-landed", "");
        } else c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    };

    const run = () => {
      if (!seen) return;
      if (step < 0) {
        root.setAttribute("data-dip", "");
        later(WAIT.dip, () => {
          for (let m = 0; m < steps; m++) place(m, false);
          root.querySelectorAll("[data-landed]").forEach((c) => c.removeAttribute("data-landed"));
          count();
          say(null);
          root.removeAttribute("data-dip");
          step = 0;
          later(WAIT.start, run);
        });
        return;
      }
      const m = step;
      say(m);
      later(WAIT.said, () => {
        move(m);
        step = m + 1 < steps ? m + 1 : -1;
        later(step < 0 ? WAIT.hold : WAIT.moved, run);
      });
    };

    const io = new IntersectionObserver((entries) => {
      const now = entries.at(-1)!.isIntersecting;
      if (now === seen) return;
      seen = now;
      window.clearTimeout(timer);
      if (seen) later(600, run);
    }, { threshold: 0.35 });
    io.observe(root);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [steps]);
  return <div ref={ref} className={className}>{children}</div>;
}
