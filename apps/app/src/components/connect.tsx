import Link from "next/link";
import { PRODUCT } from "@gtmsync/rules/product";
import { CopyLine } from "./settings/copy-line";

const code = "rounded-sm bg-wash px-1.5 py-0.5 font-mono text-xs text-ink";

/** One assistant's own way in, folded: its name, then what to press. */
function Way({ name, how, children }: { name: string; how: React.ReactNode; children?: React.ReactNode }) {
  return (
    <details className="group border-t border-line">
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
 * CONNECT YOUR ASSISTANT, the one block that says it, on the welcome and in Settings: the line to paste, then folded,
 * the address and each assistant's own way to add it by hand.
 */
export function Connect({ line, mcp }: { /** The setup line (`lib/setup.ts`). */ line: string; /** The MCP address. */ mcp: string }) {
  // The name an assistant files the server under is the person's to read: the public one (docs/rename.md).
  const server = PRODUCT.title;
  const json = (entry: object) => JSON.stringify({ mcpServers: { [server]: entry } });
  return (
    <div className="space-y-3">
      <CopyLine ink text={line} label="The setup line" />
      <details className="group/hand overflow-hidden rounded-lg border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm font-medium text-ink hover:bg-hover">
          Add it by hand instead
          <span aria-hidden="true" className="font-mono text-base leading-none text-ink-3 transition-transform group-open/hand:rotate-45">+</span>
        </summary>
        <div className="space-y-2 border-t border-line px-4 py-4 text-sm text-ink-2">
          <p>One address for every assistant. The first call opens a sign-in page here, and you press Allow.</p>
          <CopyLine text={mcp} label="The address" />
        </div>
        <Way name="Claude" how={<>At <a className="link" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Customize, Connectors</a>, press Add, then Add custom connector. Paste the address, press Add, then Connect and Allow.</>} />
        <Way name="ChatGPT" how={<>At chatgpt.com/plugins, press +, then Add custom MCP server. Paste the address, pick OAuth, tick the warning, press Create, then sign in. {CHATGPT_PLANS} Sources: <a className="link" href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noreferrer">OpenAI help</a>, <a className="link" href="https://chatgpt.com/pricing/" target="_blank" rel="noreferrer">ChatGPT plans</a>.</>} />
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
      </details>
    </div>
  );
}
