import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { SeoPage } from "@/components/landing/seo-page";
import { InstallButton } from "@/components/landing/site-bar";
import { Container } from "@/components/primitives/layout";
import { Head } from "@/components/pages/parts";
import { VsPicture } from "@/components/pages/vs-picture";
import { CAST, ringOf } from "@/lib/channel-cast";
import { IMPORT_PAGE, channelPath, updatedLine } from "@/lib/channel-pages";
import { CHANNELS_PAGE, COMPARE_PAGE, pageMetadata } from "@/lib/pages";
import { RIVALS, rivalOf, rivalSitePage } from "@/lib/rivals";
import { PRODUCT_NAME } from "@/lib/site";

// SUPACRM VS ONE NAMED CRM WITH AN MCP SERVER (lib/rivals.ts): the answer, the table row by row, when to pick which,
// using both, and the rival's own pages every fact was read on. The same layout and picture as /compare/classic-crm.
export const dynamicParams = false;
export const generateStaticParams = () => RIVALS.map((r) => ({ rival: r.slug }));

type Props = { params: Promise<{ rival: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = rivalOf((await params).rival);
  return r ? pageMetadata(rivalSitePage(r)) : {};
}

const longDate = (iso: string) => updatedLine(iso).replace("Last updated ", "");

export default async function Rival({ params }: Props) {
  const r = rivalOf((await params).rival);
  if (!r) notFound();
  const page = rivalSitePage(r);
  const who = r.who in CAST ? CAST[r.who as keyof typeof CAST] : CAST.maya;
  return (
    <SeoPage
      page={page}
      article
      h1={r.h1}
      accent={r.accent}
      pill={{ b: "Compare", span: `Checked on ${longDate(r.checked)}` }}
      updated={updatedLine(page.updated)}
      tldr={r.tldr}
      answer={r.answer}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href="#table" className="pg-a">See the table</a>
        </div>
      }
      picture={<VsPicture other={r.name} person={who} kind="app" />}
      faq={r.faq}
      close={{ who: who.who, channels: ringOf(who) }}
    >
      <section id="table" className="band-y">
        <Container>
          <Head title={`How does ${PRODUCT_NAME} differ from ${r.name}?`} line={`Row by row, including where ${r.name} wins.`} />
          <ScrollReveal className="cmp-table">
            <div className="cmp-row cmp-head" aria-hidden="true">
              <span />
              <span data-us="">{PRODUCT_NAME}</span>
              <span>{r.name}</span>
            </div>
            {r.rows.map((x) => (
              <div key={x.what} className="cmp-row">
                <h3>{x.what}</h3>
                <p data-us=""><b>{PRODUCT_NAME}</b>{x.supa}</p>
                <p><b>{r.name}</b>{x.rival}</p>
              </div>
            ))}
          </ScrollReveal>
        </Container>
      </section>

      <section id="pick" className="band-y2 pg-wash">
        <Container>
          <Head title="Which one" accent="is yours?" line="Most teams know in one read." />
          <div className="pg-grid" data-cols="2">
            <div className="pg-card cmp-pick" data-lift="">
              <h2 className="headline pg-h3">Pick {r.name} if…</h2>
              <ul className="pg-checks">
                {r.pickRival.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
            <div className="pg-card cmp-pick dark" data-us="" data-lift="">
              <h2 className="headline pg-h3">Pick {PRODUCT_NAME} if…</h2>
              <ul className="pg-checks">
                {r.pickSupa.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section id="both" className="band-y">
        <Container>
          <div className="pg-split">
            <Head title={`Can I use ${PRODUCT_NAME} and ${r.name} together?`} />
            <div>
              {r.both.map((x) => <p key={x} className="pg-body t-lead">{x}</p>)}
              <p className="pg-body">
                See <a href={CHANNELS_PAGE.path} className="pg-a">the channels {PRODUCT_NAME} listens to</a>, <a href={channelPath(IMPORT_PAGE.slug)} className="pg-a">importing your contacts</a>, or <a href={COMPARE_PAGE.page.path} className="pg-a">{PRODUCT_NAME} beside a classic CRM</a>.
              </p>
              <p className="pg-body">
                Every {r.name} fact on this page was read on {r.name}&apos;s own pages on {longDate(r.checked)}:{" "}
                {r.sources.map((s, i) => (
                  <span key={s.url}>
                    {i ? ", " : ""}
                    <a href={s.url} className="pg-a" rel="noopener">{s.label}</a>
                  </span>
                ))}
                .
              </p>
            </div>
          </div>
        </Container>
      </section>
    </SeoPage>
  );
}
