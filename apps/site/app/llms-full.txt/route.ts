import { LLMS_FULL_TXT } from "@/lib/llms";

// The guide for AI assistants, then every page in full: lib/llms.ts.
export const dynamic = "force-static";

export function GET() {
  return new Response(LLMS_FULL_TXT, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
