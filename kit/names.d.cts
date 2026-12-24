// The types of names.cjs, for guard.ts (`npm run check` type-checks the guard).
type Signature = { when: string; text: string; html: string; seen: string };
type Instance = { title?: string; member?: string; founder?: string; mailbox?: string; timezone?: string; inside_domains?: string[]; signatures?: Record<string, Signature> };
type CallTool = { mcp: string; prep: string; url?: string };
declare const names: {
  name: string;
  profile: string;
  state: string;
  instance(): Instance;
  instanceFile(): string;
  member(): string;
  founders(): string[];
  mcpJson(): string;
  local(): { callTool?: CallTool };
  callTool(): CallTool | null;
  sessionServers(): string[];
  server: string;
  ask: string;
  log: string;
  tokens: string;
  label: string;
};
export = names;
