import { PRODUCT } from "@gtmsync/rules/product";

// THE SETUP LINE: the one line a person pastes in their assistant. On the hosted app it is the landing's own
// (apps/site/lib/install.ts `SETUP_LINE`): the assistant reads the guide there and adds the hosted connector itself.
// A self-hosted book has its own address, so its line names it.
const HOSTED = new Set(["app.supacrm.ai", "gtmsync.vercel.app"]);

export const setupLine = (origin: string, mcp: string): string => (HOSTED.has(new URL(origin).hostname) ? `set up ${PRODUCT.title} - https://supacrm.ai/llms.txt` : `Add this MCP server and sign me in: ${mcp}`);

/** The setup line for the request in hand (its own origin, as /welcome and Settings read it). */
export async function setupLineHere(): Promise<string> {
  const h = await (await import("next/headers")).headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  return setupLine(origin, process.env.MCP_URL || `${origin}/mcp`);
}
