/**
 * A BRIEF'S ONE SHAPE: eleven blocks, in this order, each one something a founder uses in the conversation. The
 * database's own facts (plan, counts, emails sent) are NOT copied here: the board shows them beside the brief. What
 * the log tool saves and what the board draws. Pure: no I/O.
 */
export const BRIEF_BLOCK_IDS = ["who", "register", "read", "open", "why_now", "goal", "hypothesis", "opener", "message", "objection", "ask"] as const;
export type BriefBlockId = (typeof BRIEF_BLOCK_IDS)[number];

export const BRIEF_BLOCK_TITLES: Record<BriefBlockId, string> = {
  who: "Who",
  register: "How to write to them",
  read: "Channels read",
  open: "Open: asked or promised, not answered",
  why_now: "Why now",
  goal: "What they want",
  hypothesis: "Hypothesis",
  opener: "First line",
  message: "Ready message",
  objection: "If they say",
  ask: "The ask",
};

/**
 * The blocks a brief cannot go without: the facts. One with no `register` and no `read` let a message leave in "vous"
 * to somebody the founder says "tu" to (2026-12-04). The words (`opener`, `message`, `ask`) are written when the
 * founder decides to act, by whoever plans that action: a brief may come without them.
 */
export const BRIEF_REQUIRED = ["who", "register", "read", "why_now", "hypothesis"] as const satisfies readonly BriefBlockId[];

/** The longest each block may be, in characters: a brief is one screen, read in a minute before a call. */
export const BRIEF_BLOCK_MAX: Record<BriefBlockId, number> = {
  who: 320,
  register: 700,
  read: 1500,
  open: 900,
  why_now: 280,
  goal: 400,
  hypothesis: 400,
  opener: 280,
  message: 1200,
  objection: 320,
  ask: 280,
};

/** What each block holds, as the assistant that writes it is told. */
export const BRIEF_BLOCK_HOLDS: Record<BriefBlockId, string> = {
  who: "Their role, and what their company sells to whom, in one or two lines, from a page you read (their site, their LinkedIn page). Name the page.",
  register:
    "How this person is written to, read in what was already exchanged with them on every channel. Five lines, each starting with its label and ending with where it was read (channel and day): `language:` the one they write in; `address:` tu or vous (or the like in their language), first name or surname; `greeting:` the greeting and the sign-off used with them; `they write:` length, emoji, voice notes, mix of languages; `we wrote:` how we last wrote to them, quoted. A line nothing was read for says `unknown: never talked`, then the default taken and whose rule it is.",
  read: "Every channel where the team may have talked to or about this person, one line each, in the order `channels` gives them: `<channel> <YYYY-MM-DD>: <what it holds: how many messages, the last one's day, who wrote it>` with the day you read it, or `<channel>: not read, <why>`. A channel with nothing in it is read and says `nothing`. Never leave one out: a channel not named is refused.",
  open: "What is asked or promised and still unanswered at the end of the record, one line each: `- ask by them:` or `- promise by us:` (and the other two), what it is, their quoted words when they are short, then the channel, the day and the id of the message. Leave out when nothing is open.",
  why_now: "What they did or what will happen, with its date, that makes this the day to contact them, and the date after which it is too late.",
  goal: "What they are trying to get from us, in the words of their own searches, ideal customer and lists: who they hunt, where, how many they kept. Leave out when they searched and wrote nothing.",
  hypothesis: "One guess at what holds them back, starting with \"Hypothesis:\", naming the two facts it rests on, then the one question that tests it.",
  opener: "The first sentence to say or write, in their language, about something they did or wrote. No greeting, no pitch, no question about how they are.",
  message: "The message ready to send after the user's edit, in their language: for an email its subject line then the body, under 90 words; for a call the first twenty seconds, word for word.",
  objection: "The pushback most likely from this person, in their words when they wrote them (a cancel reason, a reply), then the answer in one line. Leave out when nothing they wrote or did points to one.",
  ask: "The one thing to ask them for, small enough to say yes to today, and what happens right after a yes.",
};

/** Where a block's content was read: the book's own facts, or the assistant's own reading and reasoning. */
const BRIEF_INPUTS = ["book", "assistant"] as const;
type BriefInput = (typeof BRIEF_INPUTS)[number];

export type BriefBlock = {
  id: BriefBlockId;
  title: string;
  text: string;
  input: BriefInput;
};

/** Whether stored blocks are a brief of this shape (it says how they are written to, or holds a first line): one written in the twelve-block shape before it is not, and is read as no brief. */
export function isCurrentBrief(blocks: unknown): blocks is BriefBlock[] {
  return Array.isArray(blocks) && blocks.some((b) => typeof b === "object" && b !== null && "id" in b && (b.id === "register" || b.id === "opener"));
}

/** The five lines of `register`, by the label each starts with. */
export const REGISTER_PARTS = ["language", "address", "greeting", "they write", "we wrote"] as const;

/** The labels of `REGISTER_PARTS` no line of this `register` starts with. */
export function registerPartsMissing(register: string): string[] {
  const labels = new Set(register.split("\n").map((l) => l.slice(0, Math.max(0, l.indexOf(":"))).trim().toLowerCase()));
  return REGISTER_PARTS.filter((p) => !labels.has(p));
}

/** One line of `read`: a channel, the day it was read (null: not read), and what it held or why it was not read. */
export type ChannelRead = { channel: string; readOn: string | null; said: string };

const READ_LINE = /^([a-z][a-z0-9_-]*)(?: (\d{4}-\d{2}-\d{2}))?: (.+)$/;

/** The lines of a `read` block, and the ones that are not `<channel> <day>: …` or `<channel>: not read, …`. */
export function channelsRead(read: string): { lines: ChannelRead[]; unreadable: string[] } {
  const lines: ChannelRead[] = [];
  const unreadable: string[] = [];
  for (const raw of read.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = READ_LINE.exec(raw);
    if (!m || (!m[2] && !m[3]!.startsWith("not read"))) unreadable.push(raw);
    else lines.push({ channel: m[1]!, readOn: m[2] ?? null, said: m[3]! });
  }
  return { lines, unreadable };
}
