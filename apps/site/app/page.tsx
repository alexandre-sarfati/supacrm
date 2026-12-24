import type { Metadata } from "next";
import { Container } from "@/components/primitives/layout";
import { BAR_LINK, GitHubMark, SiteBar } from "@/components/landing/site-bar";
import { PLACES, SiteFooter } from "@/components/landing/site-footer";
import { StructuredData } from "@/components/landing/structured-data";
import { Mark } from "@/components/landing/wordmark";
import { SetupPanel } from "@/components/home/setup";
import { Story } from "@/components/home/story";
import { Ask, type AskItem } from "@/components/home/ask";
import { CalFrame } from "@/components/home/cal";
import { Book, ByHand, ByItself, Cast, Halo, StoryPicture } from "@/components/home/pictures";
import { Board } from "@/components/home/board";
import { LogoWall } from "@/components/home/logo-wall";
import { Ringed, markOf } from "@/components/brand/ring";
import { CAST, ringOf } from "@/lib/channel-cast";
import { GUIDED_WORDS, IMPORT_WORDS } from "@/lib/channel-wall";
import { CHANNELS_PAGE, COMPARE_PAGE, HOME, pageMetadata } from "@/lib/pages";
import { FOUNDER, FOUNDER_URL, LICENSE, REPO_PUBLIC, REPO_URL } from "@/lib/site";

// THE HOME. supacrm is the CRM built around people, that fills itself: every conversation lands on the right person,
// and the reader's own AI assistant reads it. ONE VISUAL IDEA, THE RING (components/brand): a person is a portrait, the
// channels they are reached on are the ring they wear. Every section draws it. ONE ACTION: give the setup line to your
// assistant (components/home/setup.tsx), in the hero and at the end; the founder's calendar is the second way, last.
// What the product does for the reader, in the reader's words. Every person drawn is invented (lib/people.ts); the
// footer says so once.
export const metadata: Metadata = pageMetadata(HOME);

// A home section's height: one idea each, with room around it.
const BAND = "band-y";

const HERO = {
  pill: ["Free · open source · self-host", "Built for AI assistants"],
  code: "Self-host it on one Postgres.",
  // What a careful reader asks first: can it write to my contacts? Said beside the licence, before any scroll.
  safe: "It never sends a message.",
  title: "The CRM that fills itself.",
  accent: "Just ask your AI.",
  sub: "A CRM built for your AI, not for you to fill. Connect your email, DMs, calls, invoices and tickets: each event lands on the person it is about, and your assistant can tell you who they are.",
  short: "A CRM built for your AI. The channels you connect feed it.",
} as const;

// THE OWNER'S FAVOURITE LINE, right under the hero, as large as the page sets anything: what supacrm is, in one line.
const MEMORY = {
  title: "Give your assistant",
  accent: "a memory for people.",
  line: "Who they are, what they said, what you promised. Every chat starts knowing.",
  notes: [
    { who: "maya", name: "Maya", note: "Reorders every six weeks" },
    { who: "jon", name: "Jon", note: "Async only. Never call him." },
    { who: "tomas", name: "Tomás", note: "Wants the data room by Monday" },
    { who: "lena", name: "Lena", note: "Renews in March if SSO ships" },
  ],
} as const;

const STORY = {
  title: "Three apps saw a stranger.",
  accent: "supacrm saw Maya.",
  line: "She DMed on Instagram, ordered on Shopify, paid on Stripe. Every trace lands on her, and only her.",
  steps: [
    { title: "A DM comes in.", line: "From a handle, a number, an address. Any channel at all." },
    { title: "It finds its person.", line: "That handle is already on Maya's page: the DM joins her orders and her emails. If it is new, it waits for your yes." },
    { title: "Your AI already knows.", line: "Ask anything, any time. Every answer shows where it came from." },
  ],
} as const;

const from = (id: string) => ({ id, label: markOf(id).name, color: markOf(id).color });
const ASK = {
  title: "You don't open a CRM.",
  accent: "You ask.",
  line: "It lives inside every AI you use. Ask in plain words. The answer comes from what people really said.",
  try: "Pick a question, or type your own.",
  placeholder: "Ask about Maya, Tomás or Jon",
  items: [
    {
      q: "Brief me on Maya before my 3pm",
      keys: ["maya", "brief", "3pm"],
      lines: [
        { text: "Maya Lindqvist runs Harbor Studio, a ceramics shop." },
        { text: "She DMed you this morning at 9:12: “Can you do 40 more mugs by March?”", from: from("instagram") },
        { text: "Nobody answered her yet." },
        { text: "Invoice #204 is paid, since yesterday.", from: from("stripe") },
        { text: "She reorders every six weeks. Last time, 40 mugs.", from: from("shopify") },
      ],
    },
    {
      q: "Who is @harbor.studio?",
      keys: ["harbor", "@", "who is"],
      lines: [
        { text: "That is Maya Lindqvist.", from: from("instagram") },
        { text: "She is also maya@harbor.studio.", from: from("gmail") },
        { text: "And customer #1182.", from: from("shopify") },
        { text: "One person, three ids, one history." },
      ],
    },
    {
      q: "What did Tomás say last?",
      keys: ["tom"],
      lines: [
        { text: "Tomás Rivera is a partner at Norte Ventures." },
        { text: "Last night at 11: “Send the data room and I bring it to Monday's partner meeting.”", from: from("telegram") },
        { text: "He opened the data room twice since.", from: from("notion") },
        { text: "He booked Friday, 10am.", from: from("calcom") },
      ],
    },
    {
      q: "Note that Jon never takes calls",
      keys: ["jon", "note"],
      lines: [
        { text: "Done. The note is on Jon Baptiste, CTO at Fieldnote." },
        { text: "Anyone on your team who asks about him will see it: Discord or a Loom, never a call." },
      ],
    },
  ] satisfies AskItem[],
  fallback: {
    q: "",
    keys: [],
    lines: [
      { text: "Here I only know Maya, Tomás and Jon. Pick one of the questions above." },
      { text: "In your own workspace, the answer comes from your real conversations." },
    ],
  } satisfies AskItem,
} as const;

const BOOK = {
  title: "Your whole network.",
  accent: "Filled while you talk.",
  line: "Customers, users, candidates, investors. It is filled from the channels you connect.",
} as const;

// THE PIPELINE: the app's board. A stage is a fact the app reads from what came in (packages/rules/src/board.ts),
// never set by hand, so the claim is the picture: a reply, a booking or a payment moves the person.
const PIPE = {
  title: "Your pipeline moves itself.",
  accent: "Nobody drags a thing.",
  line: "They reply, they book, they pay: they move. Every stage is a fact, never a guess.",
} as const;

const PLUG = {
  title: "The tools you talk through.",
  accent: "One person.",
  line: "Anything with an MCP or a webhook plugs in. Every email, message, call, form and payment lands on the person it's about.",
  more: "+ anything with an MCP or a webhook",
  file: `Leaving ${IMPORT_WORDS}? Bring everyone over in one file, or any CSV.`,
} as const;

const VS = {
  title: "Stop typing into your CRM.",
  line: "A classic CRM waits for you to fill it. This one fills itself while you talk.",
  old: { name: "A classic CRM", items: ["You type every contact.", "It's stale by Friday."] },
  new: { name: "supacrm", items: ["Your conversations fill it.", "Each line has its date and source."] },
  more: "Read the full comparison",
} as const;

const FAQ = {
  title: "Questions",
  items: [
    { q: "What is supacrm?", a: "supacrm is a CRM built for AI assistants: free, open source, and filled from the channels you connect. It keeps one page per person you talk to, with every email address, number and profile they use, and your AI assistant reads it and writes to it through MCP." },
    { q: "How do I start?", a: "Copy the line at the top of this page and paste it in your assistant. It adds supacrm and opens the sign-in. Sign in with Google or an email link, and your workspace is ready." },
    { q: "Is it really free?", a: "Yes, for you and your whole team: invite teammates and everyone shares one memory of the people you all talk to. The hosted app is free, and self-hosting always will be." },
    { q: "Is it open source?", a: `Yes, under ${LICENSE}. Run it yourself on one Postgres: the docs show how.` },
    { q: "Which channels does it take?", a: `Anything with an MCP or a webhook: mail, chat, LinkedIn, calls, calendars, forms, payments, support. ${GUIDED_WORDS} have step-by-step guides, and your assistant maps any other tool for you. Coming from ${IMPORT_WORDS}? Import your people from its export or any CSV.` },
    { q: "Does it have a pipeline?", a: "Yes. The app shows everyone you are in conversation with on a board, by stage: new, contacted, in conversation, meeting, proposal, won. A stage follows what happened: a reply, a booking, a payment. Nobody sets it by hand." },
    { q: "Which assistants work with it?", a: "Claude, ChatGPT, Claude Code, Codex, Cursor, VS Code, Windsurf, or any assistant that takes a remote MCP server." },
    { q: "How does it know who is who?", a: "It matches on exact things: an email address, a phone number, a profile link. Never on a name alone. When it is not sure, it asks you instead of guessing." },
    { q: "Does it send messages for me?", a: "No. supacrm remembers; it does not write to anyone. A message goes out only from your own accounts, after your yes." },
    { q: "Where does my data live?", a: "Your full messages stay where they are. supacrm keeps who, when, on which channel, and the first words of a message. It lives in the cloud's Postgres, or in your own if you self-host." },
    { q: "What doesn't it do yet?", a: "The helper that reads your Gmail and WhatsApp runs on a Mac today. A webhook only adds to a person supacrm already knows: someone new waits for your yes." },
  ],
} as const;

const CLOSE = {
  title: "Paste one line.",
  accent: "Ask about anyone.",
  line: "Your AI stops meeting strangers.",
  call: { title: `Or see it live with ${FOUNDER}`, line: "He built supacrm. Bring the messiest stack you have." },
} as const;

function Hero() {
  return (
    <section data-section="hero" className="hero relative overflow-hidden">
      <Container className="hero-grid">
        <div className="hero-copy">
          <p className="pill hero-pill mb-6 md:mb-8">
            <b>{HERO.pill[0]}</b>
            <span className="max-sm:hidden">{HERO.pill[1]}</span>
          </p>
          <h1 className="headline hero-title t-h1 m-0">
            {HERO.title} <em className="block">{HERO.accent}</em>
          </h1>
          <p className="hero-sub m-0 mt-5 max-w-[34rem] t-lead text-ink-2 md:mt-7">
            <span className="max-[759px]:hidden">{HERO.sub}</span>
            <span className="min-[760px]:hidden">{HERO.short}</span>
          </p>
          <div id="install" className="hero-line mt-8 w-full max-w-[640px] md:mt-10">
            <SetupPanel />
            {REPO_PUBLIC ? (
              <p className="hero-code m-0 mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 t-small text-ink-2 max-[759px]:justify-center">
                <span>Open source, {LICENSE}. {HERO.code} {HERO.safe}</span>
                <a href={REPO_URL} className="inline-flex min-h-11 items-center gap-2 font-medium text-ink underline decoration-line underline-offset-4">
                  <GitHubMark size={16} /> Star it on GitHub
                </a>
              </p>
            ) : null}
          </div>
        </div>
        <Halo />
      </Container>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <SiteBar fr={HOME.twin}>
        <nav aria-label="On this page" className="hidden items-center gap-1 min-[1100px]:flex">
          {PLACES.map(([href, text]) => (
            <a key={href} href={href} className={BAR_LINK}>{text}</a>
          ))}
        </nav>
      </SiteBar>
      <main id="main">
        <StructuredData faq={FAQ.items} />
        <Hero />

        <section id="memory" aria-labelledby="memory-title" className="dark memory slab">
          <Container className="memory-grid">
            <h2 id="memory-title" className="headline m-0 t-mega">
              {MEMORY.title} <em className="block">{MEMORY.accent}</em>
            </h2>
            <p className="m-0 mt-6 max-w-[34rem] t-lead text-action-content/75 md:mt-8">{MEMORY.line}</p>
            <ul className="memory-notes">
              {MEMORY.notes.map((n) => (
                <li key={n.who}>
                  <Ringed who={n.who} size={52} channels={ringOf(CAST[n.who])} />
                  <span>
                    <b>{n.name}</b>
                    {n.note}
                  </span>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        <section id="story" data-section="how" className={BAND}>
          <Container>
            <div className="max-w-[44rem]">
              <h2 className="headline hero-title m-0 t-h2x">
                {STORY.title} <em>{STORY.accent}</em>
              </h2>
              <p className="m-0 mt-4 max-w-[34rem] t-lead text-ink-2">{STORY.line}</p>
            </div>
            <div className="mt-8 md:mt-4">
              <Story steps={STORY.steps}>
                <StoryPicture />
              </Story>
            </div>
          </Container>
        </section>

        <section id="book" data-section="feature" className={BAND}>
          <Container>
            <div className="mx-auto grid max-w-[900px] items-center gap-10 md:gap-14 xl:max-w-none xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-16">
              <div className="text-center xl:order-2 xl:text-left">
                <h2 className="headline hero-title m-0 t-h2x">
                  {BOOK.title} <em className="block">{BOOK.accent}</em>
                </h2>
                <p className="mx-auto m-0 mt-5 max-w-[34rem] t-lead text-ink-2 xl:mx-0">{BOOK.line}</p>
              </div>
              <Book />
            </div>
          </Container>
        </section>

        <section id="pipeline" data-section="feature" className={BAND}>
          <Container>
            <div className="mx-auto max-w-[56rem] text-center">
              <h2 className="headline hero-title m-0 t-h2x">
                {PIPE.title} <em className="block">{PIPE.accent}</em>
              </h2>
              <p className="mx-auto m-0 mt-5 max-w-[32rem] text-balance t-lead text-ink-2">{PIPE.line}</p>
            </div>
            <div className="mx-auto mt-8 max-w-[1280px] md:mt-10">
              <Board />
            </div>
          </Container>
        </section>

        <section id="ask" data-section="feature" className="dark slab band-y2 bg-action text-action-content">
          <Container>
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
              <div>
                <h2 className="headline m-0 t-h2x">
                  {ASK.title} <em className="block">{ASK.accent}</em>
                </h2>
                <p className="m-0 mt-4 max-w-[30rem] t-lead text-action-content/75">{ASK.line}</p>
                <Cast who={["maya", "tomas", "jon"]} />
                <p className="m-0 mt-3 t-small text-action-content/60">{ASK.try}</p>
              </div>
              <Ask items={ASK.items} fallback={ASK.fallback} placeholder={ASK.placeholder} />
            </div>
          </Container>
        </section>

        <section id="channels" data-section="feature" className="band-wash slab overflow-hidden band-y2">
          <Container>
            <div className="mx-auto max-w-[52rem] text-center">
              <h2 className="headline hero-title m-0 t-h2x">
                {PLUG.title} <em className="block">{PLUG.accent}</em>
              </h2>
              <p className="mx-auto m-0 mt-5 max-w-[38rem] text-balance t-lead text-ink-2">{PLUG.line}</p>
            </div>
          </Container>
          <LogoWall me={<Ringed who={CAST.jon.who} size={132} channels={ringOf(CAST.jon)} />} />
          <Container>
            <p className="wall-more m-0 text-center">
              <a href={CHANNELS_PAGE.path} className="link">{PLUG.more}</a>
            </p>
            <p className="m-0 mt-3 text-center t-body text-ink-2">{PLUG.file}</p>
          </Container>
        </section>

        <section id="compare" data-section="feature" className={BAND}>
          <Container>
            <h2 className="headline m-0 text-center t-h2x">{VS.title}</h2>
            <p className="mx-auto mb-0 mt-4 max-w-[44rem] text-center text-balance t-lead text-ink-2">{VS.line}</p>
            <div className="vs mx-auto mt-10 max-w-[1000px]">
              <div className="vs-old">
                <h3>{VS.old.name}</h3>
                <ByHand />
                <ul>{VS.old.items.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
              <div className="vs-new">
                <h3><Mark size={24} />{VS.new.name}</h3>
                <ByItself />
                <ul>{VS.new.items.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            </div>
            <p className="m-0 mt-8 text-center t-body">
              <a href={COMPARE_PAGE.page.path} className="link font-medium">{VS.more}</a>
            </p>
          </Container>
        </section>

        <section id="faq" data-section="faq" className={BAND}>
          <Container>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
              <div className="lg:sticky lg:top-[calc(var(--bar-h)+32px)] lg:self-start">
                <h2 className="headline m-0 t-h2x">{FAQ.title}</h2>
                <p className="m-0 mt-4 t-body text-ink-2">
                  Something else? <a href="#call" className="link font-medium">Talk to {FOUNDER}</a>, who built it.
                </p>
              </div>
              <div className="border-b border-line">
                {FAQ.items.map((f) => (
                  <details key={f.q} className="faq group border-t border-line">
                    <summary className="flex min-h-14 list-none items-center justify-between gap-6 py-3 t-lead font-semibold text-ink [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <span aria-hidden className="faq-plus headline t-title text-ink-3">+</span>
                    </summary>
                    <p className="m-0 max-w-[40rem] pb-5 t-body text-ink-2 md:t-lead">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </Container>
        </section>

        <section id="add" data-section="close" className="band-wash slab band-y2">
          <Container>
            <div className="mx-auto flex max-w-[1100px] flex-col items-center text-center">
              <Ringed who={CAST.tomas.who} size={88} channels={ringOf(CAST.tomas)} />
              <h2 className="headline hero-title m-0 mt-6 t-mega">
                {CLOSE.title} <em className="block">{CLOSE.accent}</em>
              </h2>
              <p className="m-0 mt-6 t-lead text-ink-2">{CLOSE.line}</p>
              <div className="mt-8 w-full max-w-[720px]">
                <SetupPanel />
              </div>
            </div>
          </Container>
        </section>

        {/* THE FOUNDER'S CALENDAR, last, inline at every width (components/home/cal.tsx): loaded only when it comes
            near the screen; until then, and without script, its box holds a link to the booking page. */}
        <section id="call" data-section="close" className="band-y2">
          <Container className="flex flex-col items-center">
            <div className="founder">
              {/* eslint-disable-next-line @next/next/no-img-element -- a 56px portrait, lazy, sized */}
              <img src="/brand/founder.jpg" alt={FOUNDER} width={56} height={56} loading="lazy" decoding="async" />
              <div>
                <h2 className="m-0 t-lead font-semibold text-ink">{CLOSE.call.title}</h2>
                <p className="m-0 t-body text-ink-2">
                  {CLOSE.call.line} <a href={FOUNDER_URL} className="link">About him</a>
                </p>
              </div>
            </div>
            <div className="mt-8 flex w-full justify-center">
              <CalFrame />
            </div>
          </Container>
        </section>
      </main>

      <SiteFooter home />
    </>
  );
}
