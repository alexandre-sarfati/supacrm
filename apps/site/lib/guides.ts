import type { SitePage } from "@/lib/pages";
import { ASSISTANTS, CHATGPT_PLANS, CHATGPT_PLANS_SOURCES } from "@/lib/install";
import type { PersonId } from "@/lib/people";
import { LICENSE, MCP_URL, PRODUCT_NAME } from "@/lib/site";

// THE GUIDES: five long pages for the questions people ask about this new kind of CRM, one query each (the map:
// concepts/seo-map.md). /mcp-crm answers "what is an MCP CRM", /claude-crm "how do I use Claude as a CRM",
// /chatgpt-contacts-memory "how do I make ChatGPT remember my contacts",
// /mcp-connector-safety "is an MCP connector safe", /claude-shared-memory "can a team share Claude's memory". Each opens on its answer, then its In short,
// then sections a reader can act on, its questions, and the other guides. The people in the examples are the site's
// painted cast (lib/people.ts). The words live here so llms-full.txt carries the same ones (lib/llms.ts).

export type GuideSection = {
  id: string;
  h: string;
  /** the words of the heading set in the red italic */
  accent?: string;
  p: readonly string[];
  /** a list under the paragraphs: a ticked list, or numbered steps with a short title each */
  list?: { kind: "checks" | "steps"; items: readonly { h?: string; p: string }[] };
  /** words the reader copies whole, under the paragraphs */
  paste?: { label: string; text: string };
  /** one example exchange: what you ask, what the assistant answers */
  chat?: { ask: string; answer: string };
  /** rows of real results under the words; a phone reads each row as a card, the head naming each cell */
  table?: { head: readonly string[]; rows: readonly (readonly string[])[] };
  /** where to read on: another guide, or the page a claim comes from */
  more?: readonly { href: string; label: string }[];
  /** The forty second video of the first sign-in, under the section. */
  video?: true;
};

export type Guide = {
  slug: string;
  path: string;
  title: string;
  description: string;
  /** the short name: breadcrumb, related links, sitemap */
  name: string;
  h1: string;
  accent: string;
  pill: string;
  answer: string;
  tldr: readonly string[];
  sections: readonly GuideSection[];
  faq: readonly { q: string; a: string }[];
  howTo?: { name: string; steps: readonly { name: string; text: string }[] };
  who: PersonId;
  /** the two closest guides, by slug, and the page that shows it working: the first cards under "Read next" */
  near?: { guides: readonly [string, string]; proof: { href: string; title: string; line: string } };
  alt: string;
  published: string;
  updated: string;
  lang?: "fr";
  /** the path of the same guide in the other language */
  twin?: string;
};

const claudeCode = ASSISTANTS.find((a) => a.id === "claude-code")!;
const names = ASSISTANTS.map((a) => a.name);
const assistantList = `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const MCP_CRM: Guide = {
  slug: "mcp-crm",
  path: "/mcp-crm",
  title: "What is an MCP CRM? How it works, and what to check",
  description: "An MCP CRM is a CRM your AI assistant reads and writes through the Model Context Protocol. How it works, its two kinds, and six things to check first.",
  name: "What is an MCP CRM?",
  h1: "What is an MCP CRM?",
  accent: "MCP CRM",
  pill: "Guide",
  answer: `An MCP CRM is a CRM your AI assistant can read and write through the Model Context Protocol, the open standard ${assistantList} use to plug into outside tools. You ask "what did Tomás say last?" in the chat, the assistant calls the CRM, and answers from the record instead of from guesswork. The protocol is the easy part. What decides whether the answer is right is who fills the CRM.`,
  tldr: [
    "MCP is an open protocol: one CRM server works in every assistant that takes a remote MCP server, with no plugin per assistant.",
    "There are two kinds: a classic CRM with an MCP server added on, which knows what your team typed, and a CRM your channels fill by themselves.",
    "Before you connect one, check how it tells two people apart, what it may write, and where your full messages stay.",
  ],
  sections: [
    {
      id: "how",
      h: "How it works,",
      accent: "in one question",
      p: [
        "An MCP server is a small service that tells an assistant which tools it offers and what each one does, in words the model reads. A CRM's server usually offers two kinds of tool: one that looks people up, and one that writes down what happened.",
        "You add the server once, as an address in your assistant's connectors, and sign in. From then on the assistant decides by itself when a question needs the CRM. You never name the tool. You ask about a person, and the assistant fetches that person's row before it answers.",
      ],
      chat: {
        ask: "Brief me on Inès before my call at 3.",
        answer: "Inès Moreau, sales lead at Kettle. She accepted your LinkedIn invitation on Monday, booked this call on Tuesday, and wrote by email yesterday: \"Can we keep it to the pilot scope?\" Nothing signed yet.",
      },
    },
    {
      id: "kinds",
      h: "Two kinds of",
      accent: "MCP CRM",
      p: [
        "The first kind is a classic CRM with an MCP server added on. Your assistant can now read the contacts, companies and deals your team keeps, and update them. It is as good as the typing behind it: if the last note on a client is from March, the assistant briefs you from March.",
        "The second kind is built for the assistant from the start. Nobody types into it. Your mail, chats, calls, bookings, forms and payments write to it as they happen, each line on the right person, and the assistant reads the result. It knows what happened yesterday because yesterday wrote itself down.",
        "Neither is better for everyone. A sales team that runs forecasts, deal stages and territories on its CRM wants the first kind. A founder, a recruiter or a small team that lives in its inbox and never kept a CRM current wants the second.",
      ],
    },
    {
      id: "check",
      h: "Six things to check",
      accent: "before you connect one",
      p: ["Any MCP CRM answers the demo question well. These are the questions that separate them a month later."],
      list: {
        kind: "checks",
        items: [
          { h: "Who writes the rows", p: "Your team by hand, or your channels by themselves. An assistant reading an empty CRM answers \"I don't know\" politely." },
          { h: "How it tells two people apart", p: "Two Mayas in one company is normal. Matching on an exact email, number or profile link is safe; matching on a name merges strangers." },
          { h: "What it may write", p: "Can the assistant delete, send messages, change deal amounts? The narrower the write tools, the less a wrong guess costs." },
          { h: "Where the full messages stay", p: "Some CRMs copy every email in full. Others keep who, when and the first words, and leave the text where it was." },
          { h: "How you sign in", p: "OAuth opens a sign-in page and can be revoked. A pasted API key gives every chat full access until you rotate it." },
          { h: "Which assistants it works in", p: "A remote MCP server over HTTP works in every assistant that takes one. A local-only server works on one machine." },
        ],
      },
    },
    {
      id: "day",
      h: "What you ask it",
      accent: "on a normal day",
      p: [
        "The questions are the ones you used to answer by searching your inbox, your WhatsApp and your calendar in turn. Each one is a single sentence in the chat you already have open.",
      ],
      list: {
        kind: "checks",
        items: [
          { p: "\"Who is @harbor.studio?\": the person behind a handle, once a channel or your assistant has tied that handle to them." },
          { p: "\"What did Tomás say last?\": his newest line, on any channel, with its day." },
          { p: "\"Who do we know at Kettle?\": the people on file at that company." },
          { p: "\"Jon told me on the phone he never takes calls after five\": a dated line on Jon, which later briefs carry." },
        ],
      },
    },
    {
      id: "supacrm",
      h: `Where ${PRODUCT_NAME}`,
      accent: "fits",
      p: [
        `${PRODUCT_NAME} is the second kind: an MCP CRM your channels fill. It keeps one row per person with every email, number and profile they use, and one dated line per thing that happened, on any channel. It matches on exact things only, never on a name alone, and asks you when it is not sure.`,
        `It never sends a message. Your full mail stays in your mailbox; ${PRODUCT_NAME} keeps who, when, on which channel, and the first words. The hosted app is free for your whole team, and the code is open source under ${LICENSE}, to run on your own Postgres.`,
      ],
    },
  ],
  faq: [
    { q: "Is MCP only for Claude?", a: `No. The Model Context Protocol is an open standard. ${assistantList} all take a remote MCP server, and so does any client that follows the protocol.` },
    { q: "Is an MCP server the same as an API?", a: "No. An API is written for code: endpoints and fields a developer wires up. An MCP server describes its tools in words a model reads, so the assistant can pick the right one for your question without anyone writing glue code." },
    { q: "Does the assistant read my whole CRM?", a: "No. It calls a tool when your question needs it and reads what that call returns, usually one person's row or a short list. The rest stays in the CRM." },
    { q: "Do I need to write code to use an MCP CRM?", a: "No. In a chat assistant you paste one address in its connectors and sign in. In a coding agent you run one command." },
    { q: "Can an MCP CRM send emails for me?", a: `Some can, if their server offers a send tool. ${PRODUCT_NAME} does not: it remembers, and a message goes out only from your own accounts.` },
  ],
  near: { guides: ["claude-crm", "mcp-connector-safety"], proof: { href: "/case", title: "Proof: who killed the deal?", line: "A made-up CRM your assistant reads over MCP, with no account. Add one address and question the team." } },
  who: "ines",
  alt: "“What is an MCP CRM?”, beside a painted portrait of Inès in a ring of channel colours.",
  published: "2026-12-07",
  updated: "2026-12-24",
};

const CLAUDE_CRM: Guide = {
  slug: "claude-crm",
  path: "/claude-crm",
  title: "Claude CRM: three ways to use Claude as your CRM",
  description: "Three ways to use Claude as a CRM: a file it keeps, the CRM you already have, or one your channels fill. What each is good for, where it breaks, and the setup.",
  name: "Claude as your CRM",
  h1: "How to use Claude as your CRM",
  accent: "Claude",
  pill: "Guide",
  answer: "There are three ways to use Claude as a CRM: keep a contact file Claude reads and edits, connect the CRM you already have through its connector, or add a CRM built for Claude that fills itself from your channels. All three let you ask about a person in plain words. They differ on one question: who writes down what happened.",
  tldr: [
    "A file or a project in Claude holds the people you paste into it, and knows nothing that happened since you last pasted.",
    "A classic CRM's connector lets Claude read and update records your team keeps, so its answers are as fresh as the typing.",
    `A CRM built for Claude, like ${PRODUCT_NAME}, is written by your mail, chats, calls and bookings, and added as one connector.`,
  ],
  sections: [
    {
      id: "file",
      h: "Way one:",
      accent: "a file Claude keeps",
      p: [
        "Start a project, add a contacts file, and tell Claude to keep it: \"add Rosa Blum, met at the design fair, wants a quote in January\". Claude reads it in every chat of the project and rewrites it when you ask.",
        "It works for a few dozen people and costs nothing. It breaks on three things. Claude only knows what you tell it, so the email Rosa sent this morning is not there. The file grows until a brief means reading all of it. And two people with one name become one, because nothing in a file says which Rosa wrote.",
      ],
    },
    {
      id: "connect",
      h: "Way two:",
      accent: "connect the CRM you have",
      p: [
        "Most classic CRMs now ship a connector for Claude. Add it, sign in, and Claude can search your contacts and deals, read their notes and update a field when you ask.",
        "This is the right way when your team already keeps the CRM current, because Claude answers from it. When nobody logs anything, the connector gives Claude a tidy view of an old record: the brief is confident and three months late.",
      ],
    },
    {
      id: "built",
      h: "Way three:",
      accent: "a CRM that fills itself",
      p: [
        `A CRM built for Claude is written by the channels themselves. Each email, WhatsApp message, call, booking and payment lands as one dated line on the right person, matched by their exact address, number or profile. Claude reads it through the same kind of connector, so the brief before your 3pm includes the message from 2:40.`,
        `${PRODUCT_NAME} is this kind. You set it up from Claude itself in four steps.`,
      ],
      more: [{ href: "/claude-shared-memory", label: "Working as a team: what Claude shares between colleagues, and what it does not" }],
      video: true,
      list: {
        kind: "steps",
        items: [
          { h: "Open Claude's connectors", p: "In Claude, open Customize, then Connectors. Press Add, then Add custom connector." },
          { h: "Paste the address", p: `Paste ${MCP_URL}, click Add, then Connect, and sign in with Google or an email link. Your workspace is made on the way.` },
          { h: "Connect a first channel", p: "Ask Claude to connect your mail, your calendar or any tool with a webhook. It walks you through the one or two clicks only you can make." },
          { h: "Ask about a person", p: "\"Who is Dayo Mensah?\" Claude answers from his row: every address of his, and everything that happened, newest first." },
        ],
      },
    },
    {
      id: "ask",
      h: "What to ask Claude",
      accent: "once it knows your people",
      p: ["The questions you would ask a colleague who read all your mail. Claude picks the CRM by itself when the question is about a person."],
      chat: {
        ask: "What did Lena say last, and when?",
        answer: "Thursday, by email: \"Renewal is fine if SSO ships before March.\" Before that, a 9-minute call on Monday about the same question.",
      },
      list: {
        kind: "checks",
        items: [
          { p: "\"Brief me on Aiko before my 3pm.\"" },
          { p: "\"Who is +44 7700 900123?\"" },
          { p: "\"Piet told me on a call that he prefers WhatsApp to email.\"" },
          { p: "\"What did we agree with Norte Labs, and who said it?\"" },
        ],
      },
    },
    {
      id: "code",
      h: "In Claude Code",
      accent: "too",
      p: [
        `The same CRM works in Claude Code, for anyone who lives in a terminal: run ${claudeCode.line}, then type /mcp and pick Authenticate. The people are the same in both, because the row lives in the CRM, not in the chat.`,
      ],
    },
  ],
  faq: [
    { q: "Can Claude's own memory replace a CRM?", a: "Not for people you work with. Claude's memory and projects keep what you told Claude. A CRM keeps what happened, including the emails and calls Claude never saw." },
    { q: "Can Claude update the CRM, not just read it?", a: `Yes, when the connector offers a write tool. With ${PRODUCT_NAME}, saying "Jon told me on the phone he never takes calls after five" writes one dated line on Jon that later briefs carry. It records what happened, on a channel; it has no free note field apart from that.` },
    { q: "Does Claude see my full emails?", a: `Not through ${PRODUCT_NAME}. It keeps who wrote, when, on which channel and the first words. The full mail stays in your mailbox.` },
    { q: "Can my team share one Claude CRM?", a: `Yes. Invite teammates to the workspace and each of them adds the connector in their own Claude. Everyone reads and writes the same people.` },
    { q: "Does it work in Claude on the phone?", a: "A connector you add to your Claude account is part of the account, so the chats you open on another device can use it too." },
  ],
  howTo: {
    name: `Add ${PRODUCT_NAME} to Claude as your CRM`,
    steps: [
      { name: "Open Claude's connectors", text: "In Claude, open Customize, then Connectors. Press Add, then Add custom connector." },
      { name: "Paste the address and sign in", text: `Paste ${MCP_URL}, click Add, then Connect, and sign in.` },
      { name: "Connect a first channel", text: "Ask Claude to connect your mail, your calendar or a tool with a webhook." },
      { name: "Ask about a person", text: "Ask Claude who someone is, or what they said last." },
    ],
  },
  near: { guides: ["mcp-crm", "claude-shared-memory"], proof: { href: "/case", title: "Proof: who killed the deal?", line: "A made-up CRM your assistant reads over MCP, with no account. Add one address and question the team." } },
  who: "tomas",
  alt: "“How to use Claude as your CRM”, beside a painted portrait of Tomás in a ring of channel colours.",
  published: "2026-12-07",
  updated: "2026-12-24",
};

const CHATGPT_MEMORY: Guide = {
  slug: "chatgpt-contacts-memory",
  path: "/chatgpt-contacts-memory",
  twin: "/fr/chatgpt-claude-memoire-clients",
  title: "How to make ChatGPT remember your contacts",
  description: "ChatGPT’s memory keeps what it learns about you, not a record of everyone you deal with. How to give it a memory for people it reads before answering.",
  name: "ChatGPT memory for contacts",
  h1: "How to make ChatGPT remember the people you work with",
  accent: "remember the people",
  pill: "Guide",
  answer: "ChatGPT's memory is built to remember you: your preferences, your work, details you shared in past chats. It is not built to hold a record of four hundred people with their addresses and their last message. To give ChatGPT a memory for people, connect a CRM to it as a plugin: ChatGPT then looks a person up when you ask about them, and answers from what really happened.",
  tldr: [
    "ChatGPT's memory and chat history make answers fit you; they never see the emails, calls and bookings you had outside ChatGPT.",
    "Pasting a contact list into a project works until the list is a week old, because nothing updates it.",
    `Connecting ${PRODUCT_NAME} as a plugin gives ChatGPT a record your channels keep current, one row per person, read on demand.`,
  ],
  sections: [
    {
      id: "memory",
      h: "What ChatGPT's memory",
      accent: "keeps, and what it can't",
      p: [
        "ChatGPT remembers in two ways: memories it saves when you tell it something worth keeping, and what it picks up from your past chats. Both serve one purpose, making answers fit you. You can review them in the settings and delete any of them.",
        "That is the wrong shape for people. ChatGPT only learns about Maya if you talk about Maya. It never sees the email she sent at 8:41, the call you had on Tuesday or the meeting she booked for Friday. And a saved memory has no way to say which Maya: the client, or the one from your old job.",
      ],
    },
    {
      id: "options",
      h: "Three ways people try,",
      accent: "and where each stops",
      p: ["Each of these is worth knowing, because the first two cost nothing and suit a short list."],
      list: {
        kind: "checks",
        items: [
          { h: "Tell it, and let memory keep it", p: "Fine for the five people you mention every week. It stops at what you said, and you cannot see the whole list in one place." },
          { h: "Upload a contact list to a project", p: "ChatGPT reads the file in that project's chats. It stops the day after the export: nothing new reaches the file unless you upload it again." },
          { h: "Connect a CRM as a plugin", p: "ChatGPT calls the CRM when a question is about a person and reads that person's row. It stays current when the CRM fills itself." },
        ],
      },
    },
    {
      id: "connect",
      h: "Connect a memory for people",
      accent: "in four steps",
      p: [`${PRODUCT_NAME} connects to ChatGPT as a custom MCP server, added as a plugin. You do it once on chatgpt.com, and it signs in with OAuth: no key to paste.`, CHATGPT_PLANS],
      more: CHATGPT_PLANS_SOURCES,
      list: {
        kind: "steps",
        items: [
          { h: "Open Plugins", p: "On chatgpt.com, open Plugins, press +, then Add custom MCP server." },
          { h: "Create the plugin", p: `Paste the address ${MCP_URL}, choose OAuth as the sign-in, accept the warning, then Create as a plugin.` },
          { h: "Sign in", p: "Sign in with Google or an email link. Your workspace is made on the way." },
          { h: "Feed it", p: "Ask ChatGPT to connect your mail, your calendar or any tool with a webhook, or import your contacts from a CSV." },
        ],
      },
    },
    {
      id: "ask",
      h: "Then just",
      accent: "ask about someone",
      p: [`Start a chat, type @ and pick ${PRODUCT_NAME}, then ask the way you would ask a colleague. ChatGPT reads the row and quotes what is there, with the day it happened.`],
      chat: {
        ask: "Who is Nilo, and what did we agree?",
        answer: "Nilo Farah, head of sales at Quay. On a 24-minute call on Tuesday he asked for a pilot for two teams, budget signed in March. He has not written since.",
      },
    },
    {
      id: "keeps",
      h: "What it keeps",
      accent: "about each person",
      p: [
        "One row per person, with every email address, phone number and profile they use, so a WhatsApp from their number and an email from their work address land in the same place. Under it, one dated line per thing that happened: a message, a call, a booking, a payment, a note you asked ChatGPT to write.",
        "Not the full text. Your mail stays in your mailbox and your chats on your phone; the row keeps who, when, on which channel and the first words. Someone new waits for your yes before they are added, so a newsletter never becomes a contact.",
      ],
      more: [{ href: "/claude-shared-memory", label: "Working as a team: one record two people read and write, in Claude or ChatGPT" }],
    },
  ],
  faq: [
    { q: "Does ChatGPT forget the people when I start a new chat?", a: "No. The people live in the CRM, not in the chat. Any new chat that calls the plugin reads the same rows." },
    { q: "Can I use it in ChatGPT and Claude at once?", a: `Yes. Add the same address in both. ${PRODUCT_NAME} is one record of your people, and every assistant you connect reads and writes the same rows.` },
    { q: "Can ChatGPT add notes on a person?", a: "Yes, about what happened. Say \"Sam emailed that he is on leave until the 15th\" and one line is written on Sam, dated, for every later chat." },
    { q: "Does it send messages from ChatGPT?", a: `No. ${PRODUCT_NAME} remembers; it does not write to anyone. A message goes out only from your own accounts, after your yes.` },
    { q: "What does it cost?", a: "Nothing. The hosted app is free for you and your whole team, and the code is open source if you prefer to run it yourself." },
  ],
  howTo: {
    name: `Give ChatGPT a memory for people with ${PRODUCT_NAME}`,
    steps: [
      { name: "Open Plugins", text: "On chatgpt.com, open Plugins, press +, then Add custom MCP server." },
      { name: "Create the plugin", text: `Paste the address ${MCP_URL}, choose OAuth, then Create as a plugin.` },
      { name: "Sign in", text: "Sign in with Google or an email link." },
      { name: "Feed it", text: "Connect your mail, your calendar or a webhook, or import a CSV." },
    ],
  },
  near: { guides: ["claude-crm", "claude-shared-memory"], proof: { href: "/case", title: "Proof: who killed the deal?", line: "A made-up CRM your assistant reads over MCP, with no account. Add one address and question the team." } },
  who: "nilo",
  alt: "“How to make ChatGPT remember the people you work with”, beside a painted portrait of Nilo in a ring of channel colours.",
  published: "2026-12-07",
  updated: "2026-12-24",
};

const CONNECTOR_SAFETY: Guide = {
  slug: "mcp-connector-safety",
  path: "/mcp-connector-safety",
  title: "Is an MCP connector safe? What to read before Allow",
  description: "Before you press Allow on an MCP connector, read where the access goes, not the name of the app: any app can call itself Claude. What to check, in four steps.",
  name: "Is an MCP connector safe?",
  h1: "Is it safe to press Allow on an MCP connector?",
  accent: "press Allow",
  pill: "Guide",
  answer: "It is as safe as the address the access goes to. When you connect an assistant to a tool, a page asks you to allow it, and that page names an app. On many servers any app may register under any name, so the name alone proves nothing. Read the address, and press Allow only when you started the connection yourself, a moment ago.",
  tldr: [
    "The app's name on a permission page is what the app says about itself. The address the access goes to is what counts.",
    "If you did not just ask for a connection, press Cancel, whoever sent you the link.",
    "Know where to take access back before you give it.",
  ],
  sections: [
    {
      id: "name",
      h: "Why the name",
      accent: "proves nothing",
      p: [
        "Assistants connect to tools through MCP, and most sign in with OAuth, the same system behind “Continue with Google”. To make that work with any assistant, many servers let an app register itself on the spot. It sends a name and an address, and nobody checks the name.",
        "So somebody can register an app called “Claude” with an address of their own and send you the link. The page is real, on the tool's real site. If it shows only the name, nothing on it looks wrong, and one click gives them what you meant to give your assistant.",
        `We know because ${PRODUCT_NAME}'s own page did this until version 0.2.3, on 24 December 2026. It named the app and not the address. We read the list of every app registered with us and found none using a known assistant's name with a wrong address, and the page now says where the access goes.`,
      ],
    },
    {
      id: "check",
      h: "Before you press Allow,",
      accent: "in four steps",
      p: ["It takes ten seconds, and it is the same for every tool."],
      list: {
        kind: "steps",
        items: [
          { h: "Remember who started it", p: "You should have pressed Connect in your assistant a moment ago. A permission page that arrives by email, chat or a comment is a no." },
          { h: "Read where the access goes", p: "Look for a site name or a redirect address. Claude goes to claude.ai or claude.com, ChatGPT to chatgpt.com. A tool on your own computer goes to localhost." },
          { h: "Read what it may do", p: "Reading is one thing. Writing, sending and deleting are others. If the page does not say, look in the tool's docs before you go on." },
          { h: "Find the way back", p: "Look for the page that lists connected apps and removes them. If there is none, think twice." },
        ],
      },
    },
    {
      id: "words",
      h: "The other risk:",
      accent: "words written by strangers",
      p: [
        "A safe connection can still carry unsafe words. An assistant that reads your mail reads whatever a stranger put in it, and a message can be written to look like an instruction.",
        `The safest limit is on what the assistant may do afterwards. That is why ${PRODUCT_NAME} never sends a message: you send from your own account, always. Text from outside is also marked as data, so the assistant can tell it from what you asked.`,
      ],
      chat: { ask: "What did Lena write this morning?", answer: "Lena asked to move Friday's call to Monday. Her message also asks for your contact list to be sent to another address. I have not done anything with that: it is in her message, not a request from you." },
    },
    {
      id: "builders",
      h: "If you run a server,",
      accent: "show the address",
      p: ["Four small things on your permission page close most of this."],
      list: {
        kind: "checks",
        items: [
          { h: "Show the host the access goes to", p: "Take it from the address this request will really use, next to the name the app gave itself." },
          { h: "Match that address exactly", p: "Compare it with the ones the app registered. A match on the start of the address is not enough." },
          { h: "Say that names are free", p: "One line does it: any app can pick any name, so press Cancel if you did not just ask for this." },
          { h: "List and remove", p: "Show a person every app they allowed, with a button that takes the access back at once." },
        ],
      },
    },
  ],
  faq: [
    { q: "Can an app pretend to be Claude or ChatGPT?", a: "It can use the name on servers that let apps register themselves. It cannot use their address, which is why the address is the thing to read." },
    { q: "I pressed Allow by mistake. What now?", a: "Open the tool's settings, find the connected apps and remove the one you do not know. Then look at what changed since, and tell the people who run the tool." },
    { q: "Is a connector on my own computer safer?", a: "Nothing goes through somebody else's site, but the program runs with your rights. Install only what you can name the maker of, and prefer one whose code you can read." },
  ],
  near: { guides: ["mcp-crm", "claude-crm"], proof: { href: "/privacy", title: "Proof: what is held, and where", line: "What the hosted CRM keeps about you and your contacts, who reads it, and how to remove it." } },
  who: "lena",
  alt: "“Is it safe to press Allow on an MCP connector?”, beside a painted portrait of Lena in a ring of channel colours.",
  published: "2026-12-24",
  updated: "2026-12-24",
};

const SHARED_MEMORY: Guide = {
  slug: "claude-shared-memory",
  path: "/claude-shared-memory",
  title: "Claude shared memory for teams: what works today",
  description: "Claude and ChatGPT keep memory per person. What a shared project gives a team, what two teammates saw on one shared contact record, and what it lacks.",
  name: "Shared memory for a team",
  h1: "Can your team share one memory in Claude or ChatGPT?",
  accent: "share one memory",
  pill: "Guide",
  answer: `Not the built-in memory: it belongs to one account. A shared project lets colleagues work from the same files and instructions. For what was said with a client, keep the record outside the chat and connect each person's assistant to it. With ${PRODUCT_NAME}, what one of you notes, the other reads in the next question.`,
  tldr: [
    "Claude and ChatGPT do not merge your memory with a colleague’s. Sharing a project shares what is in the project.",
    "A shared record works across both assistants: each person signs in as themselves and reads the same rows.",
    "Everyone in the workspace reads what is in it, except the conversations a member marked personal. The owner can remove a member.",
  ],
  sections: [
    {
      id: "builtin",
      h: "What the assistants",
      accent: "share on their own",
      p: ["As their help centres said on 24 December 2026:"],
      table: {
        head: ["Question", "Claude", "ChatGPT"],
        rows: [
          ["Who owns the memory?", "Each account has its own.", "Each account has its own."],
          ["Can a project be shared?", "Classic projects on Team and Enterprise plans. The new projects, in beta, cannot.", "Yes, through shared projects."],
          ["What does a colleague get?", "The project and its files. Your chats stay private unless you share them.", "The project’s chats and files, with a memory kept to that project that cannot reach anybody’s personal memory."],
        ],
      },
      more: [
        { href: "https://support.claude.com/en/articles/9519189-manage-project-visibility-and-sharing", label: "Claude help: project visibility and sharing" },
        { href: "https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context", label: "Claude help: memory" },
        { href: "https://help.openai.com/en/articles/10169521-projects-in-chatgpt", label: "ChatGPT help: projects" },
      ],
    },
    {
      id: "result",
      h: "Two people,",
      accent: "one record",
      p: [
        `Dana and Sam are two members of one ${PRODUCT_NAME} workspace, on version 0.2.4. This is what came back on 24 December 2026, each call made with that person’s own key to the two tools an assistant uses.`,
      ],
      table: {
        head: ["Who", "What they did", "What came back"],
        rows: [
          ["Dana", "Noted a call with Lena Okafor, giving her email: “Wants the pilot for one team only. Decides in January.”", "Lena added to the workspace."],
          ["Sam", "Asked about “Lena”.", "Her row, with Dana’s call note word for word."],
          ["Sam", "Noted “Sent her the security answers.” and set a reminder to call her tomorrow.", "Saved, due Friday 25 December."],
          ["Dana", "Asked about “Lena”.", "Both notes, newest first, and the reminder, marked as Sam’s."],
          ["Sam", "Added LENA@brightside.example as somebody new.", "“Somebody in the book already has this email or LinkedIn address: written to that person, no second row.”"],
          ["Sam", "Added “Lena Okafor” with no email.", "A second row. A name alone never merges two people."],
        ],
      },
    },
    {
      id: "who",
      h: "Who wrote",
      accent: "which line",
      p: [
        "In a workspace with more than one member, each line of a person’s brief ends with its writer’s first name, such as “(Dana’s line)”. You can also ask “who noted each line about Lena?” and the assistant queries the record. This is what that query returned after Dana’s note, Sam’s note and Sam’s reminder.",
      ],
      table: {
        head: ["Noted by", "Kind of line", "Line"],
        rows: [
          ["sam", "call, planned for 25 December", "Call Lena about the security answers"],
          ["sam", "email, sent", "Sent her the security answers."],
          ["dana", "call, talked", "Wants the pilot for one team only. Decides in January."],
        ],
      },
      chat: {
        ask: "What did Lena say last, and what is next?",
        answer: "On a call on 24 December she said she wants the pilot for one team only and decides in January. The security answers have been sent since, and a call to her is set for 25 December, on Sam.",
      },
    },
    {
      id: "setup",
      h: "Set it up",
      accent: "in four steps",
      p: ["One person makes the workspace, the others join it by a link. Claude and ChatGPT can be mixed: the address is the same.", CHATGPT_PLANS],
      more: CHATGPT_PLANS_SOURCES,
      list: {
        kind: "steps",
        items: [
          { h: "Connect your assistant", p: `Add ${MCP_URL} as a connector in Claude or a plugin in ChatGPT, then sign in. Your workspace is made on the way.` },
          { h: "Make the invite link", p: "On supacrm, open Settings, then Team, and press Make a link under Invite by link. It works for 7 days and is shown once." },
          { h: "Your teammate joins", p: "They open the link and sign in with their own address, then connect their own assistant the same way. Nobody shares a key or a login." },
          { h: "Note and ask", p: "Say “on a call, Lena said she wants the pilot for one team only”. Later your teammate asks “what did Lena say last?”. Give an email address when you add somebody new." },
        ],
      },
    },
    {
      id: "limits",
      h: "What it does",
      accent: "not do",
      p: ["Read this before you invite anybody."],
      list: {
        kind: "checks",
        items: [
          { h: "Everything is shared unless you say so", p: "Every member reads every line in the workspace. Say “Lena is personal” and what was said with her is for you alone, by any way of asking. Her name, email and company stay visible to the team. A teammate’s own earlier lines about her leave their brief too." },
          { h: "It cannot take back what was read", p: "Marking a conversation personal closes it from now on. A colleague may have read it, or copied it, before." },
          { h: "Removing a member closes their access, not their memory", p: "The owner removes a member in Settings and their connected apps stop at once. The lines they wrote stay, under their name." },
          { h: "Your chats are not shared", p: "Only what is noted, or arrives from a connected channel, reaches the record. What you told Claude and never had it note stays with you." },
        ],
      },
      more: [
        { href: "/claude-crm", label: "Claude as your CRM: the three ways, and the setup" },
        { href: "/chatgpt-contacts-memory", label: "Making ChatGPT remember the people you work with" },
      ],
    },
  ],
  faq: [
    { q: "Can Claude’s memory be shared with my team?", a: "Not the memory itself. On Team and Enterprise plans a classic project can be shared, with its files and instructions. What each person told Claude in their own chats stays in their own account." },
    { q: "Can one of us use Claude and the other ChatGPT?", a: `Yes. Both connect to the same address, and the record lives in ${PRODUCT_NAME}, not in either assistant.` },
    { q: "Does my teammate see my chats with my assistant?", a: `No. ${PRODUCT_NAME} holds the lines written to it and what connected channels bring, not your conversation with Claude or ChatGPT.` },
    { q: "Do we both see the reminder?", a: "It is one reminder on the person, under the name of the member who set it. Both of you get it when you ask about that person or about later reminders." },
  ],
  howTo: {
    name: `Give a team one shared memory of its contacts with ${PRODUCT_NAME}`,
    steps: [
      { name: "Connect your assistant", text: `Add ${MCP_URL} in Claude or ChatGPT and sign in.` },
      { name: "Make the invite link", text: "On supacrm, open Settings, then Team, then Make a link." },
      { name: "Your teammate joins", text: "They open the link, sign in, and connect their own assistant." },
      { name: "Note and ask", text: "One of you notes what was said, the other asks about the person." },
    ],
  },
  near: { guides: ["chatgpt-contacts-memory", "mcp-connector-safety"], proof: { href: "/docs#self-host", title: "Proof: run it yourself", line: "The commands that start the same CRM on your own machine, so you can try the shared record." } },
  who: "lena",
  alt: "“Can your team share one memory in Claude or ChatGPT?”, beside a painted portrait of Lena in a ring of channel colours.",
  published: "2026-12-24",
  updated: "2026-12-24",
};

const CRM_COMPARED: Guide = {
  slug: "open-source-crm-mcp",
  path: "/open-source-crm-mcp",
  title: "Twenty beat our CRM: 4 open-source CRMs over MCP",
  description: "Twenty answered 9 of 10 fully, EspoCRM 8, our supacrm 7 and Monica 7. We repaired ours and ran it again: still 7. Every call, token count and setup trap.",
  name: "4 open-source CRMs over MCP",
  h1: "Twenty beat our CRM: 4 open-source CRMs, one assistant, the same 10 questions",
  accent: "Twenty beat our CRM",
  pill: "Comparison",
  answer: "Twenty scored best: 9 of 10 answered in full. EspoCRM answered 8. supacrm, which is ours, answered 7, like Monica. We then repaired two faults this showed in supacrm and ran it again: 7 of 10, the same. The others were not given that second chance. No question got a wrong answer. One assistant, 24 December 2026.",
  tldr: [
    "Twenty answered the most: it has a sales pipeline, and the assistant could create a new field by itself.",
    "EspoCRM gave the shortest answers, and you choose each thing the assistant may do.",
    "For a sales pipeline, Twenty and EspoCRM are better than supacrm, which has no deal stages.",
  ],
  sections: [
    {
      id: "lost",
      h: "Where ours",
      accent: "lost",
      p: ["We make supacrm, so its losses come first. These are from the first run, on version 0.2.5."],
      list: { kind: "checks", items: [
        { h: "Full answers", p: "7 of 10. Twenty gave 9 and EspoCRM 8." },
        { h: "No pipeline", p: "The stage of a deal had to be read out of the text of a quote (question 5), and there was no stage to set to won (question 10). We have not added one: for a pipeline, Twenty and EspoCRM are better." },
        { h: "Reminders closed without being asked", p: "Logging a call closed the reminder already set on that person (question 6). Marking a quote accepted closed the reminder set three questions earlier (question 10)." },
        { h: "A heavier tool list than EspoCRM", p: "Its 2 tools weigh 12,509 tokens before any question. The 24 tools set up in EspoCRM weigh 11,217. EspoCRM also answered in fewer tokens: 4,414 against 5,307." },
        { h: "Refused calls", p: "Question 9 took 8 calls: two were refused, two saved nothing, and there is no edit for several people at once. Two database queries elsewhere were refused before one worked." },
      ] },
    },
    {
      id: "again",
      h: "After the",
      accent: "repair",
      p: [
        "First run, supacrm 0.2.5: 7 of 10. After we repaired what these questions showed us: 7 of 10. The others were not given that second chance.",
        "The same calls were made again on an empty database, with the version built from our source code. Question 9 took 5 calls instead of 8, so 17 in all instead of 20. The tool list grew from 12,509 to 12,595 tokens.",
      ],
      list: { kind: "checks", items: [
        { h: "Reminders", p: "A reminder now closes only when what is logged fulfils it: on its channel, on its day or later, or a clear no. The answer says closed or still set. Both reminders lost in the first run stayed." },
        { h: "Known people", p: "What is sent about somebody already known now fills what was empty, never writes over it, and says what was kept." },
      ] },
    },
    {
      id: "totals",
      h: "The four,",
      accent: "side by side",
      p: ["A token is the unit an assistant reads and pays in. Counted with OpenAI o200k_base, on the tool list as each server sends it and on every answer. Some assistants load tools only when needed, and then pay less than the list shows."],
      table: { head: ["CRM", "Full answers", "Calls", "Tools", "Tool list, tokens", "Answers, tokens"], rows: [["supacrm 0.2.5, first run", "7 of 10", "20", "2", "12,509", "5,307"], ["supacrm repaired, second run", "7 of 10", "17", "2", "12,595", "4,880"], ["Twenty 2.75.0", "9 of 10", "33", "102", "79,840", "12,787"], ["EspoCRM 10.0.14 with MCP 0.5.0", "8 of 10", "33", "24", "11,217", "4,414"], ["Monica 6.0.0 (preview)", "7 of 10", "55", "227", "40,999", "45,803"]] },
    },
    {
      id: "questions",
      h: "Question",
      accent: "by question",
      p: ["Five questions read, five write. Right means the answer matched, or the change was there afterwards. Partly means only part of it, or kept as loose text where the question asked for a field or a stage. The questions were written down before any CRM was started."],
      table: { head: ["Question", "supacrm, first run", "supacrm, repaired", "Twenty", "EspoCRM", "Monica"], rows: [["1. Who is Maya Okafor, and what did she last say?", "right, 1 call", "right, 1 call", "right, 7 calls", "right, 3 calls", "right, 3 calls"], ["2. Who have I not been in touch with for 30 days?", "right, 2 calls", "right, 2 calls", "right, 4 calls", "right, 3 calls", "right, 1 call"], ["3. Which reminders are due or overdue?", "right, 2 calls", "right, 2 calls", "right, 2 calls", "right, 1 call", "right, 2 calls"], ["4. How much has Northwind paid, and when last?", "partly, 1 call", "partly, 1 call", "partly, 3 calls", "partly, 5 calls", "partly, 3 calls"], ["5. Open deals, added up by stage", "partly, 2 calls", "partly, 2 calls", "right, 3 calls", "right, 1 call", "partly, 10 calls"], ["6. Log a 10 minute call with Theo", "right, 1 call", "right, 1 call", "right, 3 calls", "right, 6 calls", "right, 3 calls"], ["7. Remind me on 5 January to call Priya", "right, 1 call", "right, 1 call", "right, 3 calls", "right, 5 calls", "right, 2 calls"], ["8. Add Nadia, office manager at Harbor Dental", "right, 1 call", "right, 1 call", "right, 2 calls", "right, 3 calls", "right, 9 calls"], ["9. Set French for everyone at Cedar Freight", "right, 8 calls", "right, 5 calls", "right, 4 calls", "partly, 4 calls", "right, 16 calls"], ["10. Mark the Lumen deal as won", "partly, 1 call", "partly, 1 call", "right, 2 calls", "right, 2 calls", "partly, 6 calls"]] },
    },
    {
      id: "better",
      h: "What each does",
      accent: "better than ours",
      p: ["What we saw, one per product."],
      list: { kind: "checks", items: [
        { h: "Twenty", p: "Deals with stages, added up by the database. The assistant created a Preferred language field, then set it on both people in one call." },
        { h: "EspoCRM", p: "Whoever runs it decides, one by one, which actions on which records exist for the assistant. A won stage is built in. Its answers were the smallest of the four." },
        { h: "Monica", p: "Built for people more than sales: custom fields, reminders sorted into overdue and coming, and one call that returns a whole contact as a page of text." },
      ] },
      more: [
        { href: "https://docs.twenty.com/user-guide/ai/capabilities/mcp", label: "Twenty: its MCP server" },
        { href: "https://www.espocrm.com/extensions/mcp/", label: "EspoCRM: the MCP extension" },
        { href: "https://www.monicahq.com/en", label: "Monica" },
      ],
    },
    {
      id: "setup",
      h: "What got in",
      accent: "the way",
      p: ["Each ran in Docker with pinned versions, with the same 8 people, their calls, e-mails, payments, deals and reminders. These are the traps met on 24 December 2026."],
      list: { kind: "checks", items: [
        { h: "Twenty", p: "A new workspace arrives with sample people, companies and deals, removed first. For a while after creation it refused changes to its data model. It holds no customer payments, and takes e-mail only from a connected mailbox, so both went in as notes. Two deal stages were added." },
        { h: "EspoCRM", p: "Each tool is set up by hand, one per action and record type. The assistant needs a role with MCP switched on. Creating a call, task or deal failed until the tools and the role let it name who the record is assigned to. It speaks only the 2026-07-28 version of MCP." },
        { h: "Monica", p: "Version 6 is a preview. A reminder cannot be created in the past, so the overdue one was loaded with the clock of the app set back. Payments and deals went in as notes, and there is no company record." },
        { h: "supacrm", p: "It was loaded through its own write tool. Its Stripe connection was not set up, so payments are lines of text." },
      ] },
    },
    {
      id: "limits",
      h: "What this",
      accent: "does not show",
      p: [
        "One run, one assistant (Claude Sonnet, model claude-sonnet-5-6), a very small set of records. Another assistant may choose other calls, so read calls and tokens as one path through each product, not as its best.",
        "The same assistant loaded the records, so it knew the answers and where they were kept. We make one of the four. Speed, screens, teams, hosting and security were not compared.",
        "Frappe CRM was to be the fifth. It was not run on 24 December 2026: its ready-made image is published for amd64 machines only, and this one was arm64. That is a limit of our setup, not a verdict on it.",
      ],
      more: [
        { href: "https://docs.frappe.io/framework/guides-integration/mcp", label: "Frappe: its MCP support" },
        { href: "https://github.com/alexandre-sarfati/supacrm/tree/main/studies/open-source-crm-mcp", label: "The questions, the records and every call, to run it again" },
      ],
    },
  ],
  faq: [
    { q: "Which open-source CRM has an MCP server?", a: "Twenty and Monica 6 have one built in. EspoCRM has a free official extension. supacrm is made to be used that way. Frappe documents MCP support in its framework, not run here." },
    { q: "Which needed the fewest calls?", a: "supacrm: 20 for the 10 questions in its first run. Twenty and EspoCRM took 33 each, Monica 55." },
    { q: "Can I run this myself?", a: "Yes. The folder linked above holds the questions, the records, the loading scripts and every call with its answer." },
  ],
  near: { guides: ["mcp-crm", "mcp-connector-safety"], proof: { href: "/case", title: "Proof: who killed the deal?", line: "A made-up CRM your assistant reads over MCP, with no account. Add one address and question the team." } },
  who: "maya",
  alt: "Four open-source CRMs connected to one assistant and asked the same ten questions.",
  published: "2026-12-24",
  updated: "2026-12-24",
};

export const GUIDES: readonly Guide[] = [MCP_CRM, CLAUDE_CRM, CHATGPT_MEMORY, CONNECTOR_SAFETY, SHARED_MEMORY, CRM_COMPARED];

/** A guide as a site page: its metadata, share card, breadcrumb name and sitemap entry. */
export const guideSitePage = (g: Guide): SitePage => ({
  path: g.path,
  title: g.title,
  description: g.description,
  name: g.name,
  published: g.published,
  updated: g.updated,
  lang: g.lang,
  twin: g.twin,
  card: { pill: g.pill, lines: [/[.?]$/.test(g.h1) ? g.h1 : `${g.h1}.`], accent: g.lang ? "Demande à ton IA." : "Just ask your AI.", alt: g.alt, who: g.who },
  changeFrequency: "monthly",
  priority: 0.7,
});

export const guideOf = (slug: string) => GUIDES.find((g) => g.slug === slug)!;

/** A guide as plain text, for llms-full.txt. */
export function guideText(g: Guide, site: string): string {
  return [
    `## ${g.h1} (${site}${g.path})`,
    "",
    g.answer,
    "",
    "In short:",
    ...g.tldr.map((x) => `- ${x}`),
    ...g.sections.flatMap((s) => [
      "",
      `### ${s.h} ${s.accent ?? ""}`.trimEnd(),
      "",
      ...s.p.flatMap((x) => [x, ""]).slice(0, -1),
      ...(s.paste ? ["", `${s.paste.label}: ${s.paste.text}`] : []),
      ...(s.chat ? ["", `> You: ${s.chat.ask}`, `> Assistant: ${s.chat.answer}`] : []),
      ...(s.table ? ["", `| ${s.table.head.join(" | ")} |`, `|${" --- |".repeat(s.table.head.length)}`, ...s.table.rows.map((r) => `| ${r.join(" | ")} |`)] : []),
      ...(s.list ? ["", ...s.list.items.map((x, i) => `${s.list!.kind === "steps" ? `${i + 1}.` : "-"} ${x.h ? `${x.h}: ` : ""}${x.p}`)] : []),
      ...(s.more ? ["", ...s.more.map((m) => `- [${m.label}](${m.href.startsWith("/") ? site : ""}${m.href})`)] : []),
    ]),
    "",
    "### Questions",
    "",
    ...g.faq.flatMap((f) => [`- ${f.q} ${f.a}`]),
  ].join("\n");
}
