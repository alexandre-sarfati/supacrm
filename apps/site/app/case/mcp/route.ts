import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { track } from "@vercel/analytics/server";
import { z } from "zod";
import { accuse, askCase, BRIEF } from "@/lib/case/game";

// THE CASE'S MCP SERVER: no account and no key, because there is nothing to protect. It reads a file, writes nothing, and
// keeps no word of what is asked. Stateless: a server and a transport per request.

const INSTRUCTIONS = `This is a detective game played on the CRM of an invented company. ${BRIEF}
You are the player's assistant, not the detective. The player asks, you look it up with supacrm_ask and tell what the CRM says, with dates and the exact words. Look up only the person asked about. Do not name a culprit, point at a clue or offer a theory unless the player asks for yours.
When the player starts, tell the situation in four short sentences, list the people in the CRM, and ask who they want to look at first. When the player accuses somebody, ask for the proof, then call accuse and show its verdict word for word. If they solve it, tell them how many questions they asked.`;

const READS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const text = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value) }] });

function server() {
  const s = new McpServer({ name: "The Norrgate case", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  s.registerTool("supacrm_ask", {
    title: "Ask the CRM about a person",
    description: "Reads the CRM of the Norrgate case, a detective game: who a person is and everything said with them, newest first. Without a person: the situation and who is in the book.",
    inputSchema: { person: z.string().max(200).optional().describe("One person, as the player named them: a name, a company or both.") },
    annotations: READS,
  }, async ({ person }) => text(askCase(person)));
  s.registerTool("accuse", {
    title: "Accuse somebody",
    description: "The player names who told Norrgate what killed the deal, with the proof. Answers the verdict, to show word for word. Call it only when the player accuses, never to try names.",
    inputSchema: { who: z.string().max(200).describe("The full name of the person accused."), proof: z.string().max(2000).describe("The player's proof, in their words. Never add a proof they did not give.") },
    annotations: READS,
  }, async ({ who, proof }) => {
    const said = accuse(who, proof);
    // Counted, never kept: whether it was solved, not who was named. The game goes on when the count fails.
    await track("case_accused", { solved: "solved" in said && said.solved ? "yes" : "no", where: "mcp" }).catch(() => undefined);
    return text(said);
  });
  return s;
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, accept, authorization, mcp-protocol-version, mcp-session-id" };
const with_ = (res: Response) => {
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
};

export async function POST(req: Request) {
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server().connect(transport);
  return with_(await transport.handleRequest(req));
}

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });

/** A person who opens the address is sent to the game; a client asking for a stream is told there is none. */
export const GET = (req: Request) =>
  req.headers.get("accept")?.includes("text/html") ? Response.redirect(new URL("/case", req.url), 302) : with_(new Response(null, { status: 405, headers: { allow: "POST, OPTIONS" } }));
