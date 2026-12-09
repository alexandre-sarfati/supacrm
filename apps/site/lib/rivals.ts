import { LICENSE, PRODUCT_NAME } from "@/lib/site";

// THE NAMED CRMS ON /compare (one part each, owner 2026-12-08: one compare page, not one per CRM): supacrm beside a CRM
// that also has an MCP server, the open-source ones included (a reader looking for an open-source alternative to one of
// them lands on its part). Every line about the other product comes from its own pages, read on the day in `checked` and listed in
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
  /** its row of the glance, one short cell per question of GLANCE.cols, each said at length in `rows` */
  glance: readonly [mcp: string, fills: string, reports: string, sends: string, open: string, hosting: string];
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
    glance: ["Yes, on every plan", "Email and calendar", "Yes", "Email and sequences, on paid plans", "No", "Hosted by Attio"],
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
    glance: ["Yes, hosted", "Email, calendar, WhatsApp and a browser extension", "Custom fields and pipeline views", "Emails and sequences", "No", "Hosted by folk"],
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
    glance: ["Yes, its tools vary by plan", "Its forms, its inbox channels and its apps", "Yes, a full suite", "Marketing email", "No", "Hosted by HubSpot"],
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
  {
    slug: "pipedrive",
    name: "Pipedrive",
    description: `Pipedrive and ${PRODUCT_NAME} both let Claude or ChatGPT read and write your CRM over MCP. Where the open-source one differs, every Pipedrive fact read on its pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Pipedrive: a sales pipeline, or an open-source memory for people?`,
    answer: `Pipedrive is a sales CRM built around pipelines you shape, with reports, email, automation, a mobile app and an official MCP server. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick Pipedrive when a sales team works deals through stages every day; pick ${PRODUCT_NAME} as the open-source alternative when you mostly need your AI to know who is who and what was said.`,
    tldr: [
      "Pipedrive wins on pipelines: stages you design, forecasts, reports you customise, email campaigns and apps for iPhone and Android.",
      "Pipedrive's MCP server is official, signs in with OAuth and is open to every plan, with a usage limit that depends on the plan.",
      `Pipedrive is closed source and hosted only. ${PRODUCT_NAME} is open source under ${LICENSE}, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Official, built by Pipedrive, with OAuth sign-in and setup guides for ChatGPT and Claude. Your assistant can search deals, contacts, organizations and leads, and create or update deals, contacts and activities, within what your Pipedrive user may see. Open to every plan, with token limits by plan." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Your team, email sync, web forms and the apps of its marketplace. Its meeting feature records and transcribes calls, then proposes CRM updates you approve." },
      { what: "The same person on several channels", supa: SUPA_ONE, rival: "Contacts, organizations, leads and deals are separate records your team links and keeps." },
      { what: "Pipelines and reports", supa: "One simple pipeline view with fixed columns. No forecast, no custom reports.", rival: "This is where Pipedrive wins: pipelines you customise, sales forecasting, goals and customisable reports." },
      { what: "Mobile", supa: "No mobile app of its own. You ask from the assistant you already have.", rival: "A mobile app for iPhone and Android." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Pipedrive, on paid plans after a free trial." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Syncs and tracks your email, and sends email campaigns from templates." },
    ],
    glance: ["Yes, on every plan", "Your team, email sync and forms", "Yes", "Email campaigns", "No", "Hosted by Pipedrive"],
    pickRival: [
      "Your team moves deals through stages you designed.",
      "A manager needs a forecast and reports.",
      "Reps update the CRM from a phone app.",
      "You want email campaigns sent from the CRM.",
    ],
    pickSupa: [
      "Nobody on your team keeps a CRM up to date by hand.",
      "People reach you on WhatsApp, LinkedIn and calls as much as by email.",
      "You want open source you can host yourself.",
      "You do not want a tool that sends in your name.",
    ],
    both: [
      `Yes. Keep Pipedrive for the deals and the forecast, and let ${PRODUCT_NAME} keep who is who and what was said. With both connectors in your assistant, one chat reads both.`,
      `To bring your people over, export them from Pipedrive and drop the file on the Channels page: ${PRODUCT_NAME} reads Pipedrive's own column names. Deals and activities are not imported.`,
    ],
    sources: [
      { label: "Pipedrive MCP server", url: "https://www.pipedrive.com/en/features/mcp-server" },
      { label: "Pipedrive MCP, knowledge base", url: "https://support.pipedrive.com/en/article/mcp" },
      { label: "Pipedrive features", url: "https://www.pipedrive.com/en/products" },
      { label: "Pipedrive mobile app", url: "https://www.pipedrive.com/en/crm/solutions/mobile-crm" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an open-source alternative to Pipedrive?`, a: `For remembering people, yes: the code is open under ${LICENSE}, you can host it yourself, and your AI reads and writes it. It does not replace Pipedrive's custom pipelines, forecasts or mobile app.` },
      { q: "Does Pipedrive have an MCP server?", a: "Yes. Pipedrive's official MCP server is open to customers on every plan, signs in with OAuth and works with ChatGPT, Claude and other assistants that take a custom MCP connection." },
      { q: `What does Pipedrive do that ${PRODUCT_NAME} does not?`, a: `Pipelines you design, sales forecasting, customisable reports, email campaigns and a mobile app. ${PRODUCT_NAME} has one fixed pipeline view and never sends.` },
      { q: `Can I import my Pipedrive contacts into ${PRODUCT_NAME}?`, a: "Yes, the people. Export them from Pipedrive and drop the file on the Channels page. A row needs an email or a LinkedIn address." },
    ],
  },
  {
    slug: "salesforce",
    name: "Salesforce",
    description: `Salesforce is a platform for sales, service and marketing with hosted MCP servers. How open-source ${PRODUCT_NAME} differs, every Salesforce fact read on its pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Salesforce: a platform an admin runs, or an open-source memory for people?`,
    answer: `Salesforce is a platform for sales, service and marketing teams, with its own agents, analytics, automation and mobile app, and hosted MCP servers an admin sets up. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick Salesforce when a company runs its sales and service process on one platform; pick ${PRODUCT_NAME} as the open-source alternative when a small team only needs its AI to know people.`,
    tldr: [
      "Salesforce wins on scope: sales, service and marketing products, analytics, automation, a partner marketplace and a mobile app.",
      "Salesforce Hosted MCP Servers let Claude, ChatGPT or Cursor act as an authorized user; an admin configures them, and production use is billed by usage.",
      `Salesforce is closed source and hosted only. ${PRODUCT_NAME} is open source under ${LICENSE}, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Salesforce Hosted MCP Servers, configured once by an admin in the org. Claude, ChatGPT, Cursor or a custom agent then signs in per user with OAuth and can read, create, update and delete records within that user's permissions. In a production org they require usage-based billing." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Your teams, its own products, its automation and the apps of its partner marketplace." },
      { what: "Scope", supa: "A book of people and one simple pipeline view. No marketing, no service desk, no reports.", rival: "This is where Salesforce wins: separate products for sales, service and marketing, its own AI agents, analytics, and a platform to build and automate on." },
      { what: "Setup", supa: "Paste one line in your assistant and sign in.", rival: "An admin prepares the org, registers each AI client and sets up the servers before a user connects." },
      { what: "Mobile", supa: "No mobile app of its own. You ask from the assistant you already have.", rival: "A mobile app for iPhone, iPad and Android." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Salesforce, sold by product and edition." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Its marketing product plans, creates and runs campaigns." },
    ],
    glance: ["Yes, set up by an admin", "Your teams, its products and its apps", "Yes, a full platform", "Marketing campaigns", "No", "Hosted by Salesforce"],
    pickRival: [
      "Sales, service and marketing teams share one platform.",
      "You have an admin, or a partner, to configure it.",
      "You need analytics, automation and a process built to your rules.",
      "Reps work from a mobile app.",
    ],
    pickSupa: [
      "You are a founder or a small team with no CRM admin.",
      "You only need your AI to know who is who and what was said.",
      "You want open source you can host yourself.",
      "You want to be set up in the time it takes to paste one line.",
    ],
    both: [
      `Yes. Salesforce stays the system your company reports from, and ${PRODUCT_NAME} keeps what was said with each person on every channel. ${PRODUCT_NAME} never writes to Salesforce; with both connectors in your assistant, one chat reads both.`,
      `To bring your people over, export them from Salesforce and drop the file on the Channels page: ${PRODUCT_NAME} reads Salesforce's own column names. Opportunities and custom objects are not imported.`,
    ],
    sources: [
      { label: "Salesforce Hosted MCP Servers, developer docs", url: "https://developer.salesforce.com/docs/platform/hosted-mcp-servers/guide/hosted-mcp-servers-overview.html" },
      { label: "Salesforce CRM", url: "https://www.salesforce.com/crm/" },
      { label: "Salesforce mobile app", url: "https://www.salesforce.com/products/mobile/" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an open-source alternative to Salesforce?`, a: `Only for the part where people remember people. The code is open under ${LICENSE} and you can host it yourself, but it has no service desk, no marketing product, no analytics and no custom objects.` },
      { q: "Does Salesforce have an MCP server?", a: "Yes. Salesforce Hosted MCP Servers let any MCP client, such as Claude, ChatGPT or Cursor, connect to an org and act for an authorized user, once an admin has configured them." },
      { q: `Who should not pick ${PRODUCT_NAME} over Salesforce?`, a: "A company whose sales, service and marketing teams need one platform with reports, automation and permissions built to its own process." },
      { q: `Can I import my Salesforce contacts into ${PRODUCT_NAME}?`, a: "Yes, the people. Export them from Salesforce and drop the file on the Channels page. A row needs an email or a LinkedIn address." },
    ],
  },
  {
    slug: "zoho-crm",
    name: "Zoho CRM",
    description: `Zoho CRM is a sales CRM with forecasts, workflows and four MCP servers of its own. How open-source ${PRODUCT_NAME} differs, every Zoho CRM fact read on its own pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Zoho CRM: a sales process you configure, or an open-source memory for people?`,
    answer: `Zoho CRM is a sales CRM with pipelines, forecasts, workflows, follow-up cadences, modules you design and its own AI, plus four pre-built MCP servers. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick Zoho CRM to run a structured sales process in an app; pick ${PRODUCT_NAME} as the open-source alternative when nobody on your team wants to type.`,
    tldr: [
      "Zoho CRM wins on process: forecasts, territories, quotes, workflow rules, cadences, and modules and layouts you design.",
      "Zoho CRM offers four pre-built MCP servers, hosted by Zoho: one reads data, one changes records, one changes the data model, one handles workflows.",
      `Zoho CRM is closed source and hosted only. ${PRODUCT_NAME} is open source under ${LICENSE}, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Four pre-built servers, hosted by Zoho, that you install one by one: read-only data insights, record operations (create, read, update, delete, also in bulk), module customisation, and workflow automation. Its docs name Cursor, Claude Desktop, VS Code and Windsurf." },
      { what: "What your AI may change", supa: `Two tools: one looks people up, one writes down what happened. It cannot delete in bulk or change the shape of your data.`, rival: "With the matching server installed, an assistant can delete records in bulk and create modules and fields." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Your team, its lead capture and its channels." },
      { what: "Process and reports", supa: "One simple pipeline view with fixed columns. No forecast, no workflow builder, no custom fields.", rival: "This is where Zoho CRM wins: forecasts, territory management, quotes, workflow rules, a guided sales process, and modules and page layouts you design." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Zoho, with a free trial." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Runs cadences: sequences of follow-ups that branch on each reply." },
    ],
    glance: ["Yes, four servers", "Your team and its lead capture", "Yes, with forecasts", "Follow-up cadences", "No", "Hosted by Zoho"],
    pickRival: [
      "You want workflow rules and a guided sales process.",
      "A manager needs forecasts and territories.",
      "You want to design your own modules and layouts.",
      "You want the CRM to run follow-up cadences.",
    ],
    pickSupa: [
      "Nobody on your team keeps a CRM up to date by hand.",
      "You want an assistant that can look up and note, and nothing riskier.",
      "People reach you on WhatsApp, LinkedIn and calls as much as by email.",
      "You want open source you can host yourself.",
    ],
    both: [
      `Yes. Zoho CRM can stay the place your sales process runs, while ${PRODUCT_NAME} keeps what was said with each person on every channel. With both connectors in your assistant, one chat reads both.`,
      `To bring your people over, export your contacts from Zoho CRM as a CSV and drop the file on the Channels page. A row needs an email or a LinkedIn address. Deals are not imported.`,
    ],
    sources: [
      { label: "Zoho CRM MCP servers, developer docs", url: "https://www.zoho.com/crm/developer/docs/mcp/overview.html" },
      { label: "Zoho CRM", url: "https://www.zoho.com/crm/" },
      { label: "Zoho CRM features", url: "https://www.zoho.com/crm/features.html" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an open-source alternative to Zoho CRM?`, a: `For remembering people, yes: the code is open under ${LICENSE}, you can host it yourself, and your AI reads and writes it. It does not replace Zoho CRM's forecasts, workflows or custom modules.` },
      { q: "Does Zoho CRM have an MCP server?", a: "Yes, four. Zoho CRM provides pre-built MCP servers for data insights, data operations, module customisation and workflow automation, and hosts them itself." },
      { q: `What does Zoho CRM do that ${PRODUCT_NAME} does not?`, a: `Forecasts, territories, quotes, workflow rules, cadences and modules you design. ${PRODUCT_NAME} has one fixed pipeline view and never sends.` },
      { q: `Can I import my Zoho CRM contacts into ${PRODUCT_NAME}?`, a: "Yes, as a CSV. Export your contacts and drop the file on the Channels page." },
    ],
  },
  {
    slug: "close",
    name: "Close",
    description: `Close is a sales CRM with calling, email and SMS built in, and a remote MCP server. How open-source ${PRODUCT_NAME} differs, every Close fact read on its own pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Close: a CRM that calls and emails, or an open-source one that only remembers?`,
    answer: `Close is a sales CRM with calling, email and SMS built in, plus pipelines, workflows, reporting, its own AI assistant and a remote MCP server. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and it never sends. Pick Close when your reps call, email and text leads from the CRM all day; pick ${PRODUCT_NAME} as the open-source alternative when you reach people from your own accounts and want your AI to remember it.`,
    tldr: [
      "Close wins on outreach: dialers, call recording, email, SMS and multi-step workflows across all three, with reporting on the activity.",
      "Close's remote MCP server signs in with OAuth and has three levels of access: read, write, and write with deletion.",
      `Close is closed source and hosted only. ${PRODUCT_NAME} is open source under ${LICENSE}, and you can host it yourself.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "A remote server over Streamable HTTP with OAuth sign-in and three scopes: read, write, and write with deletion. Close lists an official ChatGPT app and a Claude connector, with setup for Claude Code, Cursor, VS Code and n8n." },
      { what: "How data gets in", supa: "It listens to the accounts you already use: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments, and anything with an MCP or a webhook.", rival: "Calls, emails and texts made in Close are saved on the lead without anyone logging them. Web forms create leads, and WhatsApp conversations appear on the lead." },
      { what: "Pipelines and reports", supa: "One simple pipeline view with fixed columns. No forecast, no dashboards.", rival: "Several pipelines, custom fields, activities and objects, dashboards for activity, pipeline and forecasting." },
      { what: "Calling", supa: "None. It notes that a call happened when your calling tool tells it.", rival: "Built in: calls from the browser or its mobile app, power and predictive dialers on its higher plans, call recording." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Close, with a free trial." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Sends email from your Gmail or Outlook address and SMS from your business number, and runs multi-step workflows across email, SMS and calls." },
    ],
    glance: ["Yes, remote with OAuth", "Calls, email and SMS made in Close, and its forms", "Yes", "Email, SMS and calls", "No", "Hosted by Close"],
    pickRival: [
      "Your reps call, email and text leads all day.",
      "You want dialers and call recording inside the CRM.",
      "You want follow-up that runs by itself across email, SMS and calls.",
      "A manager reviews activity and pipeline on dashboards.",
    ],
    pickSupa: [
      "You write to people from your own mailbox and your own phone.",
      "You do not want a tool that sends in your name.",
      "People reach you on WhatsApp and LinkedIn as much as by email.",
      "You want open source you can host yourself.",
    ],
    both: [
      `Yes. Close can stay where your reps call and send, while ${PRODUCT_NAME} keeps what was said on the channels Close does not see. With both connectors in your assistant, one chat reads both.`,
      `To bring your people over, export your leads and contacts from Close as a CSV and drop the file on the Channels page. A row needs an email or a LinkedIn address.`,
    ],
    sources: [
      { label: "Close MCP server, help center", url: "https://help.close.com/integrations/close-mcp-server" },
      { label: "Close features", url: "https://close.com/product" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an open-source alternative to Close?`, a: `Only if you do not need the CRM to call or send. The code is open under ${LICENSE} and you can host it yourself, but it has no dialer, no SMS and no email sending.` },
      { q: "Does Close have an MCP server?", a: "Yes. Close runs a remote MCP server with OAuth sign-in, used by its ChatGPT app and its Claude connector, and open to other MCP clients." },
      { q: `What does Close do that ${PRODUCT_NAME} does not?`, a: `Calling with dialers and recording, email and SMS sending, multi-step workflows, several pipelines and dashboards. ${PRODUCT_NAME} never sends.` },
      { q: `Can I import my Close contacts into ${PRODUCT_NAME}?`, a: "Yes, as a CSV. Export them from Close and drop the file on the Channels page." },
    ],
  },
  {
    slug: "affinity",
    name: "Affinity",
    description: `Affinity is a CRM for private capital with relationship intelligence and an MCP server. How open-source ${PRODUCT_NAME} differs, every Affinity fact read on its pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Affinity: a deal team's CRM, or an open-source memory for people?`,
    answer: `Affinity is a CRM for private capital: venture, private equity and investment banking teams. It captures email, meetings and calendar activity across the firm, shows who knows whom, enriches records and has its own agents and an MCP server. ${PRODUCT_NAME} is an open-source CRM made only for your AI, for any trade: it fills itself from every channel into one row per person. Pick Affinity when a deal team needs relationship intelligence across the firm; pick ${PRODUCT_NAME} as the open-source alternative when you want a memory for people you can host yourself.`,
    tldr: [
      "Affinity wins for deal teams: firm-wide capture of email and meetings, warm introduction paths, enrichment from data providers, analytics and a mobile app.",
      "Affinity's MCP server needs its Scale, Advanced or Enterprise plan, runs hosted or locally, and works with Claude, ChatGPT, Copilot and more.",
      `Affinity is closed source and sold through a demo. ${PRODUCT_NAME} is open source under ${LICENSE}, hosted free today, or on your own server.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Affinity MCP, hosted or local, for Claude, ChatGPT, Copilot, Notion agents and Gemini CLI. An assistant can query, update and clean up the CRM and set reminders, within the user's permissions. It requires the Scale, Advanced or Enterprise plan, and an admin can switch it off per client." },
      { what: "How data gets in", supa: "Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Every email, meeting and calendar interaction is captured across the firm with no manual logging, and records are enriched from more than 40 sources." },
      { what: "Who knows whom", supa: "It keeps what your own workspace said with each person. It does not map introductions.", rival: "This is where Affinity wins: relationship intelligence that shows who at your firm can open a door, and the warm paths to a company." },
      { what: "Who it is for", supa: "Anyone whose AI should know the people they deal with: founders, sales, support, recruiters, agencies, investors.", rival: "Private equity, venture capital, private credit, investment banking and similar firms." },
      { what: "Reports and mobile", supa: "No reports and no mobile app of its own. You ask from the assistant you already have.", rival: "Analytics and reporting, agents that prepare meetings and take notes, and a mobile app." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Closed source, hosted by Affinity, sold through a demo request." },
    ],
    glance: ["Yes, on three of its plans", "Email, meetings and calendar, across the firm", "Yes", "Not said on the pages we read", "No", "Hosted by Affinity"],
    pickRival: [
      "You are a venture, private equity or banking team.",
      "You need to see who at the firm knows a founder or an investor.",
      "You want records enriched from market data providers.",
      "Partners need analytics on the pipeline of deals.",
    ],
    pickSupa: [
      "You are one investor, an angel or a small fund without a CRM budget.",
      "People reach you on WhatsApp, LinkedIn and calls as much as by email.",
      "You want open source you can host yourself.",
      "You want to start today, without a demo.",
    ],
    both: [
      `Yes. Affinity stays the firm's record of deals and relationships, and ${PRODUCT_NAME} can keep one person's own conversations on the channels Affinity does not capture. ${PRODUCT_NAME} never writes to Affinity; with both connectors in your assistant, one chat reads both.`,
      `To bring people over, export a list from Affinity as a CSV and drop the file on the Channels page. A row needs an email or a LinkedIn address.`,
    ],
    sources: [
      { label: "Getting started with Affinity MCP, help center", url: "https://support.affinity.co/s/article/Getting-started-with-Affinity-MCP" },
      { label: "Affinity", url: "https://www.affinity.co/" },
      { label: "Affinity CRM", url: "https://www.affinity.co/product/crm" },
      { label: "Affinity mobile", url: "https://www.affinity.co/product/mobile" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an open-source alternative to Affinity?`, a: `For one person or a small team that wants its AI to remember people, yes: the code is open under ${LICENSE} and you can host it yourself. It has no relationship intelligence across a firm, no enrichment and no deal analytics.` },
      { q: "Does Affinity have an MCP server?", a: "Yes. Affinity MCP connects Claude, ChatGPT, Copilot and other tools to the CRM, hosted or local. It requires Affinity's Scale, Advanced or Enterprise plan." },
      { q: `What does Affinity do that ${PRODUCT_NAME} does not?`, a: "It captures activity across a whole firm, shows who knows whom, enriches records from data providers and reports on deals." },
      { q: `Is ${PRODUCT_NAME} only for sales?`, a: "No. It keeps the people you deal with, whatever your trade: customers, candidates, partners or investors." },
    ],
  },
  {
    slug: "twenty",
    name: "Twenty",
    description: `Twenty and ${PRODUCT_NAME} are both open-source CRMs with an MCP server. One is a CRM you build and open, the other a memory your AI keeps. Facts read on its pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Twenty: two open-source CRMs, which one should your AI keep?`,
    answer: `Twenty is an open-source CRM you build to your own needs: custom objects, views, workflows and dashboards, in an app your team opens, on its cloud or your own server, with an MCP server. ${PRODUCT_NAME} is an open-source CRM made only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick Twenty when a technical team wants a custom CRM it owns; pick ${PRODUCT_NAME} when you want no CRM to build or keep, only an assistant that knows people.`,
    tldr: [
      "Twenty wins on building: objects, fields and views you define, also as code, with workflows, dashboards and a full app for the team.",
      "Both are open source and self-hostable. Twenty is mostly AGPL-3.0, with some files under a commercial licence; it runs with Docker Compose.",
      `Twenty's MCP server gives an assistant the whole CRM, data model included. ${PRODUCT_NAME}'s gives it two tools: look people up, and write down what happened.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "Built in, at your workspace address, on its cloud and self-hosted, with OAuth or an API key. Tools find, create, update, delete and merge records of any object, and others change the data model, workflows, dashboards and views." },
      { what: "What your AI may change", supa: "Two tools: one looks people up, one writes down what happened. It cannot delete records or change the shape of your data.", rival: "Records of every object, and the data model itself, within the permissions of the user or key." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "Your team, imports, its email and calendar connection, its API and the workflows you build." },
      { what: "Data model", supa: "No objects to design: people, what was said, and one simple pipeline view.", rival: "This is where Twenty wins: objects, fields, views and layouts you define in the app or as code, with workflows and dashboards on top." },
      { what: "Licence", supa: `Open source under ${LICENSE}.`, rival: "Open source, mostly under AGPL-3.0. Its licence file says some files are under a commercial licence and some packages under MIT." },
      { what: "Hosting", supa: "Hosted free today, or run it yourself with Node and one Postgres.", rival: "Its managed cloud, with a 30-day trial, or self-hosted with Docker Compose. Its stack lists PostgreSQL and Redis." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Its user guide has a section on email campaigns." },
    ],
    glance: ["Yes, cloud and self-hosted", "Your team, imports, email and calendar", "Yes, also as code", "Email campaigns", "Yes, mostly AGPL-3.0", "Its cloud, or self-hosted with Docker"],
    pickRival: [
      "You want an open-source CRM your team opens and works in.",
      "You need your own objects, fields and views.",
      "Developers on your team want to version the CRM like code.",
      "You are moving a whole sales process off a closed CRM.",
    ],
    pickSupa: [
      "You do not want to build or keep a CRM at all.",
      "You want every channel to land on one row per person by itself.",
      "You want your assistant limited to looking up and noting.",
      "You want a self-host with one database.",
    ],
    both: [
      `Yes. Twenty can hold your companies, deals and custom objects, while ${PRODUCT_NAME} keeps what was said with each person on every channel. Both are open source, so both can run on your own server, and one chat can read both.`,
      `To bring your people over, export them from Twenty as a CSV and drop the file on the Channels page. A row needs an email or a LinkedIn address.`,
    ],
    sources: [
      { label: "Twenty", url: "https://twenty.com/" },
      { label: "Twenty MCP server, user guide", url: "https://docs.twenty.com/user-guide/ai/capabilities/mcp" },
      { label: "Twenty README", url: "https://github.com/twentyhq/twenty/blob/main/README.md" },
      { label: "Twenty licence file", url: "https://github.com/twentyhq/twenty/blob/main/LICENSE" },
    ],
    faq: [
      { q: `Twenty or ${PRODUCT_NAME}: which open-source CRM should I self-host?`, a: `Twenty if your team wants a full CRM app with its own data model. ${PRODUCT_NAME} if you want a small memory for people that your assistant reads and writes, with nothing to design.` },
      { q: "Does Twenty have an MCP server?", a: "Yes. Twenty serves an MCP endpoint at your workspace address, on its cloud and on a self-hosted instance, with OAuth or an API key." },
      { q: `What does Twenty do that ${PRODUCT_NAME} does not?`, a: `Custom objects and fields, views and layouts, workflows, dashboards, and an app made for a team to work in. ${PRODUCT_NAME} has one fixed pipeline view and no reports.` },
      { q: "Are both really open source?", a: `${PRODUCT_NAME} is under ${LICENSE}. Twenty's licence file says it is mostly under AGPL-3.0, with some files under a commercial licence.` },
    ],
  },
  {
    slug: "monica",
    name: "Monica",
    description: `Monica is an open-source personal CRM for family and friends. ${PRODUCT_NAME} is an open-source CRM for the people you work with. Monica facts read on its own pages.`,
    checked: "2026-12-09",
    h1: `${PRODUCT_NAME} vs Monica: two open-source CRMs for people, at home or at work?`,
    answer: `Monica is an open-source personal CRM: you write down the people you care about, their birthdays, your shared life events and the things you own, and it reminds you. ${PRODUCT_NAME} is an open-source CRM for the people you work with: it fills itself from your mail, chats, calls and bookings into one row per person, and your AI answers from it. Pick Monica for your private life; pick ${PRODUCT_NAME} for customers, leads, candidates and partners.`,
    tldr: [
      "Monica says it is not a sales CRM: it is for family, friends and the people you mean to keep in touch with.",
      `Both are open source under AGPL-3.0, both can be self-hosted, and both have an MCP server for your assistant.`,
      `In Monica you write things down yourself. ${PRODUCT_NAME} is written by your channels.`,
    ],
    rows: [
      { what: "MCP server", supa: SUPA_MCP, rival: "An MCP server and a JSON API let your own assistant work with your data, and you choose which vaults it can read. Monica has no AI built in." },
      { what: "Who it is for", supa: "The people you work with: customers, leads, candidates, partners, investors. A whole team shares one workspace.", rival: "Your private life: family, friends, relationships, reminders, life events, possessions and notes. Its README calls it a single user application." },
      { what: "How data gets in", supa: "Nobody types. Anything with an MCP or a webhook feeds it: mail, WhatsApp, LinkedIn, calls, bookings, forms, payments.", rival: "You write it down: contacts, life events, notes, laid out by templates you design." },
      { what: "What it keeps beyond people", supa: "Nothing else: people, and what was said with them.", rival: "This is where Monica goes further: family trees and groups, a journal of life events, possessions and where they are, and a knowledge base." },
      { what: "Licence and hosting", supa: SUPA_LICENCE, rival: "Open source under AGPL-3.0. Self-hosted with one Docker command and every feature, or hosted by Monica on a paid account." },
      { what: "Sending", supa: SUPA_SENDS, rival: "Sends reminders to you, by email or another notification channel, for the dates you asked about." },
    ],
    glance: ["Yes", "What you write down yourself", "Templates you design, no sales reports", "Only reminders, to you", "Yes, AGPL-3.0", "Hosted by Monica, or self-hosted with Docker"],
    pickRival: [
      "You want to remember birthdays, family and friends.",
      "You like writing things down yourself, in your own layout.",
      "You also want to track what you own and what you learned.",
      "It is for you alone, not for a team.",
    ],
    pickSupa: [
      "The people are customers, leads, candidates or partners.",
      "You want mail, chats, calls and bookings to write themselves down.",
      "A team shares the same people.",
      "You ask your AI before every meeting.",
    ],
    both: [
      `Yes, and they do not overlap much: Monica for your private life, ${PRODUCT_NAME} for work. Both are open source and both have an MCP server, so one assistant can read each when you ask.`,
      `Nothing syncs between the two, and ${PRODUCT_NAME} never writes to Monica.`,
    ],
    sources: [
      { label: "Monica", url: "https://www.monicahq.com/" },
      { label: "Monica README", url: "https://github.com/monicahq/monica/blob/main/README.md" },
      { label: "Monica licence file", url: "https://github.com/monicahq/monica/blob/main/LICENSE.md" },
    ],
    faq: [
      { q: `Is ${PRODUCT_NAME} an alternative to Monica?`, a: `For work contacts, yes. For family and friends, Monica is the better fit: it is made for birthdays, relationships and life events, which ${PRODUCT_NAME} does not model.` },
      { q: "Does Monica have an MCP server?", a: "Yes. Monica offers an MCP server and a JSON API, and lets you choose which vaults an assistant can read." },
      { q: "Are both open source?", a: `Yes, both under AGPL-3.0, and both can run on your own server.` },
      { q: "Which one fills itself?", a: `${PRODUCT_NAME}. Monica keeps what you write down; ${PRODUCT_NAME} listens to your mail, chats, calls and bookings.` },
    ],
  },
];

/** The names as a list, for "supacrm vs Attio, folk, HubSpot or …". */
export const RIVAL_LIST = RIVALS.map((r) => r.name).join(", ");

const named = (slugs: readonly string[]) => slugs.map((s) => RIVALS.find((r) => r.slug === s)!.name).join(", ");
/** The short forms a results page has room for: three names for the title, five for the description, and how many CRMs are left. */
const TITLE_SLUGS = ["hubspot", "pipedrive", "salesforce"] as const;
const LINE_SLUGS = [...TITLE_SLUGS, "attio", "twenty"] as const;
export const RIVAL_TITLE = `${named(TITLE_SLUGS)} and ${RIVALS.length - TITLE_SLUGS.length} more CRMs`;
export const RIVAL_LINE = `${named(LINE_SLUGS)} and ${RIVALS.length - LINE_SLUGS.length} more CRMs`;

// THE GLANCE: the compare page's first table, one row per CRM and one short cell per question, each cell said at length
// in that CRM's part below (a named CRM's cells are its record's `glance`).
export const GLANCE = {
  cols: ["An MCP server for your AI", "Fills itself from", "Reports and custom fields", "Sends for you", "Open source", "Hosting"],
  rows: [
    { id: null, name: PRODUCT_NAME, cells: ["Yes, for every assistant", "Mail, WhatsApp, LinkedIn, calls, bookings and any webhook", "No: you ask", "Never", `Yes, ${LICENSE}`, "Hosted free today, or your own Postgres"] },
    ...RIVALS.map((r) => ({ id: r.slug, name: r.name, cells: r.glance })),
    { id: "classic-crm", name: "A classic CRM", cells: ["Depends on the CRM", "Your team, by hand", "Yes", "Often", "Usually not", "Usually hosted, per user"] },
  ] as readonly { id: string | null; name: string; cells: readonly string[] }[],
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
