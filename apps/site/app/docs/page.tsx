import type { Metadata } from "next";
import { FR_GUIDE } from "@/lib/fr";
import { GUIDES } from "@/lib/guides";
import { PlansNote } from "@/components/pages/plans-note";
import { Tile } from "@/components/brand/ring";
import { SetupPanel } from "@/components/home/setup";
import { SeoPage } from "@/components/landing/seo-page";
import { Container } from "@/components/primitives/layout";
import { CodeBlock } from "@/components/pages/code-block";
import { DocsToc } from "@/components/pages/docs-toc";
import { SignInVideo } from "@/components/pages/sign-in-video";
import { ASSISTANTS, SELF_HOST, SELF_HOST_MCP, SETUP_LINE } from "@/lib/install";
import { BEREACH_PAIRING, channelPage, channelPath, updatedLine } from "@/lib/channel-pages";
import { CHANNELS_PAGE, COMPARE_PAGE, DOCS_PAGE, pageMetadata } from "@/lib/pages";
import { CONTACT, CONTACT_LABEL, ISSUES_URL, LICENSE, LISTINGS, MCP_URL, REPO_PUBLIC, REPO_URL } from "@/lib/site";

// THE DOCS, short until the repo opens (then its README is the full guide): what supacrm is in two sentences, the setup
// line, then the MCP added by hand in each assistant (the same lines as the setup window's, lib/install.ts), how to tell
// it is connected, what to ask, the channels, then self-host, and the questions people have while setting up. Laid out
// as a guide: its nav on the left (the sections, each assistant by its mark), the page's contents on the right, marked
// as it scrolls (components/pages/docs-toc.tsx), every line to paste in a block with its Copy.
export const metadata: Metadata = pageMetadata(DOCS_PAGE);

const P = "pg-body";
const A = "pg-a";
const SECTIONS = [
  { id: "paste", label: "Paste one line" },
  { id: "by-hand", label: "Add the MCP by hand" },
  { id: "already-set-up", label: "Already set up?" },
  { id: "ask", label: "Ask it" },
  { id: "fill", label: "Let it fill itself" },
  { id: "self-host", label: "Run it yourself" },
  { id: "guides", label: "Guides" },
] as const;
const FILLS = ["gmail", "whatsapp", "linkedin", "bereach", "cal-com", "stripe-checkout", "calls", "webhook"].flatMap((s) => channelPage(s) ?? []);

const NAMES = ASSISTANTS.map((a) => a.name);
const H1 = "Add supacrm to Claude, ChatGPT, Cursor or any MCP client";
const ANSWER = `Give your assistant a memory for people. supacrm is a free, open-source CRM built for AI assistants: paste one line in a chat, and Claude, ChatGPT or Cursor knows everyone you deal with. Or add the MCP server by hand with the address below. There is no key to paste: you sign in with Google or an email link.`;
const TLDR = [
  `One line pasted in a chat, and your AI remembers everyone. ${NAMES.slice(0, -1).join(", ")} and ${NAMES.at(-1)} each have their exact line below.`,
  `The MCP server is ${MCP_URL}, over Streamable HTTP. Every assistant signs in with OAuth, and any other MCP client takes the same address.`,
  `The code is open source under ${LICENSE}, and self-hosting on Node and one Postgres is free.`,
] as const;
const STEPS = [
  { name: "Paste one line in your assistant", text: `Paste "${SETUP_LINE}" in a new chat. Your assistant reads the guide and adds supacrm, or tells you the two clicks only you can make.` },
  { name: "Sign in", text: "A sign-in page opens the first time. Continue with Google, or get a link by email. Reading that email on another device? Type its six digits on the sign-in page. The first sign-in creates your workspace." },
  { name: "Ask it", text: "Ask it anything about anyone: who they are, what they said, what you promised. Or tell it what just happened, and it remembers." },
] as const;
const FAQ = [
  { q: "What is the address of the supacrm MCP server?", a: `${MCP_URL}. It is a remote MCP server over Streamable HTTP, with an OAuth sign-in.` },
  { q: "Do I need an API key to connect supacrm?", a: "No. Every assistant signs in with OAuth: a page opens in your browser and you continue with Google, or get a link by email. A key is only used when you run supacrm on your own machine." },
  { q: "Which assistants can add supacrm?", a: `${NAMES.slice(0, -1).join(", ")} and ${NAMES.at(-1)} each have their exact line on this page. Any other client that takes a remote MCP server works with the same address.` },
  { q: "How do I know supacrm is connected?", a: "Ask your assistant who someone is. When supacrm is connected, its tool list holds one tool whose name ends in _ask and one ending in _log, and the answer comes from your workspace." },
  { q: "Can I self-host supacrm?", a: `Yes. The code is open source under ${LICENSE} and runs on Node and one Postgres. Self-hosting is free.` },
] as const;

export default function Docs() {
  return (
    <SeoPage
      page={DOCS_PAGE}
      article
      howTo={{ name: "How to add supacrm to an AI assistant", steps: STEPS }}
      setup={false}
      h1={H1}
      accent="any MCP client"
      pill={{ b: "Docs", span: "Setup in one line" }}
      updated={updatedLine(DOCS_PAGE.updated)}
      tldr={TLDR}
      answer={ANSWER}
      after={
        <ul className="docs-marks" aria-label="Jump to your assistant">
          {ASSISTANTS.map((a) => (
            <li key={a.id}>
              <a href={`#${a.id}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a brand mark */}
                <img src={a.logo} alt="" width={36} height={36} decoding="async" />
                {a.name}
              </a>
            </li>
          ))}
        </ul>
      }
      faq={FAQ}
      faqAside={<>Stuck on something else? Write to <a href={CONTACT} className={A}>{CONTACT_LABEL}</a>.</>}
    >
      <Container>
        <div className="docs">
          <div className="docs-side">
            <nav aria-label="Docs">
              <div className="docs-group">
                <p>Get started</p>
                <ul>
                  {SECTIONS.map((s) => <li key={s.id}><a href={`#${s.id}`} className="docs-link">{s.label}</a></li>)}
                </ul>
              </div>
              <div className="docs-group">
                <p>Assistants</p>
                <ul>
                  {ASSISTANTS.map((a) => (
                    <li key={a.id}>
                      <a href={`#${a.id}`} className="docs-link">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a brand mark */}
                        <img src={a.logo} alt="" width={18} height={18} decoding="async" />
                        {a.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="docs-group">
                <p>More</p>
                <ul>
                  <li><a href={CHANNELS_PAGE.path} className="docs-link">Every channel</a></li>
                  <li><a href={COMPARE_PAGE.page.path} className="docs-link">supacrm vs a traditional CRM</a></li>
                  {REPO_PUBLIC ? <li><a href={REPO_URL} className="docs-link">The README</a></li> : null}
                </ul>
              </div>
            </nav>
          </div>

          <div className="docs-main">
            <nav className="docs-mobile-nav" aria-label="On this page">
              {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}
            </nav>

            <section id="paste">
              <h2 className="headline"><small>Step 1</small>Paste one line in your assistant</h2>
              <p className={P}>Paste this in a new chat. Your assistant reads the guide and adds supacrm, or tells you the two clicks only you can make.</p>
              <div className="mt-6"><SetupPanel /></div>
              <p className={P}>The first sign-in, in forty seconds, without sound: our own screens, then what the two tools answer.</p>
              <SignInVideo />
            </section>

            <section id="by-hand">
              <h2 className="headline"><small>Or</small>Add the MCP server by hand</h2>
              <p className={P}>supacrm is a remote MCP server at this address. Your assistant opens a sign-in page the first time: continue with Google, or get a link by email. The first sign-in creates your workspace. Claude and ChatGPT phone apps: add it once on a computer, and it works on your phone too.</p>
              <CodeBlock code={MCP_URL} label="The MCP server's address" />
              <p className={P}>The same server is listed in {LISTINGS.map((l, i) => <span key={l.url}>{i === 0 ? "" : i === LISTINGS.length - 1 ? " and " : ", "}<a href={l.url} className={A}>{l.name}</a></span>)}.</p>
              <ul className="docs-ai">
                {ASSISTANTS.map((a) => (
                  <li key={a.id} id={a.id}>
                    <h3>
                      {/* eslint-disable-next-line @next/next/no-img-element -- a brand mark */}
                      <img src={a.logo} alt="" width={32} height={32} decoding="async" />
                      {a.name}
                    </h3>
                    <CodeBlock code={a.line} label={`${a.name}: the line to copy`} />
                    <p>{a.steps}</p>
                    {a.note ? <PlansNote /> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section id="already-set-up">
              <h2 className="headline">Already set up?</h2>
              <p className="docs-callout">If your assistant lists a supacrm tool whose name ends in _ask and one ending in _log, it is connected: skip the setup and ask. An assistant reading this page does the same: check the tool list first, and only set up when the tools are missing.</p>
            </section>

            <section id="ask">
              <h2 className="headline"><small>Step 2</small>Ask it</h2>
              <p className={P}>Anything about anyone: &quot;Brief me on Maya before my 3pm&quot;, &quot;What did we promise Norte Labs?&quot;, &quot;When did Tomás last write, and on which channel?&quot;. Or tell it what just happened: &quot;Remember that Inès prefers WhatsApp&quot;.</p>
            </section>

            <section id="fill">
              <h2 className="headline"><small>Step 3</small>Let it fill itself</h2>
              <p className={P}>Anything with an MCP or a webhook plugs in: mail, chat, calls, bookings, forms, payments, support. Each event lands on the person it&apos;s about, with one guide per tool on <a href={CHANNELS_PAGE.path} className={A}>the channels page</a>. Gmail and WhatsApp are read where they live, by a helper on your own Mac that comes with the repo: the CRM gets who, when, which channel and the first words. Never the whole text.</p>
              <ul className="pg-kind-tools mt-6">
                {FILLS.map((c) => (
                  <li key={c.slug}>
                    <a href={channelPath(c.slug)} className="pg-chip"><Tile id={c.channel} size={32} />{c.name}</a>
                  </li>
                ))}
              </ul>
              <p className="docs-callout"><b>{BEREACH_PAIRING}</b> Both are MCP servers: add the two to the same assistant, and the LinkedIn invitations and replies sent with BeReach land on the person here. <a href={channelPath("bereach")} className={A}>Connect BeReach</a>.</p>
            </section>

            <section id="self-host">
              <h2 className="headline">Run it yourself</h2>
              <p className={P}>You need Node 24, pnpm 10 and Docker (or a Postgres 15 or newer of your own). These lines make a workspace of 37 sample people:</p>
              <CodeBlock code={SELF_HOST} label="In a terminal" />
              <p className={P}>The last but one line prints your key. Open localhost:3405/login and type it to see everyone. Then add {SELF_HOST_MCP} to your assistant: the page it opens takes the same key.</p>
              <p className={P}>
                {REPO_PUBLIC ? <>Every step is in the <a href={REPO_URL} className={A}>README</a>.</> : "The repo opens soon; its README holds every step."} Stuck? {REPO_PUBLIC ? <>Open an <a href={ISSUES_URL} className={A}>issue</a>, or contact us through </> : "Contact us through "}<a href={CONTACT} className={A}>{CONTACT_LABEL}</a>. Not sure it fits your team? See <a href={COMPARE_PAGE.page.path} className={A}>how supacrm compares with other CRMs</a>.
              </p>
            </section>

            <section id="guides">
              <h2 className="headline">Guides</h2>
              <ul className="pg-more">
                {GUIDES.map((g) => <li key={g.path}><a href={g.path} className={A}>{g.name}</a></li>)}
                <li><a href={FR_GUIDE.path} hrefLang="fr" lang="fr" className={A}>{FR_GUIDE.name}</a></li>
              </ul>
            </section>
          </div>

          <div className="docs-toc">
            <DocsToc items={SECTIONS} />
          </div>
        </div>
      </Container>
    </SeoPage>
  );
}
