import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// - outputFileTracingRoot and turbopack.root: the monorepo root, so the workspace packages are traced and compiled.
// - transpilePackages: the workspace packages are TypeScript sources, compiled here.
// - serverExternalPackages: the pg driver stays a plain Node module, never bundled.
const root = path.join(__dirname, "../../");
// A laptop keeps its settings in the repo's one `.env` (README, "Self-host"); a variable already set wins. None on Vercel.
if (existsSync(path.join(root, ".env"))) process.loadEnvFile(path.join(root, ".env"));
const nextConfig: NextConfig = {
  outputFileTracingRoot: root,
  turbopack: { root },
  transpilePackages: ["@gtmsync/core", "@gtmsync/db", "@gtmsync/rules"],
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  // Types are checked by `pnpm check` at the root, once, for every package.
  typescript: { ignoreBuildErrors: true },
  // Nothing here is for a search engine. A page is framed only by the app itself and by the origins the host names
  // (`EMBED_ORIGINS`, space separated: a back office that shows the board); the consent page by nobody (a click there
  // would be a click here).
  headers: async () => [
    { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    { source: "/((?!oauth/).*)", headers: [{ key: "Content-Security-Policy", value: `frame-ancestors ${["'self'", ...(process.env.EMBED_ORIGINS ?? "").split(/[\s,]+/).filter((o) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(o))].join(" ")}` }] },
    { source: "/oauth/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, { key: "X-Frame-Options", value: "DENY" }] },
  ],
};

export default nextConfig;
