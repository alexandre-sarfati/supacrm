"use client";

import { useEffect } from "react";

// Mounted only when the host turns page views on (layout.tsx); its script is a chunk of its own, fetched then.
// A page view is its path alone: the query (a person, a search, a filter of somebody's book) never leaves the browser.
export function PageViews() {
  useEffect(() => {
    void import("@vercel/analytics").then(({ inject }) => inject({ framework: "next", beforeSend: (e) => ({ ...e, url: e.url.split("?")[0]! }) }));
  }, []);
  return null;
}
