"use client";

import { useEffect } from "react";

// THE BAR'S EYES (components/landing/site-bar.tsx): says whether the page has scrolled under the bar (`data-scrolled`:
// the paper and a hairline come in). It draws nothing and sets one attribute, read by CSS: the bar's size never changes.
export function BarSpy() {
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>("[data-site-bar]");
    if (!bar) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      bar.toggleAttribute("data-scrolled", scrollY > 8);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
