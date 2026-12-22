import { headers } from "next/headers";
import { PRODUCT } from "@gtmsync/rules/product";

// THE SETUP LINE: the one line a person pastes in their assistant. On the hosted app it is the landing's own
// (apps/site/lib/install.ts `SETUP_LINE`): the assistant reads the guide there and adds the hosted connector itself.
// A self-hosted book has its own address, so its line names it.
const HOSTED = new Set(["app.supacrm.ai", "gtmsync.vercel.app"]);

export const setupLine = (origin: string, mcp: string): string => (HOSTED.has(new URL(origin).hostname) ? `set up ${PRODUCT.title} - https://supacrm.ai/llms.txt` : `Add this MCP server and sign me in: ${mcp}`);

/** The request's own origin, and its MCP address: the hosted connector's when there is one (`MCP_URL`, `apps/mcp`), else this app's `/mcp`. */
export async function here(): Promise<{ origin: string; mcp: string }> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const origin = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  return { origin, mcp: process.env.MCP_URL || `${origin}/mcp` };
}

/** The setup line for the request in hand. */
export async function setupLineHere(): Promise<string> {
  const { origin, mcp } = await here();
  return setupLine(origin, mcp);
}
