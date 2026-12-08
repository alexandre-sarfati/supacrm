"use client";

import { Analytics } from "@vercel/analytics/next";

// A page view is its path alone: the query (a person, a search, a filter of somebody's book) never leaves the browser.
export function PageViews() {
  return <Analytics beforeSend={(e) => ({ ...e, url: e.url.split("?")[0]! })} />;
}
