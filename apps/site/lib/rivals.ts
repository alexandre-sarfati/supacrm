import { LICENSE, PRODUCT_NAME } from "@/lib/site";

// THE NAMED CRMS ON /compare (one part each, owner 2026-12-08: one compare page, not one per CRM): supacrm beside a CRM
// that also has an MCP server. Every line about the other product comes from its own pages, read on the day in `checked` and listed in
// `sources`, so a reader (or an AI quoting the page) can check it. No price figures: plans are named, never priced, and
// a fact that could not be read on their pages is not written. The supacrm column says only what the classic-CRM
// part (lib/pages.ts COMPARE_PAGE) and /docs already say. Re-read every source before changing `checked`.

export type Rival = {
  slug: string;
  /** the product's own spelling */
  name: string;
  description: string;
  /** the day every line about the rival was read on its own pages */
  checked: string;
  h1: string;
  /** the quotable answer: what each one is, and when to pick which, in three sentences */
  answer: string;
  tldr: readonly string[];
  rows: readonly { what: string; supa: string; rival: string }[];
  pickRival: readonly string[];
  pickSupa: readonly string[];
  both: readonly string[];
  sources: readonly { label: string; url: string }[];
  faq: readonly { q: string; a: string }[];
};

const SUPA_MCP = `One MCP server for Claude, ChatGPT, Claude Code, Codex, Cursor, VS Code and Windsurf. Paste one setup line in your assistant and sign in.`;
const SUPA_LICENCE = `Open source under ${LICENSE}. The hosted app is free today, and you can run it yourself on one Postgres.`;
const SUPA_SENDS = "Never sends. A message leaves only from your own accounts, after your yes.";
const SUPA_ONE = "One row per person holds every id: emails, phone numbers, WhatsApp, LinkedIn. Fixed rules propose a link, an AI checks it, and it asks you when they disagree.";

export const RIVALS: readonly Rival[] = [
  {
    slug: "attio",
    name: "Attio",
    description: `Attio and ${PRODUCT_NAME} both let Claude or ChatGPT read and write your CRM over MCP. What differs, row by row, every Attio fact read on its own pages.`,
    checked: "2026-12-07",
    h1: `${PRODUCT_NAME} vs Attio: which CRM should your AI keep?`,
    answer: `Attio is a full CRM with its own app, data model, reports and an MCP server your AI can use. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick Attio for custom objects, reports and sequences; pick ${PRODUCT_NAME} when you want a CRM nobody has to keep.`,
    tldr: [
      `Attio builds records from your email and calendar; ${PRODUCT_NAME} also listens to WhatsApp, LinkedIn, calls, bookings and any tool with a webhook.`,
      "Attio's MCP server is on every plan, the free one included, and can search, create and update records, notes, tasks and lists.",
      `Attio is closed source and hosted only. ${PRODUCT_NAME} is open source, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Official, on all plans. Your assistant can search, create and update records, notes, tasks, lists and views, and search emails and meetings. Querying in SQL through MCP comes with the Ultra plan." },
      { what: "How data gets in", supa: "Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments. Tell your assistant the rest and it remembers.", rival: "Records build themselves from email and calendar, with automatic enrichment. Other tools reach it through its apps and workflows." },
      { what: "The same person on several channels", supa: SUPA_ONE, rival: "People and companies are records with attributes you shape, and email and calendar activity is linked to them." },
      { what: "Data model", supa: "No objects to design: people, what was said, and one simple pipeline view.", rival: "Custom objects, attributes, lists and views you design. The number of objects grows with the plan." },
      { what: "Reports and sequences", supa: "None. Your assistant answers from the book instead.", rival: "Reports on every plan, advanced reporting and sequences from the Pro plan, and an in-app agent, Ask Attio." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Attio. A free plan for up to three seats, then paid plans per workspace with seats added." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Sends email from the Plus plan and runs sequences from the Pro plan." },
    ],
    pickRival: [
      "You want to design your own objects and fields.",
      "A manager needs reports and a forecast.",
      "You want the CRM itself to run sequences.",
      "Your team works in a CRM app every day.",
    ],
    pickSupa: [
      "Nobody on your team keeps a CRM up to date by hand.",
      "People reach you on WhatsApp, LinkedIn and calls, not only by email.",
      "You already ask Claude, ChatGPT or Cursor for everything else.",
      "You want open source you can host yourself.",
    ],
    both: [
      `Yes. Keep Attio for the pipeline and the reports, and let ${PRODUCT_NAME} keep who is who and what was said. With both connectors in your assistant, one chat reads both.`,
      `To move your people over, export them from Attio and drop the file on the Channels page: ${PRODUCT_NAME} reads Attio's own column names. Deals and tasks are not imported.`,
    ],
    sources: [
      { label: "Attio MCP, help center", url: "https://attio.com/help/reference/attio-ai/attio-mcp" },
      { label: "Attio plans", url: "https://attio.com/pricing" },
    ],
    faq: [
      { q: "Does Attio have an MCP server?", a: "Yes. Attio's official MCP server works on all plans, the free one included, and lets an assistant search, create and update records, notes, tasks and lists." },
      { q: `What does ${PRODUCT_NAME} do that Attio does not?`, a: `It fills itself from more than email and calendar: WhatsApp, LinkedIn, calls, bookings and any tool with a webhook land on one row per person. It is also open source and can run on your own server.` },
      { q: `What does Attio do that ${PRODUCT_NAME} does not?`, a: `Custom objects, reports, sequences and an in-app agent. ${PRODUCT_NAME} has no reports and never sends.` },
      { q: `Can I import my Attio contacts into ${PRODUCT_NAME}?`, a: "Yes, the people. Export them from Attio and drop the file on the Channels page. A row needs an email or a LinkedIn address." },
    ],
  },
  {
    slug: "folk",
    name: "folk",
    description: `folk and ${PRODUCT_NAME} both connect Claude, ChatGPT and Cursor to your contacts over MCP. Where they differ, row by row, every folk fact read on its own pages.`,
    checked: "2026-12-07",
    h1: `${PRODUCT_NAME} vs folk: who keeps your contacts up to date?`,
    answer: `folk is a contact-first CRM for small teams, with synced inboxes, a browser extension, pipelines, sequences and a hosted MCP server. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick folk to build lists and send sequences in an app; pick ${PRODUCT_NAME} when you would rather ask than open anything.`,
    tldr: [
      `folk logs email, calendar and WhatsApp for the accounts each member syncs; ${PRODUCT_NAME} adds LinkedIn, calls, bookings and any tool with a webhook to the same row.`,
      "folk's MCP server is included in its Standard, Premium and Enterprise plans and can search, create and update contacts, notes, custom fields and deals.",
      `folk is closed source and hosted only. ${PRODUCT_NAME} is open source, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Hosted, with OAuth sign-in, for Claude, ChatGPT, Cursor, Claude Code, VS Code and more. Your assistant can search people, companies and groups, update contacts, notes and custom fields, and move deals." },
      { what: "How data gets in", supa: "Nobody saves anyone. Mail, WhatsApp, LinkedIn, calls, bookings, forms and payments land on their own, and anything with an MCP or a webhook plugs in.", rival: "Each member syncs email, calendar and WhatsApp accounts (one each on Standard, five on Premium) to log interactions. A browser extension saves contacts from LinkedIn, Gmail and any website, with enrichment, CSV import and Zapier or Make." },
      { what: "The same person on several channels", supa: SUPA_ONE, rival: "Exact duplicates are merged for you, and the rest are suggested for review." },
      { what: "Pipelines and sequences", supa: "One simple pipeline view with fixed columns, and no sequences.", rival: "Pipeline views on every plan, emails sent from folk, and multi-step sequences from the Premium plan." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by folk, priced per member, with a two-week free trial." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Sends emails to one contact or a whole group, and sequences from the Premium plan." },
    ],
    pickRival: [
      "You build lists by hand from LinkedIn and websites.",
      "You want campaigns and sequences sent from your CRM.",
      "Your team likes working in a clean CRM app.",
    ],
    pickSupa: [
      "You never want to click save on a contact again.",
      "Calls, LinkedIn and bookings should land on the same person as mail.",
      "You ask your AI before every meeting.",
      "You want open source you can host yourself.",
    ],
    both: [
      `Yes. folk can stay where you build lists and send sequences, while ${PRODUCT_NAME} keeps what was said on every channel. With both connectors in your assistant, one chat reads both.`,
      `To bring your folk contacts, export them as a CSV and drop the file on the Channels page. A row needs an email or a LinkedIn address.`,
    ],
    sources: [
      { label: "folk MCP, help center", url: "https://help.folk.app/en/articles/15503108-mcp-how-to-connect-folk-to-claude" },
      { label: "folk MCP, developer docs", url: "https://developer.folk.app/mcp/overview" },
      { label: "folk plans", url: "https://www.folk.app/pricing" },
    ],
    faq: [
      { q: "Does folk have an MCP server?", a: "Yes. folk runs a hosted MCP server with OAuth sign-in, included in its Standard, Premium and Enterprise plans. Claude, ChatGPT and Cursor can search and update your folk workspace through it." },
      { q: `What is different in ${PRODUCT_NAME}?`, a: `There is no app to keep open: your AI asks it. LinkedIn, calls, bookings and any tool with a webhook land on the same row as mail and WhatsApp, and the code is open source.` },
      { q: `What does folk do that ${PRODUCT_NAME} does not?`, a: `A browser extension to save contacts, pipeline views you design, dashboards, email campaigns and sequences. ${PRODUCT_NAME} never sends.` },
      { q: `Can I import my folk contacts into ${PRODUCT_NAME}?`, a: "Yes. Export them as a CSV and drop the file on the Channels page." },
    ],
  },
  {
    slug: "hubspot",
    name: "HubSpot",
    description: `HubSpot opened its MCP server to every account in April 2026. How ${PRODUCT_NAME} differs, row by row, every HubSpot fact read on its own developer docs.`,
    checked: "2026-12-07",
    h1: `${PRODUCT_NAME} vs HubSpot: a suite your AI reads, or a memory it keeps?`,
    answer: `HubSpot is a full sales, marketing and service suite whose MCP server lets Claude, ChatGPT, Gemini or Copilot read and change its records. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick HubSpot to run marketing and a sales team; pick ${PRODUCT_NAME} when you only need your AI to know people.`,
    tldr: [
      `HubSpot reads what reaches its own inbox and the records your team keeps; ${PRODUCT_NAME} fills itself from every channel with no one typing.`,
      `You can keep HubSpot and still use ${PRODUCT_NAME}: a HubSpot workflow sends new contacts to it by webhook.`,
      "HubSpot's remote MCP server has been open to every HubSpot account since 13 April 2026; which tools it offers depends on your subscription.",
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "A remote server at mcp.hubspot.com, behind ready connectors for Claude, ChatGPT, Gemini and Copilot. It acts as the signed-in user, and its tools vary by subscription. No bulk import or export through it." },
      { what: "What your AI can read", supa: "Each person with every id, what was said on every channel, each quote traced to the message it comes from.", rival: "Contacts, companies, deals, tickets, calls, emails, meetings, notes, and conversations from the channels connected to its inbox, plus content, campaigns and marketing email." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Your team, its forms, the channels connected to its inbox, and apps from its marketplace." },
      { what: "Scope", supa: "A book of people and one simple pipeline view. No marketing, no service desk, no reports.", rival: "Marketing, sales, service and content tools in one suite, with pipelines, reports and workflows." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by HubSpot. Free tools, then paid hubs by edition." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Sends marketing email, and can publish pages, blog posts and social posts." },
    ],
    pickRival: [
      "You run marketing, sales and support in one suite.",
      "Managers need reports, forecasts and workflows.",
      "You want your CRM to send email and publish content.",
    ],
    pickSupa: [
      "You only need your AI to know who is who and what was said.",
      "People reach you on WhatsApp, LinkedIn and calls as much as by email.",
      "Nobody on your team wants to type into a CRM.",
      "You want open source you can host yourself.",
    ],
    both: [
      `Yes, and many teams will. Keep HubSpot for marketing and the pipeline; a HubSpot workflow's webhook tells ${PRODUCT_NAME} when a contact enters it, and the event lands on that person's row beside their WhatsApp, LinkedIn and calls.`,
      `To bring the people you already have, export your HubSpot contacts and drop the file on the Channels page: ${PRODUCT_NAME} reads HubSpot's own column names.`,
    ],
    sources: [
      { label: "HubSpot MCP server overview, developer docs", url: "https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server" },
      { label: "Using the HubSpot MCP server", url: "https://developers.hubspot.com/docs/build-with-ai/remote-mcp-server" },
      { label: "Remote HubSpot MCP server is generally available", url: "https://developers.hubspot.com/changelog/remote-hubspot-mcp-server-is-now-generally-available" },
    ],
    faq: [
      { q: "Does HubSpot have an MCP server?", a: "Yes. The remote HubSpot MCP server has been generally available to every HubSpot account since 13 April 2026, and powers HubSpot's connectors for Claude, ChatGPT, Gemini and Copilot." },
      { q: `Is ${PRODUCT_NAME} a HubSpot alternative?`, a: `For knowing people, yes: it keeps one row per person from every channel and your AI answers from it. It does not replace HubSpot's marketing, service desk or reports.` },
      { q: `Can ${PRODUCT_NAME} and HubSpot run together?`, a: `Yes. A HubSpot workflow sends a webhook to ${PRODUCT_NAME} when a contact enters it, and you can import HubSpot's contacts export once.` },
      { q: `Does ${PRODUCT_NAME} write back to HubSpot?`, a: `No. ${PRODUCT_NAME} never writes to another CRM. With both connectors in your assistant, one chat reads both.` },
    ],
  },
];

/** The names as a list, for "supacrm vs Attio, folk, HubSpot or …". */
export const RIVAL_LIST = RIVALS.map((r) => r.name).join(", ");

/** The names, in the page's order, as a sentence: "Attio, folk and HubSpot". */
export const RIVAL_NAMES = `${RIVALS.slice(0, -1).map((r) => r.name).join(", ")} and ${RIVALS.at(-1)!.name}`;

// THE GLANCE: the compare page's first table, one short cell per CRM, each cell said at length in that CRM's part below.
export const GLANCE = {
  cols: [PRODUCT_NAME, ...RIVALS.map((r) => r.name), "A classic CRM"],
  rows: [
    { what: "An MCP server for your AI", cells: ["Yes, for every assistant", "Yes, on every plan", "Yes, hosted", "Yes, its tools vary by plan", "Depends on the CRM"] },
    { what: "Fills itself from", cells: ["Mail, WhatsApp, LinkedIn, calls, bookings and any webhook", "Email and calendar", "Email, calendar, WhatsApp and a browser extension", "Its forms, its inbox channels and its apps", "Your team, by hand"] },
    { what: "Reports and custom fields", cells: ["No: you ask", "Yes", "Custom fields and pipeline views", "Yes, a full suite", "Yes"] },
    { what: "Sends for you", cells: ["Never", "Email and sequences, on paid plans", "Emails and sequences", "Marketing email", "Often"] },
    { what: "Open source", cells: [`Yes, ${LICENSE}`, "No", "No", "No", "Usually not"] },
    { what: "Hosting", cells: ["Hosted free today, or your own Postgres", "Hosted by Attio", "Hosted by folk", "Hosted by HubSpot", "Usually hosted, per user"] },
  ],
} as const;

/** A CRM's part of the one compare page (app/compare/page.tsx). */
export const rivalPath = (r: Rival) => `/compare#${r.slug}`;

/** The page's words for llms-full.txt, the same records the page renders. */
export function rivalText(r: Rival, site: string, checked: string): string {
  return [
    `## ${r.h1} (${site}${rivalPath(r)})`,
    "",
    `Every ${r.name} fact read on ${r.name}'s own pages on ${checked}.`,
    "",
    r.answer,
    "",
    "In short:",
    ...r.tldr.map((x) => `- ${x}`),
    "",
    `| | ${PRODUCT_NAME} | ${r.name} |`,
    "|---|---|---|",
    ...r.rows.map((x) => `| ${x.what} | ${x.supa} | ${x.rival} |`),
    "",
    `### Pick ${r.name} if…`,
    "",
    ...r.pickRival.map((x) => `- ${x}`),
    "",
    `### Pick ${PRODUCT_NAME} if…`,
    "",
    ...r.pickSupa.map((x) => `- ${x}`),
    "",
    `### Can I use both?`,
    "",
    ...r.both,
    "",
    "### Sources",
    "",
    ...r.sources.map((s) => `- [${s.label}](${s.url})`),
    "",
    "### Questions",
    "",
    ...r.faq.map((f) => `**${f.q}** ${f.a}`),
  ].join("\n");
}
