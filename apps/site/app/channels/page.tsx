import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Ringed, Tile } from "@/components/brand/ring";
import { LogoWall } from "@/components/home/logo-wall";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { SeoPage } from "@/components/landing/seo-page";
import { InstallButton } from "@/components/landing/site-bar";
import { Container } from "@/components/primitives/layout";
import { Head } from "@/components/pages/parts";
import { CHANNELS_HUB, CHANNEL_PAGES, GUIDE_PAGES, HOW_WORDS, IMPORT_PAGE, READY_PAGES, STACK, STACK_VIA, channelPage, channelPath, updatedLine, type ChannelPage } from "@/lib/channel-pages";
import { CAST, ringOf } from "@/lib/channel-cast";
import { LOGOS } from "@/lib/channel-wall";
import { CHANNELS_PAGE, COMPARE_PAGE, DOCS_PAGE, channelSitePage, pageMetadata } from "@/lib/pages";

// THE CHANNELS HUB: the promise, the wall of every tool drifting towards one person, the whole stack by kind (a tool
// with a guide is its mark in colour and links it; any other names how it plugs in), a tile for each guide
// (lib/channel-pages.ts), what to do for the rest, and the close.
export const metadata: Metadata = pageMetadata(CHANNELS_PAGE);

// the short word on a chip, the full one in its title
const VIA_SHORT = { webhook: "webhook", mcp: "MCP" } as const;
const MARK = Object.fromEntries(LOGOS.filter((l) => !l.word).map((l) => [l.name, l]));

function Cards({ pages }: { pages: readonly ChannelPage[] }) {
  return (
    <ul className="pg-grid" data-cols="3">
      {pages.map((c) => (
        <li key={c.slug}>
          <a href={channelPath(c.slug)} className="pg-card h-full p-6">
            <span className="flex items-center gap-4">
              <Tile id={c.channel} size={52} />
              <span className="grid">
                <b className="t-lead font-semibold">{c.name}</b>
                <span className="font-mono t-small text-ink-3">{HOW_WORDS[c.how]}</span>
              </span>
            </span>
            <span className="pg-body">{c.description}</span>
            <span className="pg-card-go">Read the guide →</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Channels() {
  const guides = [...GUIDE_PAGES.filter((c) => c.slug !== "webhook"), ...READY_PAGES];
  return (
    <SeoPage
      page={CHANNELS_PAGE}
      h1={CHANNELS_HUB.h1}
      accent="One memory for people."
      pill={{ b: `${CHANNEL_PAGES.length} guides`, span: "Any webhook, any MCP" }}
      updated={updatedLine(CHANNELS_PAGE.updated)}
      tldr={CHANNELS_HUB.tldr}
      answer={CHANNELS_HUB.answer}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href="#guides" className="pg-a">Find your tool</a>
        </div>
      }
      collection={CHANNEL_PAGES.map(channelSitePage)}
      close={{ who: CAST.aiko.who, channels: ringOf(CAST.aiko) }}
    >
      <section id="wall" className="band-y2 pg-wash overflow-hidden" aria-label="Every tool">
        <Container>
          <Head center title="Everything you sell with" accent="lands on one person." line="Every tool your team writes, calls, books and bills in. Pick one to read its guide." />
        </Container>
        <div className="mt-10 md:mt-14">
          <LogoWall me={<Ringed who={CAST.ines.who} size={132} channels={ringOf(CAST.ines)} />} />
        </div>
      </section>

      <section id="stack" className="band-y">
        <Container>
          <Head title={CHANNELS_HUB.stackTitle} accent="Yes, all of it." line={CHANNELS_HUB.stackText} />
          <ul className="pg-grid" data-cols="4">
            {STACK.map((g, gi) => (
              <ScrollReveal key={g.group} as="li" delay={gi * 40} className="pg-card pg-kind p-6">
                <h3>{g.group}</h3>
                <ul className="pg-kind-tools">
                  {g.tools.map((t, i) => {
                    const page = t.slug ? channelPage(t.slug) : undefined;
                    const logo = MARK[t.name];
                    return (
                      <li key={t.name} data-arrive="" style={{ "--arrive": i } as CSSProperties}>
                        {page ? (
                          <a href={channelPath(page.slug)} className="pg-chip">
                            <Tile id={page.channel} size={32} />
                            {t.name}
                          </a>
                        ) : (
                          <span className="pg-chip" data-plain={logo ? undefined : ""} title={`${t.name}, ${STACK_VIA[t.via ?? "webhook"]}`}>
                            {logo ? (
                              <span className="tile" style={{ "--s": "32px", color: logo.c } as CSSProperties}>
                                <svg viewBox="0 0 24 24" aria-hidden="true"><use href={`/logos.svg#${logo.id}`} /></svg>
                              </span>
                            ) : null}
                            {t.name} <small>{VIA_SHORT[t.via ?? "webhook"]}</small>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </ScrollReveal>
            ))}
          </ul>
        </Container>
      </section>

      <section id="guides" className="band-y2 pg-wash">
        <Container>
          <Head title={CHANNELS_HUB.gridTitle} accent="step by step." line={`${guides.length} tools with a guide of their own: what lands, the exact steps, what to ask after.`} />
          <Cards pages={guides} />
        </Container>
      </section>

      <section id="else" className="band-y">
        <Container>
          <Head title={CHANNELS_HUB.elseTitle} accent="It still plugs in." line={CHANNELS_HUB.elseText} />
          <Cards pages={[channelPage("webhook")!, IMPORT_PAGE]} />
          <p className="pg-body mt-8">
            Coming from a traditional CRM? Read <a href={COMPARE_PAGE.page.path} className="pg-a">supacrm vs a traditional CRM</a>. New here? The <a href={DOCS_PAGE.path} className="pg-a">docs</a> add supacrm to your assistant in one line.
          </p>
        </Container>
      </section>
    </SeoPage>
  );
}
