import { LLMS_TXT } from "@/lib/llms";

// The guide for AI assistants: lib/llms.ts.
export const dynamic = "force-static";

export function GET() {
  return new Response(LLMS_TXT, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
