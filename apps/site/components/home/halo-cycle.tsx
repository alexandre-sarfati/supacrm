"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motionWelcome } from "@/lib/motion";

/**
 * THE HERO TURNS THROUGH ITS PEOPLE. The server draws every person stacked in one place, the first one on
 * (`data-on`); every `every` ms the next one cross-fades in and its ring fills again (app/globals.css). Nothing turns
 * out of sight (`data-paused`), nor with less motion asked: then the first person stays.
 */
export function HaloCycle({ children, className = "", every }: { children: ReactNode; className?: string; every: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setPaused(!entries.at(-1)!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || paused || !motionWelcome()) return;
    const timer = window.setInterval(() => {
      const people = [...el.querySelectorAll<HTMLElement>("[data-person]")];
      const at = people.findIndex((p) => p.hasAttribute("data-on"));
      const next = (at + 1) % people.length;
      people.forEach((p, i) => p.toggleAttribute("data-on", i === next));
    }, every);
    return () => window.clearInterval(timer);
  }, [paused, every]);
  return (
    <div ref={ref} className={className} data-paused={paused ? "" : undefined}>
      {children}
    </div>
  );
}
