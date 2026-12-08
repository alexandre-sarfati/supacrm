"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * THE STORY ON SCROLL, from 900px: the picture stays on screen beside its three steps while they scroll past, and it
 * shows the step being read (`data-step` on the root; app/globals.css `.story` draws each). The server draws the last
 * step, everything said: a phone, a page without script, a reader who asked for less motion or a crawler reads the
 * whole picture at once, above its steps, and nothing in it moves.
 */
export function Story({ steps, children }: { steps: readonly { title: string; line: string }[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || !motionWelcome()) return;
    const wide = window.matchMedia("(min-width: 900px)");
    const items = [...el.querySelectorAll<HTMLElement>("[data-story-step]")];
    let frame = 0;
    const read = () => {
      frame = 0;
      if (!wide.matches) return setStep(null);
      // The step being read: the last one whose top has come up into the screen's lower part.
      const line = window.innerHeight * 0.72;
      let at = 0;
      items.forEach((it, i) => {
        if (it.getBoundingClientRect().top < line) at = i;
      });
      setStep(at);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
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
