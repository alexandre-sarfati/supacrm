"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** How often the page looks, and for how long. */
const LOOK_MS = 4_000;
const GIVE_UP_MS = 15 * 60_000;

/**
 * WAITING FOR THE ASSISTANT: while the welcome says "Waiting", it reads itself again every few seconds (only while
 * the tab is in view), so the step turns to Connected the moment the assistant's first call lands. No reload to press.
 */
export function WaitForAssistant() {
  const router = useRouter();
  useEffect(() => {
    const start = Date.now();
    const tick = window.setInterval(() => {
      if (Date.now() - start > GIVE_UP_MS) window.clearInterval(tick);
      else if (document.visibilityState === "visible") router.refresh();
    }, LOOK_MS);
    return () => window.clearInterval(tick);
  }, [router]);
  return null;
}
