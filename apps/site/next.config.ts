import path from "node:path";
import type { NextConfig } from "next";

// - outputFileTracingRoot and turbopack.root: the monorepo root, so file tracing starts where the lockfile is.
// - productionBrowserSourceMaps false: the code is public in the repo, not on the site's domain.
// - noindex on /_next/static: every deploy mints new asset URLs that otherwise pile up in Search Console.
// - the security headers on every answer: no MIME sniffing, no framing of the site by another, a short referrer.
// - /compare/<crm> was one page per CRM until 2026-12-08: each now sends to its part of the one /compare page.
// - /channels/<tool> was one page per tool until 2026-12-08: each now sends to its part of the one /channels page.
//   Both leave the page's own share card (/<page>/opengraph-image) alone.
// - devIndicators false: a screen shot in dev is the page and nothing else.
// - globalNotFound: the 404 is app/global-not-found.tsx, drawn outside the root layout, so no page carries it.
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
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/compare/:crm((?!opengraph-image)[^/]+)", destination: "/compare#:crm", permanent: true },
      { source: "/channels/:tool((?!opengraph-image)[^/]+)", destination: "/channels#:tool", permanent: true },
    ];
  },
};

export default nextConfig;
