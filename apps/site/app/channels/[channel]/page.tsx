import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ringed, Tile } from "@/components/brand/ring";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { SeoPage } from "@/components/landing/seo-page";
import { InstallButton } from "@/components/landing/site-bar";
import { Container } from "@/components/primitives/layout";
import { ChannelHalo } from "@/components/pages/channel-halo";
import { CodeBlock } from "@/components/pages/code-block";
import { Head } from "@/components/pages/parts";
import { CHANNEL_PAGES, CHANNELS_HUB, HOW_WORDS, channelPage, channelPath, updatedLine } from "@/lib/channel-pages";
import { sceneOf } from "@/lib/channel-moments";
import { SETUP_LINE } from "@/lib/install";
import { CHANNELS_PAGE, channelSitePage, pageMetadata } from "@/lib/pages";
import { PEOPLE } from "@/lib/people";

// ONE CHANNEL'S PAGE, from its record (lib/channel-pages.ts) and its scene (lib/channel-moments.ts): the tool on an
// invented person's ring beside the answer, three moments as they land on a row and everything that lands, the steps
// with their lines to copy, what to ask and what it does not do, the channels to connect next, the questions, the close.
export const dynamicParams = false;
export const generateStaticParams = () => CHANNEL_PAGES.map((c) => ({ channel: c.slug }));

type Props = { params: Promise<{ channel: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = channelPage((await params).channel);
  return c ? pageMetadata(channelSitePage(c)) : {};
}

export default async function Channel({ params }: Props) {
  const c = channelPage((await params).channel);
  if (!c) notFound();
  const scene = sceneOf(c.slug);
  const related = c.related.flatMap((slug) => channelPage(slug) ?? []);
  const ring = [c.channel, ...scene.ring];
  return (
    <SeoPage
      page={channelSitePage(c)}
      parent={CHANNELS_PAGE}
      article
      howTo={{ name: `How to connect ${c.name} to supacrm`, steps: c.steps.map((s, i) => ({ name: s.h || `Step ${i + 1}`, text: s.p })) }}
      h1={c.h1}
      accent={c.h1.includes(c.name) ? c.name : undefined}
      pill={{ b: HOW_WORDS[c.how], span: "Channel guide" }}
      updated={updatedLine(c.updated)}
      tldr={c.tldr}
      answer={c.answer}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href="#connect" className="pg-a">See the {c.steps.length} steps</a>
        </div>
      }
      picture={<ChannelHalo channel={c.channel} scene={scene} />}
      faq={c.faq}
      faqAside={<>Something else about {c.name}? Ask your assistant once supacrm is in: it reads this guide too.</>}
      close={{ who: scene.hero, channels: ring }}
    >
      <section id="lands" className="band-y2 pg-wash">
        <Container>
          <Head title={`What lands from ${c.name},`} accent="on the right person." line={c.why} />
          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
            <ScrollReveal>
              <ol className="pg-moments" aria-label={`Three ${c.name} moments as they land`}>
                {scene.moments.map((m, i) => (
                  <li key={i} className="pg-moment" data-arrive="" style={{ ["--arrive" as string]: i }}>
                    <Ringed who={m.who} size={48} />
                    <span className="pg-moment-who">
                      <b>{PEOPLE[m.who].name}</b>
                      <span>{PEOPLE[m.who].role} · {PEOPLE[m.who].org}</span>
                    </span>
                    <span className="pg-moment-says">
                      <Tile id={c.channel} size={24} />
                      {m.says}
                    </span>
                    <p className="pg-moment-detail">{m.quote ? <q>{m.detail}</q> : m.detail}</p>
                    <time>{m.when}</time>
                  </li>
                ))}
              </ol>
            </ScrollReveal>
            <div>
              <h3 className="pg-h3 headline">Every {c.name} line, exactly</h3>
              <ul className="pg-checks">
                {c.whatLands.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section id="connect" className="band-y">
        <Container>
          <div className="pg-split">
            <div className="pg-split-sticky">
              <Head title={`Connect ${c.name}`} accent="in a few minutes." line={`${c.steps.length} steps, in order. Your assistant can walk you through each one.`} />
              {c.source ? (
                <p className="pg-body">
                  The mapping reads the shape <a href={c.source} rel="nofollow noopener" className="pg-a">{c.name}'s own documentation</a> shows.
                </p>
              ) : null}
            </div>
            <div>
              <ol className="pg-steps">
                {c.steps.map((s, i) => (
                  <li key={i}>
                    {s.h ? <h3>{s.h}</h3> : null}
                    <p>{s.p}</p>
                    {i === 0 ? <CodeBlock code={SETUP_LINE} label="The setup line" /> : null}
                  </li>
                ))}
              </ol>
              {c.paste ? <CodeBlock code={c.paste.text} label={c.paste.title} /> : null}
            </div>
          </div>
        </Container>
      </section>

      <section id="ask" className="band-y2 pg-dark dark">
        <Container>
          <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
            <ScrollReveal>
              <Head dark title="Then don't search." accent="Just ask." line={`Once ${c.name} lands, your assistant answers from it.`} />
              <ul className="pg-asks">
                {c.asks.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </ScrollReveal>
            <div>
              <h2 className="headline pg-h3">What it does not do</h2>
              <ul className="pg-checks" data-x="">
                {c.limits.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section id="next" className="band-y">
        <Container>
          <Head title="Connect the next one," accent="and it fills faster." line={`Every channel lands on the same row as ${c.name}.`} />
          <ul className="pg-grid" data-cols="3">
            {related.map((r) => (
              <li key={r.slug}>
                <a href={channelPath(r.slug)} className="pg-card h-full p-6">
                  <Tile id={r.channel} size={48} />
                  <b className="mt-4 t-lead font-semibold">{r.name}</b>
                  <span className="mt-1 font-mono t-small text-ink-3">{HOW_WORDS[r.how]}</span>
                  <span className="pg-body">{r.description}</span>
                  <span className="pg-card-go">Read the guide →</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="pg-body mt-8">
            <a href={CHANNELS_PAGE.path} className="pg-a">{CHANNELS_HUB.h1.split(".")[0]}: see them all →</a>
          </p>
        </Container>
      </section>
    </SeoPage>
  );
}
