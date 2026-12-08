import { AsyncLocalStorage } from "node:async_hooks";
import { after } from "next/server";
import { track } from "@vercel/analytics/server";
import { handle } from "@gtmsync/core/http/app";
import { installMeasure } from "@gtmsync/core/http/measure";

// THE WHOLE PRODUCT BUT ITS TWO TABS BEHIND ONE ROUTE: `/mcp`, the OAuth endpoints, `/view/*`, the sign-in page and the
// jobs are answered by `handle` (packages/core/src/http/app.ts), a function from a Request to a Response that the
// tests call directly. Next is the host: it gives the address, the region, the cron and the static files.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// The product's steps (a sign-up, a workspace, a first assistant call, a first event) go to Vercel Web Analytics only
// when the host turns it on (docs/analytics.md); a self-hosted copy installs nothing and `measure` does nothing. The
// caller's browser and address ride along so Vercel can tell a visitor from a bot (never the cookie); the event carries
// no person.
const asked = new AsyncLocalStorage<Record<string, string>>();
if (process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1") {
  installMeasure((name, props) => {
    const headers = asked.getStore();
    // After the answer: an event never holds up the request it describes.
    if (headers) after(() => track(name, props, { headers }));
  });
}

const route = (req: Request) =>
  asked.run({ "user-agent": req.headers.get("user-agent") ?? "", "x-forwarded-for": req.headers.get("x-forwarded-for") ?? "" }, () => handle(req));
export { route as GET, route as POST, route as OPTIONS, route as DELETE, route as HEAD };
