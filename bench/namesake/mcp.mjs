// The smallest MCP client: one session over streamable HTTP, its tools and its instructions.
export async function mcp(url, key) {
  let id = 0, session;
  const send = async (method, params, note = false) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18", ...(key ? { authorization: `Bearer ${key}` } : {}), ...(session ? { "mcp-session-id": session } : {}) },
      body: JSON.stringify({ jsonrpc: "2.0", method, params, ...(note ? {} : { id: ++id }) }),
    });
    session = res.headers.get("mcp-session-id") ?? session;
    const body = await res.text();
    if (note) return;
    if (!res.ok) throw new Error(`${method}: ${res.status} ${body.slice(0, 300)}`);
    const data = body.startsWith("{") ? body : body.split("\n").filter((l) => l.startsWith("data:")).at(-1).slice(5);
    const msg = JSON.parse(data);
    if (msg.error) throw new Error(`${method}: ${JSON.stringify(msg.error).slice(0, 300)}`);
    return msg.result;
  };
  const hello = await send("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "namesake-test", version: "1" } });
  await send("notifications/initialized", {}, true);
  return {
    instructions: hello.instructions ?? "",
    tools: async () => (await send("tools/list", {})).tools,
    call: async (name, args) => (await send("tools/call", { name, arguments: args })).content.map((c) => c.text ?? "").join("\n"),
  };
}
