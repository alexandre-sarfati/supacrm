import type { Metadata } from "next";
import { CHANNEL_PAGES, CHANNELS_HUB } from "@/lib/channel-pages";
import { CONTACT_LABEL, LICENSE, PRODUCT_NAME, SITE_URL } from "@/lib/site";
import { GUIDES, guideSitePage } from "@/lib/guides";
import { UNANSWERED_PAGE } from "@/lib/unanswered";
import { RIVAL_LINE, RIVAL_LIST, RIVAL_TITLE, RIVALS } from "@/lib/rivals";
import { PEOPLE, type PersonId } from "@/lib/people";
import { FR_GUIDE, FR_HOME } from "@/lib/fr";

// THE SITE'S PAGES, one record each: the address, what a results page shows (title under ~60 characters, description
// under ~160), the share card's words, the breadcrumb name, and the day its words last changed (the sitemap's lastmod:
// bump `updated` with the words, never with a deploy). The legal pages' words live here too.

export type SitePage = {
  path: string;
  title: string;
  description: string;
  name: string;
  /** the day the page first went live, and the day its words last changed */
  published: string;
  updated: string;
  /** the share card (components/landing/share-card.tsx): its pill, its headline lines, the accent line; on a channel
   *  page, the channel whose tile the ring features and the person wearing it */
  card: { pill: string; lines: readonly string[]; accent: string; alt: string; who?: PersonId };
  /** where the share image is served, when not at `<path>/opengraph-image` (a channel page's carries its own alt) */
  image?: string;
  /** the page's language, English when left out */
  lang?: "fr";
  /** the path of the same page in the other language (hreflang, the bar's link) */
  twin?: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

export const HOME: SitePage = {
  path: "/",
  twin: "/fr",
  // The title says the hero's line, the description its sub-line (app/page.tsx HERO).
  title: `${PRODUCT_NAME}: the CRM that fills itself. Just ask your AI.`,
  description: "An open-source CRM your AI assistant reads and writes over MCP. One page per person, filled from the channels you connect. It never sends a message.",
  name: PRODUCT_NAME,
  published: "2026-12-07",
  updated: "2026-12-07",
  card: {
    pill: "Open source · free",
    lines: ["The CRM that", "fills itself."],
    accent: "Just ask your AI.",
    alt: `${PRODUCT_NAME}: the CRM that fills itself. One person in the middle of a ring; each part of the ring is a channel.`,
  },
  changeFrequency: "weekly",
  priority: 1,
};

export const DOCS_PAGE: SitePage = {
  path: "/docs",
  title: "Give your assistant a memory for people: CRM MCP setup",
  description: `One line, and Claude, ChatGPT, Cursor or any MCP client knows everyone you deal with. The exact setup for each assistant, and how to run ${PRODUCT_NAME} yourself.`,
  name: "Docs",
  published: "2026-12-07",
  updated: "2026-12-24",
  card: { pill: "Docs", lines: ["Give your assistant"], accent: "a memory for people.", alt: `${PRODUCT_NAME} docs: give your assistant a memory for people, in one line.` },
  changeFrequency: "monthly",
  priority: 0.6,
};

type Legal = { page: SitePage; words: { title: string; updated: string; lead: string; parts: readonly { h: string; p: readonly string[] }[] } };

// /privacy: what the hosted app keeps (packages/db/src/schema.ts) and what the assistant's kit keeps on the Mac (kit/README.md).
// FOR THE OWNER: minimal and honest, written for the launch; no legal entity is named. Read it before the repo opens.
export const PRIVACY_PAGE: Legal = {
  page: {
    path: "/privacy",
    title: `Privacy policy: what ${PRODUCT_NAME} keeps, and what stays yours`,
    description: `What ${PRODUCT_NAME} keeps about you and the people you talk to, what stays on your own machine, what we never do with it, and how to have all of it deleted.`,
    name: "Privacy",
    published: "2026-12-07",
    updated: "2026-12-07",
    card: { pill: "Privacy", lines: ["Your people stay yours."], accent: "Nothing to sell.", alt: `${PRODUCT_NAME}’s privacy page: your people stay yours, nothing to sell.` },
    changeFrequency: "yearly",
    priority: 0.2,
  },
  words: {
    title: "Privacy policy",
    updated: "Last updated 7 December 2026",
    lead: `${PRODUCT_NAME} keeps what your AI needs to remember people. Nothing more, and nothing to sell.`,
    parts: [
      {
        h: "What the hosted app keeps",
        p: [
          "Your email address and name, from your sign-in (Google or an email link), and the workspace you belong to.",
          "Your team's CRM: one row per person you talk to, with the ids your assistant gave it (email, phone, profile links), and the dated lines it logs: what happened, the brief, the reminders you set.",
          "Keys for your assistant are kept only as a fingerprint, never in clear. A signed cookie keeps you signed in. No advertising trackers.",
        ],
      },
      {
        h: "What stays on your machine",
        p: [
          "Your assistant reads your mailbox and your messages on your own computer, when it needs them. The book gets one line per message: who, when, which channel, and its first words. Never the whole text.",
          "The tokens for your mailbox and calendar stay on your computer, in its password safe.",
        ],
      },
      {
        h: "How we count visits to the site and the app",
        p: [
          "We count visits and a few steps (the setup line copied and for which assistant, a docs or channel page read, a call booked, a sign-up, a workspace made, an assistant's first call, a first event received) with Vercel Web Analytics. It sets no cookie and keeps no name, email or workspace: only the page, the step, and the browser, country and device kind.",
          "We also record how pages are used with Microsoft Clarity: where people press and scroll, to fix what confuses them. It sets no cookie, what you type is masked, and on the app every word on screen is masked, so nobody's CRM is ever recorded. Microsoft keeps these recordings for us; it does not load until you move on the page.",
          "To opt out, turn on Global Privacy Control or Do Not Track in your browser: Clarity then never loads. A content blocker stops both.",
        ],
      },
      {
        h: "What we never do",
        p: ["We do not sell or rent your data or your book. We share it only with the services that run the app (hosting, database, and the two analytics tools above, which never see your book), only to do that work. Nothing is sent to the people in your book by us: every message leaves from your own accounts, after your yes."],
      },
      {
        h: "Self-hosted",
        p: [`Run ${PRODUCT_NAME} on your own server and none of this reaches us.`],
      },
      {
        h: "Deletion and questions",
        p: [`Contact us through ${CONTACT_LABEL} to have your account, your workspace or one person's data deleted, or to ask what we hold. We answer within 30 days.`],
      },
    ],
  },
};

// /terms: a free product, given as is. FOR THE OWNER: minimal and honest, no legal entity named.
export const TERMS_PAGE: Legal = {
  page: {
    path: "/terms",
    title: `Terms of use: a free, open-source CRM, given as is · ${PRODUCT_NAME}`,
    description: `${PRODUCT_NAME}’s terms of use: the CRM is free today and open source, given as is. What you may use it for, what you may not, and what we do not promise.`,
    name: "Terms",
    published: "2026-12-07",
    updated: "2026-12-07",
    card: { pill: "Terms", lines: ["Free today,"], accent: "used with care.", alt: `${PRODUCT_NAME}’s terms: free today, used with care.` },
    changeFrequency: "yearly",
    priority: 0.2,
  },
  words: {
    title: "Terms of use",
    updated: "Last updated 7 December 2026",
    lead: `By using ${PRODUCT_NAME} (the site, the hosted app or its MCP server) you agree to these terms.`,
    parts: [
      {
        h: "Free today",
        p: [`The hosted app is free today. If we ever charge for it, we will say so here first, and the code stays open source under ${LICENSE}: you can always run it yourself.`],
      },
      {
        h: "Acceptable use",
        p: [
          `Use ${PRODUCT_NAME} to remember the people you work with: customers, leads, candidates, partners, investors. Do not use it to send spam, to harass anyone, or to break the law, privacy and anti-spam laws included.`,
          "Only add people you have a reason to be in touch with. Do not try to reach another workspace's data. We may stop an account that does.",
        ],
      },
      {
        h: "No warranty",
        p: [
          `${PRODUCT_NAME} uses AI models to read and link. A brief, or a link between two ids, can be wrong: you read it and you decide. The service is provided as is, without warranty, and we are not liable for what you send or decide based on it.`,
        ],
      },
      {
        h: "Changes and questions",
        p: [`We may update these terms; the date above says when. Questions: contact us through ${CONTACT_LABEL}.`],
      },
    ],
  },
};

// /channels: the one page for every channel (lib/channel-pages.ts holds each tool's part, and the page's words).
export const CHANNELS_PAGE: SitePage = {
  path: "/channels",
  title: `CRM integrations: anything with an MCP or a webhook`,
  description: CHANNELS_HUB.description,
  name: "Channels",
  published: "2026-12-07",
  updated: CHANNEL_PAGES.map((c) => c.updated).sort().at(-1) ?? "2026-12-07",
  card: { pill: "Channels", lines: ["Every channel,"], accent: "one memory.", alt: `${PRODUCT_NAME}: every channel, one memory for people.` },
  changeFrequency: "monthly",
  priority: 0.7,
};

// /compare: the one compare page (owner, 2026-12-08: one page, not one per CRM). It opens on the glance (lib/rivals.ts
// GLANCE), then a part for a classic CRM (these words) and one for each named CRM (lib/rivals.ts RIVALS), each under its
// own anchor. The pipeline row is the app's Pipeline tab (apps/app/src/app/pipeline); the file import is the app's
// Channels page (docs/channels/README.md "Files").
export const COMPARE_PAGE = {
  page: {
    path: "/compare",
    title: `${PRODUCT_NAME} vs ${RIVAL_TITLE}`,
    description: `How open-source ${PRODUCT_NAME} compares with ${RIVAL_LINE}, row by row: where each wins. Facts read on their own pages.`,
    name: `${PRODUCT_NAME} vs other CRMs`,
    published: "2026-12-07",
    updated: "2026-12-09",
    card: { pill: "Compare", lines: [`${PRODUCT_NAME} vs`], accent: "the other CRMs.", alt: `${PRODUCT_NAME} vs ${RIVAL_LIST} or a classic CRM.` },
    changeFrequency: "monthly",
    priority: 0.7,
  } satisfies SitePage,
  hub: {
    h1: `${PRODUCT_NAME} vs ${RIVAL_TITLE}: which one should your AI keep?`,
    accent: "your AI keep",
    answer: `${RIVAL_LIST}: each has its own app, and each now has an MCP server your AI can use. A classic CRM is a place your team opens and types into. ${PRODUCT_NAME} is a CRM built only for your AI: it fills itself from every channel into one row per person, and you ask instead of opening it. Pick one of them for reports, custom fields and sequences. Pick ${PRODUCT_NAME} when nobody on your team wants to type.`,
    tldr: [
      "The CRMs you open still win on forecasts, custom reports, custom fields and workflow rules.",
      `${PRODUCT_NAME} listens to mail, WhatsApp, LinkedIn, calls, bookings and any webhook, and keeps every email, number and profile of a person on one row.`,
      `Any of them can run beside it: import your people once, and ${PRODUCT_NAME} never writes to the CRM you keep.`,
    ],
    glanceTitle: `${PRODUCT_NAME} and ${RIVALS.length + 1} other CRMs, at a glance`,
  },
  words: {
    h1: `${PRODUCT_NAME} vs a traditional CRM: one your AI runs, or one you type into?`,
    answer: `A classic, traditional CRM is a place your team opens and types into, with pipelines, forecasts and reports. ${PRODUCT_NAME} is a CRM built for your AI: it fills itself from every channel, keeps each person as one, and you ask instead of clicking. Pick a classic CRM for reporting and process. Pick ${PRODUCT_NAME} when nobody on your team wants to type.`,
    tldr: [
      "A classic CRM still wins on forecasts, custom reports, custom fields and workflow rules.",
      `${PRODUCT_NAME} keeps one row per person with every id they use, so a second email or a phone number is not a second record.`,
      `Both can run side by side: import your people once, and ${PRODUCT_NAME} never writes to the CRM you keep.`,
    ],
    tableTitle: `How does ${PRODUCT_NAME} differ from a classic CRM?`,
    rows: [
      { what: "Who types the data in", supa: "Nobody. Anything with an MCP or a webhook feeds it: mail, chat, calls, bookings, forms, payments. Tell your assistant the rest and it remembers.", classic: "Your team, by hand, or through sync add-ons you set up for each channel." },
      { what: "Where you read it", supa: "In your AI assistant, by asking: \"Who is Maya Lindqvist?\" There is also a simple web app.", classic: "In its own app: lists, records and dashboards." },
      { what: "The same person on several channels", supa: "One row per person holds every id: emails, phone numbers, WhatsApp, LinkedIn. Fixed rules propose a link, an AI checks it, and it asks you when they disagree.", classic: "Mostly matched by email address. A person who writes from a phone number or a second address often becomes a second record you merge by hand." },
      { what: "Pipelines, forecast, reports", supa: "One simple pipeline view with fixed columns. No forecast, no custom reports, no dashboards.", classic: "This is where a classic CRM wins: custom stages, several pipelines, forecasts, dashboards and reports." },
      { what: "Custom fields and automation", supa: "No custom fields to design and no workflow builder. Your assistant does the reasoning.", classic: "Custom objects, fields, required steps, approval and workflow rules." },
      { what: "Licence", supa: `Open source under ${LICENSE}. The hosted app is free today, and you can run it yourself on one Postgres.`, classic: "Usually closed source, on a paid plan per user. A few are open source." },
      { what: "Setup", supa: "Paste one line in your assistant and sign in. Any tool plugs in with a webhook, from the Channels page. Reading Gmail and WhatsApp needs a helper on a Mac.", classic: "Sign up, then design fields and stages, import your contacts, connect each inbox and train the team." },
      { what: "Sending", supa: `Never sends. A message leaves only from your own accounts, after your yes.`, classic: "Often sends for you: sequences, bulk email, templates." },
      { what: "Who it is for", supa: "Anyone whose AI should know the people they deal with: founders, sales, support, recruiters, agencies, investors.", classic: "A sales team with a manager who needs a process, a forecast and reports." },
    ],
    pickClassic: {
      h: "Pick a classic CRM if…",
      items: [
        "A manager needs a forecast, a dashboard or a weekly report.",
        "You run several pipelines, or stages your team designed.",
        "You need custom fields, required steps or approval rules.",
        "You want the CRM itself to send sequences or bulk email.",
        "Your team does not use an AI assistant.",
        "You need years of deals, tasks and custom fields moved over as they are.",
      ],
    },
    pickSupa: {
      h: `Pick ${PRODUCT_NAME} if…`,
      items: [
        "Nobody on your team keeps a CRM up to date by hand.",
        "The same people reach you by mail, WhatsApp, LinkedIn and calls, and you want them as one person.",
        "You already ask Claude, ChatGPT or Cursor for everything else.",
        "You want to walk into any conversation knowing what was said, each quote traced to the message it comes from.",
        "You want open source you can host yourself, with your raw messages left on your own computer.",
        "You do not want a tool that sends in your name.",
      ],
    },
    both: {
      h: `Can I use ${PRODUCT_NAME} and a classic CRM together?`,
      p: [
        `Yes, side by side. Nothing stops you from keeping your classic CRM for the pipeline and the reports, and ${PRODUCT_NAME} for who is who and what was said.`,
        `They do not sync both ways, and ${PRODUCT_NAME} does not write to another CRM. You can import its people from an export file, and several CRMs can send their new contacts by webhook. If your assistant also has a connector to your classic CRM, it can read both in one chat.`,
      ],
    },
    faq: [
      { q: `Is ${PRODUCT_NAME} a full replacement for a classic CRM?`, a: `Not for every team. It replaces the part where people type contacts and notes. It does not replace forecasts, custom reports or workflow rules.` },
      { q: `Can I import my contacts from another CRM into ${PRODUCT_NAME}?`, a: `Yes, the people. The Channels page of the app takes a CSV, or the people export of the CRMs most teams leave. A row needs an email or a LinkedIn address. Deals and tasks are not imported.` },
      { q: `Does ${PRODUCT_NAME} have a pipeline?`, a: `Yes, a simple one: one view with fixed columns, from first contact to won or lost. You cannot design your own stages, and there is no forecast.` },
      { q: `Is ${PRODUCT_NAME} really free and open source?`, a: `Yes. The code is open source under ${LICENSE}. The hosted app costs nothing today, and self-hosting stays free.` },
    ],
  },
} as const;

/** Every indexed page, in the sitemap's order. A channel is a part of /channels, never a page of its own. */
export const CASE_PAGE: SitePage = {
  path: "/case",
  title: "Who killed the deal? A mystery you solve by asking your AI",
  description: "A company’s biggest deal died on a Friday. Eight people are in its CRM, and one of them killed it. Question it through your own AI, then accuse. No account.",
  name: "The Norrgate case",
  published: "2026-12-23",
  updated: "2026-12-23",
  card: { pill: "A mystery · 10 minutes", lines: ["Who killed", "the deal?"], accent: "Ask your AI.", alt: "Who killed the deal? A mystery you solve by asking your AI." },
  changeFrequency: "monthly",
  priority: 0.8,
};

export const PAGES: readonly SitePage[] = [HOME, CASE_PAGE, DOCS_PAGE, CHANNELS_PAGE, COMPARE_PAGE.page, ...GUIDES.map(guideSitePage), UNANSWERED_PAGE, FR_HOME, guideSitePage(FR_GUIDE), PRIVACY_PAGE.page, TERMS_PAGE.page];

/** A page's metadata: its own title, description, canonical, and share card fields (the image is the segment's opengraph-image.tsx). */
export function pageMetadata(p: SitePage): Metadata {
  // English is the default version of a page that stands in both.
  const en = p.lang ? p.twin! : p.path;
  const fr = p.lang ? p.path : p.twin;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: p.path, languages: { en, ...(fr ? { fr } : {}), "x-default": en } },
    openGraph: { type: "website", siteName: PRODUCT_NAME, locale: p.lang ? "fr_FR" : "en_US", url: p.path, title: p.title, description: p.description },
    twitter: { card: "summary_large_image", title: p.title, description: p.description },
  };
}

export const pageUrl = (p: SitePage) => (p.path === "/" ? SITE_URL : `${SITE_URL}${p.path}`);
/** The page's share image (its segment's opengraph-image.tsx): for the structured data and the sitemap. */
export const shareImageUrl = (p: SitePage) => (p.image ? `${SITE_URL}${p.image}` : `${pageUrl(p)}/opengraph-image`);
