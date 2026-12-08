import type { Metadata } from "next";
import { VsPicture } from "@/components/pages/vs-picture";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { SeoPage } from "@/components/landing/seo-page";
import { InstallButton } from "@/components/landing/site-bar";
import { Container } from "@/components/primitives/layout";
import { Head } from "@/components/pages/parts";
import { CAST, ringOf } from "@/lib/channel-cast";
import { IMPORT_PAGE, channelPath, updatedLine } from "@/lib/channel-pages";
import { CHANNELS_PAGE, COMPARE_PAGE, pageMetadata } from "@/lib/pages";
import { PRODUCT_NAME } from "@/lib/site";

// SUPACRM VS A CLASSIC CRM: the answer beside its picture (a grey grid of fields to type, the ring that fills
// itself), the table row by row, when to pick which, using both. The words live in lib/pages.ts (COMPARE_PAGE), so
// llms-full.txt carries the same ones.
export const metadata: Metadata = pageMetadata(COMPARE_PAGE.page);

export default function Compare() {
  const { page, words: w } = COMPARE_PAGE;
  return (
    <SeoPage
      page={page}
      article
      h1={w.h1}
      accent="one your AI runs"
      pill={{ b: "Compare", span: "An honest table" }}
      updated={updatedLine(page.updated)}
      tldr={w.tldr}
      answer={w.answer}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href="#table" className="pg-a">See the table</a>
        </div>
      }
      picture={<VsPicture other="A classic CRM" person={CAST.lena} />}
      faq={w.faq}
      close={{ who: CAST.maya.who, channels: ringOf(CAST.maya) }}
    >
      <section id="table" className="band-y">
        <Container>
          <Head title={w.tableTitle} line="Row by row, including where a classic CRM wins." />
          <ScrollReveal className="cmp-table">
            <div className="cmp-row cmp-head" aria-hidden="true">
              <span />
              <span data-us="">{PRODUCT_NAME}</span>
              <span>A classic CRM</span>
            </div>
            {w.rows.map((r) => (
              <div key={r.what} className="cmp-row">
                <h3>{r.what}</h3>
                <p data-us=""><b>{PRODUCT_NAME}</b>{r.supa}</p>
                <p><b>A classic CRM</b>{r.classic}</p>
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
              <h2 className="headline pg-h3">{w.pickClassic.h}</h2>
              <ul className="pg-checks">
                {w.pickClassic.items.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
            <div className="pg-card cmp-pick dark" data-us="" data-lift="">
              <h2 className="headline pg-h3">{w.pickSupa.h}</h2>
              <ul className="pg-checks">
                {w.pickSupa.items.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <section id="both" className="band-y">
        <Container>
          <div className="pg-split">
            <Head title={w.both.h} />
            <div>
              {w.both.p.map((x) => <p key={x} className="pg-body t-lead">{x}</p>)}
              <p className="pg-body">
                See <a href={CHANNELS_PAGE.path} className="pg-a">the channels supacrm listens to today</a>, or <a href={channelPath(IMPORT_PAGE.slug)} className="pg-a">import your contacts from another CRM</a>.
              </p>
            </div>
          </div>
        </Container>
      </section>
    </SeoPage>
  );
}
