"use client";

import { useEffect, useState } from "react";
import { HERO_CAST } from "@/lib/channel-cast";
import { HaloPerson } from "./halo-person";

/** THE HERO'S OTHER PEOPLE, drawn once the page is up: each waits unseen for its turn (halo-cycle.tsx), so the first paint carries one. */
export function HaloRest() {
  const [up, setUp] = useState(false);
  useEffect(() => setUp(true), []);
  return up ? HERO_CAST.slice(1).map((p, i) => <HaloPerson key={p.who} p={p} pi={i + 1} />) : null;
}
