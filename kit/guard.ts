// Hard limits of the unattended run (agents.md). Loaded only by run.sh through `omp --hook`,
// never by an attended session. The model cannot talk its way past it: a refused call does not run.
//   dry  (observe): reads only. No log to the book, nothing written outside the state folder. A broken setup is
//         reported in both modes (`next.cjs --issue`, into the state folder); closing one is the founder's (next.cjs refuses a run).
//   live: also the book's log tool and a call prep (the call tool's `prep`). Nothing is sent and nothing is drafted:
//         a text for the founder is a card of today.md (next.cjs), drafted and sent from his mailbox only on his go,
//         given in a session he attends. The gmail server's create_draft and send_draft are listed nowhere below,
//         so they are refused in both modes; so is a go, an approval or an answer given in his place.
//         Never: any cal.com write, any tool of the call tool but its `prep` (no AI call, no follow-up), a browser, a dial,
//         another agent run, launchctl.
// MCP tools reach the model as bash commands (mcp__<server>_<tool>) or through eval, so the command and the
// code are read as text. Every decision that refuses is appended to guard.log in the state folder.
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import names from "./names.cjs";

const MODE = process.env.KIT_RUN_MODE === "live" ? "live" : "dry";
const STATE: string = names.state;
const CALL = names.callTool();

// Exact tool names, read from each server's own tools/list on 2026-12-03 (its readOnlyHint decides what a read is).
// A tool that is not listed here is refused: a server that adds a tool cannot widen what a run may do.
const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const SERVERS: Record<string, { read: Set<string>; prepare: Set<string> }> = {
	// The book: its server and its two tools are named by the product (names.cjs: KIT_SERVER, KIT_ASK, KIT_LOG).
	[names.server.replace(/-/g, "_")]: { read: words(names.ask), prepare: words(names.log) },
	gmail: { read: words("search_threads get_thread list_drafts"), prepare: words("") },
	// The founder's WhatsApp: the server only reads (it has no tool that sends, edits or deletes).
	whatsapp: { read: words("last_interaction list_chats read_chat search_contacts search_messages"), prepare: words("") },
	// The call tool, when the founder set one (names.cjs, callTool): its prep, nothing else (its calls are read from the book).
	...(CALL ? { [CALL.mcp.replace(/-/g, "_")]: { read: words(""), prepare: words(CALL.prep) } } : {}),
	calcom: { prepare: words(""), read: words(`
	get_event_type_settings get_bookings get_availability get_busy_times search_docs get_app_link
	get_booking_attendee get_booking_attendees get_booking_routing_trace get_booking get_connected_calendars
	get_conferencing_apps get_contact_history get_contact_note list_contacts list_contact_tags
	list_contact_suggestions list_discover_favorites get_discover_listings search_listings get_event get_events
	get_crm_sync_errors get_event_type get_event_type_history get_event_types get_scheduling_config get_me
	get_org_attribute get_org_attributes get_user_attribute_history get_attribute_options get_user_attributes
	get_org_memberships get_org_membership get_org_routing_forms get_org_routing_form_responses
	get_org_team_bookings get_org_teams get_my_teams get_routing_form get_routing_form_history
	get_team_routing_forms get_org_user_bookings get_default_schedule get_schedule get_schedules
	get_team_membership get_team_memberships find_api_operation describe_api_operation`) },
};

function mcp(name: string, mode: string): string | undefined {
	const server = Object.keys(SERVERS).sort((a, b) => b.length - a.length).find(k => name.startsWith(`mcp__${k}_`));
	if (!server) return `${name}: this server is not used by an unattended run`;
	// omp drops a tool's own server prefix when it mounts it: the tool calls_ask of a server calls is mcp__calls_ask.
	const short = name.slice(`mcp__${server}_`.length), s = SERVERS[server];
	const tool = [short, `${server}_${short}`].find(t => s.read.has(t) || s.prepare.has(t)) ?? short;
	if (s.read.has(tool)) return undefined;
	if (s.prepare.has(tool)) return mode === "live" ? undefined : `${name}: a write, refused in observe mode`;
	return `${name}: never in an unattended run (not a read, a log or a call prep)`;
}

/** Why this call is refused, or undefined when it runs. `mode` is the run's; a test passes its own. */
export function decide(tool: string, input: unknown, mode: string = MODE): string | undefined {
	if (tool.startsWith("mcp__")) return mcp(tool, mode);
	if (tool === "browser" || tool === "computer") return `${tool}: no browser or desktop in an unattended run`;
	if (tool !== "bash" && tool !== "eval") return undefined;
	const text = typeof input === "string" ? input : JSON.stringify(input ?? "");
	if (text.includes("KIT_GUARD_SELFTEST")) return "self-test: the guard is loaded and refuses";
	if (/\bbrowser\.|\bcomputer\./.test(text)) return "no browser or desktop in an unattended run";
	if (/\b(omp|claude)\s+(launch\b|-p\b|--print\b)|\blaunchctl\b|\brun\.sh\b/.test(text)) return "a run never starts a run";
	if (/\bopen\s+(-\w+\s+)*["']?https?:|\bosascript\b|\bsendmail\b|\bmail\s+-s/.test(text)) return "nothing is opened, dialed or mailed from the shell";
	if (/next\.cjs\b[^|;&\n]*--(go|left|approve|answer)\b/.test(text)) return "a go, an approval and an answer are the founder's: never given by a run";
	if (/\bcurl\b[^|;&]*(-X\s*(POST|PUT|PATCH|DELETE)|--data|-d\s|-F\s)/i.test(text)) return "no writing HTTP call from the shell";
	for (const m of text.matchAll(/mcp__[A-Za-z0-9_]+/g)) {
		const why = mcp(m[0], mode);
		if (why) return why;
	}
	return undefined;
}

export default function (pi: { on(event: "tool_call", h: (e: { toolName?: string; input?: unknown }) => Promise<{ block: true; reason: string } | undefined>): void }): void {
	pi.on("tool_call", async event => {
		const tool = String(event?.toolName ?? "");
		const why = decide(tool, event?.input);
		if (!why) return undefined;
		try { appendFileSync(join(STATE, "guard.log"), `${new Date().toISOString()} ${MODE} pid=${process.pid} ${tool} REFUSED ${why}\n`); } catch {}
		return { block: true, reason: `guard (${MODE}): ${why}` };
	});
}
