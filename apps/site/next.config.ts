import path from "node:path";
import type { NextConfig } from "next";

// - outputFileTracingRoot and turbopack.root: the monorepo root, so file tracing starts where the lockfile is.
// - productionBrowserSourceMaps false: the code is public in the repo, not on the site's domain.
// - noindex on /_next/static: every deploy mints new asset URLs that otherwise pile up in Search Console.
// - the security headers on every answer: no MIME sniffing, no framing of the site by another, a short referrer.
// - /compare/<crm> was one page per CRM until 2026-12-08: each now sends to its part of the one /compare page.
// - /channels/<tool> was one page per tool until 2026-12-08: each now sends to its part of the one /channels page.
//   Both leave the page's own share card (/<page>/opengraph-image) alone, and both answer 301 (the owner's rule;
//   `permanent: true` would answer 308).
// - devIndicators false: a screen shot in dev is the page and nothing else.
// - globalNotFound: the 404 is app/global-not-found.tsx, drawn outside the root layout, so no page carries it.
// - public/'s pictures and mark sheets keep their address across deploys: a browser keeps them an hour, then serves
//   its copy while it checks for a new one, instead of asking again on every page.
// - typescript: types are checked by `pnpm check` at the root, once, for every package.
const root = path.join(__dirname, "../../");
const nextConfig: NextConfig = {
  outputFileTracingRoot: root,
  turbopack: { root },
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  devIndicators: false,
  typescript: { ignoreBuildErrors: true },
  experimental: { globalNotFound: true },
  async headers() {
    return [
      { source: "/_next/static/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/:dir(brand|agents)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] },
      { source: "/:sheet(channels|logos).svg", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/compare/:crm((?!opengraph-image)[^/]+)", destination: "/compare#:crm", statusCode: 301 },
      { source: "/channels/:tool((?!opengraph-image)[^/]+)", destination: "/channels#:tool", statusCode: 301 },
    ];
  },
};

export default nextConfig;
