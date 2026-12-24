import { MCP_URL, PRODUCT_NAME, REPO_URL, SITE_URL } from "@/lib/site";

// HOW AN ASSISTANT GETS SUPACRM. One setup line for every assistant (`SETUP_LINE`): pasted in a new chat, the assistant
// reads llms.txt and adds supacrm itself, or tells you the two clicks only you can make. Then, per assistant, the exact
// line to add it by hand. Read by the setup window (components/home/setup.tsx), the docs and llms.txt, so the three
// always say the same thing. Every way signs in with OAuth: a sign-in page opens on first use, no key to paste.
/**
 * RUNNING IT YOURSELF: the lines of the README's "Self-host in a minute", without their comments. The README is where a
 * stranger follows them, so a test holds the two to the same lines and each command to one that exists.
 */
export const SELF_HOST = [
  `git clone ${REPO_URL} && cd ${PRODUCT_NAME}`,
  "pnpm install",
  "PG_PORT=5432 docker compose up -d --wait postgres",
  "cp .env.example .env",
  "pnpm cli migrate",
  "pnpm cli workspace demo --from instances/demo",
  "pnpm demo",
  "pnpm cli key demo alexandre",
  "pnpm dev",
].join("\n");
/** The shortest try, Docker only, with the invented people: the README's first block, without its comments. */
export const SELF_HOST_TRY = [
  `git clone ${REPO_URL} && cd ${PRODUCT_NAME}`,
  "docker compose up -d --wait",
  `docker compose exec ${PRODUCT_NAME} pnpm -s cli key demo alexandre`,
].join("\n");
/** Where a copy somebody runs serves the two tools. */
export const SELF_HOST_MCP = "http://localhost:3405/mcp";

export const SETUP_LINE = `set up ${PRODUCT_NAME} - ${SITE_URL}/llms.txt`;

export type Assistant = {
  id: string;
  name: string;
  logo: string;
  /** Lives in a browser or a chat app: it cannot add a server itself, you add the connector. */
  hosted: boolean;
  /** The exact line to add it by hand, and what to do with it. */
  line: string;
  kind: "address" | "command" | "config";
  steps: string;
  /** what limits adding it, said wherever the steps are */
  note?: string;
};

const SLUG = PRODUCT_NAME;

/** WHO CAN ADD IT IN CHATGPT, one wording for every place that tells somebody to (the app, the README and docs/connect.md
 *  carry a copy the site's test holds equal). OpenAI's two pages do not agree, so both are said. */
export const CHATGPT_PLANS = "Which ChatGPT plans can add it: OpenAI’s help page says Business, Enterprise and Edu only; its pricing page shows “Developer mode (beta)” on Plus and Pro, not on Free or Go (both read on 24 December 2026). We have not tried it on a Plus account.";
export const CHATGPT_PLANS_SOURCES = [
  { href: "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt", label: "OpenAI help: custom MCP servers" },
  { href: "https://chatgpt.com/pricing/", label: "OpenAI: ChatGPT plans" },
] as const;

export const ASSISTANTS: readonly Assistant[] = [
  {
    id: "claude",
    name: "Claude",
    logo: "/agents/claude.svg",
    hosted: true,
    line: MCP_URL,
    kind: "address",
    steps: "In Claude, open Customize, then Connectors. Press Add, then Add custom connector. Paste the address, click Add, then Connect and sign in.",
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    logo: "/agents/chatgpt.svg",
    hosted: true,
    line: MCP_URL,
    kind: "address",
    steps: "On chatgpt.com, open Plugins, press +, then Add custom MCP server. Paste the address, choose OAuth, accept the warning, then Create as a plugin and sign in.",
    note: CHATGPT_PLANS,
  },
  {
    id: "claude-code",
    name: "Claude Code",
    logo: "/agents/claude-code.svg",
    hosted: false,
    line: `claude mcp add --transport http ${SLUG} ${MCP_URL}`,
    kind: "command",
    steps: "Run it in your terminal. Then type /mcp in Claude Code and pick Authenticate.",
  },
  {
    id: "codex",
    name: "Codex",
    logo: "/agents/codex.svg",
    hosted: false,
    line: `codex mcp add ${SLUG} --url ${MCP_URL}`,
    kind: "command",
    steps: `Run it in your terminal. Then run codex mcp login ${SLUG} and sign in.`,
  },
  {
    id: "cursor",
    name: "Cursor",
    logo: "/agents/cursor.svg",
    hosted: false,
    line: `{"mcpServers":{"${SLUG}":{"url":"${MCP_URL}"}}}`,
    kind: "config",
    steps: "Paste it in ~/.cursor/mcp.json, or in Settings, then MCP, then Add a custom server. Cursor asks you to sign in.",
  },
  {
    id: "vscode",
    name: "VS Code",
    logo: "/agents/vscode.svg",
    hosted: false,
    line: `code --add-mcp '{"name":"${SLUG}","type":"http","url":"${MCP_URL}"}'`,
    kind: "command",
    steps: "Run it in your terminal. VS Code asks you to sign in the first time Copilot uses it.",
  },
  {
    id: "windsurf",
    name: "Windsurf",
    logo: "/agents/windsurf.svg",
    hosted: false,
    line: `{"mcpServers":{"${SLUG}":{"serverUrl":"${MCP_URL}"}}}`,
    kind: "config",
    steps: "Paste it in ~/.codeium/windsurf/mcp_config.json (Cascade, then MCP servers, then View raw config). Refresh, then sign in.",
  },
];

/** The last screen of the setup window, in the name of their assistant ("your assistant" for another one). */
export function pasteSteps(a: Assistant | null): { title: string; steps: [string, string, string] } {
  const name = a?.name ?? "your assistant";
  const Name = a?.name ?? "Your assistant";
  return {
    title: `Now paste it in ${name}`,
    steps: [
      a?.hosted ? `Open ${name}, in a new chat` : `Open ${name}`,
      "Paste the line (Cmd+V or Ctrl+V) and send it",
      a?.hosted ? `${Name} shows you where to add ${SLUG}. Sign in, and it remembers everyone` : `${Name} adds ${SLUG} and opens the sign-in. Sign in, and it remembers everyone`,
    ],
  };
}
