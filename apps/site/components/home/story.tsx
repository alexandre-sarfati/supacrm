"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * THE STORY ON SCROLL: the picture stays on screen while its three steps scroll past, and it shows the step being
 * read (`data-step` on the root; app/globals.css `.story` draws each). The server draws the last step, everything
 * said: a page without script, a reader who asked for less motion or a crawler reads the whole picture at once.
 */
export function Story({ steps, children }: { steps: readonly { title: string; line: string }[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    const el = root.current;
    const stage = el?.querySelector<HTMLElement>(".story-stage");
    if (!el || !stage) return;
    const motion = motionWelcome();
    const wide = window.matchMedia("(min-width: 900px)");
    const items = [...el.querySelectorAll<HTMLElement>("[data-story-step]")];
    // ON A PHONE the picture sticks under the bar and the steps pass below it: only when a step can be read whole in
    // the room left under the picture. On a short screen the picture stands whole and the steps follow it (`data-flat`).
    // Sized on the window's width, never on its height alone: a browser bar sliding away must not move the page.
    let room = 0;
    let flat = false;
    let width = -1;
    let under = 0;
    const measure = (force = false) => {
      if (!force && window.innerWidth === width) return;
      width = window.innerWidth;
      if (wide.matches) {
        flat = false;
        el.style.removeProperty("--story-room");
      } else {
        under = (parseFloat(getComputedStyle(el).getPropertyValue("--bar-h")) || 56) + stage.offsetHeight;
        room = window.innerHeight - under;
        flat = room < 150;
        el.style.setProperty("--story-room", `${Math.max(0, room)}px`);
      }
      el.toggleAttribute("data-flat", flat);
    };
    let frame = 0;
    const read = () => {
      frame = 0;
      measure();
      if (!motion) return;
      if (flat) return setStep(null);
      // The step being read: the last one whose top has come up into the screen's lower part (under the picture on a phone).
      const line = wide.matches ? window.innerHeight * 0.72 : under + room * 0.62;
      let at = 0;
      items.forEach((it, i) => {
        if (it.getBoundingClientRect().top < line) at = i;
      });
      setStep(at);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    // The picture's own height changes when its font lands: measure again then.
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { measure(true); onScroll(); });
    sized?.observe(stage);
    measure(true);
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      sized?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={root} className="story" data-step={step ?? undefined}>
      <div className="story-stage">{children}</div>
      <ol className="story-steps">
        {steps.map((s, i) => (
          <li key={s.title} data-story-step="" data-on={step === null || step === i ? "" : undefined}>
            <span aria-hidden className="story-n">{i + 1}</span>
            <h3 className="headline m-0 story-t">{s.title}</h3>
            <p className="m-0 mt-2 max-w-[26rem] t-lead text-ink-2">{s.line}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
