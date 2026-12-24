# Connect an assistant (MCP)

The server is remote: `https://mcp.supacrm.ai/mcp` (Streamable HTTP, OAuth 2.1 with PKCE and dynamic client
registration). Add it, then sign in when your assistant opens the page. On your own machine the address is
`http://localhost:3405/mcp`.

The exact steps for Claude, ChatGPT, Claude Code, Codex, Cursor, VS Code and Windsurf are on
[supacrm.ai/docs](https://supacrm.ai/docs), kept current in one place (`apps/site/lib/install.ts`). Or paste
`set up supacrm - https://supacrm.ai/llms.txt` in a new chat and your assistant does it.

Which ChatGPT plans can add it: OpenAI’s help page says Business, Enterprise and Edu only; its pricing page shows “Developer mode (beta)” on Plus and Pro, not on Free or Go (both read on 24 December 2026). We have not tried it on a Plus account.
Sources: [OpenAI help](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [ChatGPT plans](https://chatgpt.com/pricing/).

Two clients the docs do not list. Claude Desktop by its config file (it starts servers as commands, so the address
goes through `mcp-remote`):

```json
{ "mcpServers": { "supacrm": { "command": "npx", "args": ["-y", "mcp-remote", "https://mcp.supacrm.ai/mcp"] } } }
```

OMP, in `~/.omp/agent/mcp.json`:

```json
{ "mcpServers": { "supacrm": { "type": "http", "url": "https://mcp.supacrm.ai/mcp" } } }
```

On a copy you run yourself, an assistant signs in the same way: add `http://localhost:3405/mcp`, and the page it
opens takes your personal key (`pnpm cli key <workspace> <member>`). A client that cannot open a page sends the key
itself: `Authorization: Bearer bk_…`.
Two tools: `supacrm_ask` reads (one person and everything said with them, who wrote lately, a read-only SELECT);
`supacrm_log` appends about one person (`signal`, `facts`, `brief`, `done`, `correct`, `next` (a reminder you set),
`support`), signed and idempotent. Ask your assistant: *"who is Maya, and what did she say last?"*

Try it before you install: the [Glama listing](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm) runs the
server on the invented demo workspace, so you can browse both tools, read their quality score and call them in the
[MCP Inspector](https://glama.ai/mcp/inspector).

[![supacrm MCP server](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm/badges/card.svg)](https://glama.ai/mcp/servers/alexandre-sarfati/supacrm)

Optional, on your own machine: the kit (`kit/README.md`, installed with `kit/install.sh`, `kit/INSTALL.md`) is an
example of what your assistant can do with the book. It collects your mailbox and WhatsApp locally and writes a brief
before you talk to someone, in your assistant's chat. A reply goes out from your own mailbox only when you say so.

Gemini CLI: `gemini extensions install https://github.com/alexandre-sarfati/supacrm` (`gemini-extension.json`).
