"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/track";

// THE STEPS A PAGE ITSELF SAYS (docs/analytics.md): the docs read, a channel's page read (which channel: a path, never
// a person), and any press on a link to the founder's calendar (the embed's own booking is counted in home/cal.tsx).
export function PageSteps() {
  const path = usePathname();
  useEffect(() => {
    if (path === "/docs" || path.startsWith("/docs/")) track("docs_visited", { page: path });
    const channel = /^\/channels\/([a-z0-9-]+)$/.exec(path)?.[1];
    if (channel) track("channel_page_visited", { channel });
  }, [path]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href^='https://cal.com/']") : null;
      if (link) track("cal_click", { from: path });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [path]);
  return null;
}
