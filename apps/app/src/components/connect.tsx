import Link from "next/link";
import { PRODUCT } from "@gtmsync/rules/product";
import { CopyLine } from "./settings/copy-line";

const code = "rounded-sm bg-wash px-1.5 py-0.5 font-mono text-xs text-ink";

/** One assistant's own way in, folded: its name, then what to press. */
function Way({ name, how, open, children }: { name: string; how: React.ReactNode; open?: boolean; children?: React.ReactNode }) {
  return (
    <details open={open} className="group border-t border-line first:border-t-0">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm font-medium text-ink hover:bg-hover">
        {name}
        <span aria-hidden="true" className="font-mono text-base leading-none text-ink-3 transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm text-ink-2">
        <p>{how}</p>
        {children}
      </div>
    </details>
  );
}

// Word for word apps/site/lib/install.ts `CHATGPT_PLANS` (the site's test holds them equal).
const CHATGPT_PLANS = "Which ChatGPT plans can add it: OpenAI’s help page says Business, Enterprise and Edu only; its pricing page shows “Developer mode (beta)” on Plus and Pro, not on Free or Go (both read on 24 December 2026). We have not tried it on a Plus account.";

/**
 * CONNECT YOUR ASSISTANT, the one block that says it, on the welcome and in Settings: each assistant's own few presses,
 * the address beside them. Claude and ChatGPT cannot add a server from a chat, so their presses come first; a coding
 * tool takes the setup line and adds it itself.
 */
export function Connect({ line, mcp }: { /** The setup line (`lib/setup.ts`). */ line: string; /** The MCP address. */ mcp: string }) {
  // The name an assistant files the server under is the person's to read: the public one (docs/rename.md).
  const server = PRODUCT.title;
  const json = (entry: object) => JSON.stringify({ mcpServers: { [server]: entry } });
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2 sm:hidden">On a phone? Add it once on a computer: it then works in the app on your phone too.</p>
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <Way open name="Claude" how={<>Copy the address. At <a className="link" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Customize, Connectors</a>, press Add, then Add custom connector. Paste it, press Add, then Connect and Allow.</>}>
          <CopyLine text={mcp} label="The address" />
        </Way>
        <Way name="ChatGPT" how={<>Copy the address. At chatgpt.com/plugins, press +, then Add custom MCP server. Paste it, pick OAuth, tick the warning, press Create, then sign in. {CHATGPT_PLANS} Sources: <a className="link" href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noreferrer">OpenAI help</a>, <a className="link" href="https://chatgpt.com/pricing/" target="_blank" rel="noreferrer">ChatGPT plans</a>.</>}>
          <CopyLine text={mcp} label="The address" />
        </Way>
        <Way name="A coding tool: paste one line" how="Claude Code, Cursor, Codex, VS Code and Windsurf add it themselves from this line.">
          <CopyLine ink text={line} label="The setup line" />
        </Way>
        <Way name="Claude Code" how="Run it in a terminal, then type /mcp in Claude Code and pick Authenticate.">
          <CopyLine text={`claude mcp add --transport http ${server} ${mcp}`} label="The Claude Code command" />
        </Way>
        <Way name="Cursor" how="Paste it in ~/.cursor/mcp.json, or in Settings, MCP, Add. Cursor asks you to sign in.">
          <CopyLine text={json({ url: mcp })} label="The Cursor entry" />
        </Way>
        <Way name="Codex" how={`Run it in a terminal, then run codex mcp login ${server} and sign in.`}>
          <CopyLine text={`codex mcp add ${server} --url ${mcp}`} label="The Codex command" />
        </Way>
        <Way name="VS Code" how="Run it in a terminal. VS Code asks you to sign in the first time Copilot uses it.">
          <CopyLine text={`code --add-mcp '${JSON.stringify({ name: server, type: "http", url: mcp })}'`} label="The VS Code command" />
        </Way>
        <Way name="An assistant that cannot sign in" how={<>It sends a personal key instead (<Link href="/settings#keys" className="link">Settings</Link>, shown once): add <code className={code}>{`"headers": {"Authorization": "Bearer bk_…"}`}</code> to its entry.</>}>
          <CopyLine text={json({ type: "http", url: mcp })} label="The entry" />
        </Way>
      </div>
    </div>
  );
}
