import { Fragment } from "react";
import { CONTACT, CONTACT_LABEL } from "@/lib/site";
import { Container } from "@/components/primitives/layout";
import type { SitePage } from "@/lib/pages";
import { SiteBar } from "@/components/landing/site-bar";
import { SiteFooter } from "@/components/landing/site-footer";
import { PageStructuredData } from "@/components/landing/structured-data";
import { Crumbs, PageHero } from "@/components/pages/parts";
import { HOME } from "@/lib/pages";

// A LEGAL PAGE (/privacy, /terms): the home's hero, its share card's red promise under the title, then the parts,
// numbered, with their contents kept in view on a wide screen. The contact named in a legal line (lib/pages.ts) becomes
// its link.
export type LegalWords = { title: string; updated: string; lead: string; parts: readonly { h: string; p: readonly string[] }[] };

const idOf = (i: number) => `part-${i + 1}`;
const num = (i: number) => String(i + 1).padStart(2, "0");

export function LegalPage({ page, w }: { page: SitePage; w: LegalWords }) {
  return (
    <>
      <SiteBar />
      <main id="main">
        <PageStructuredData page={page} />
        <PageHero crumbs={<Crumbs trail={[HOME]} page={page} />} pill={{ b: "Legal", span: page.name }} updated={w.updated} lead={w.lead}>
          <h1 className="headline hero-title pg-h1">
            {w.title}{page.card?.accent ? <>{" "}<em>{page.card.accent}</em></> : null}
          </h1>
        </PageHero>
        <Container>
          <div className="legal">
            <aside className="legal-toc">
              <nav aria-label="Parts">
                <ol>
                  {w.parts.map((part, i) => (
                    <li key={part.h}>
                      <a href={`#${idOf(i)}`}><span>{num(i)}</span>{part.h}</a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>
            <div className="min-w-0">
              {w.parts.map((part, i) => (
                <section key={part.h} id={idOf(i)} className="legal-part">
                  <h2 className="headline"><span>{num(i)}</span>{part.h}</h2>
                  {part.p.map((line) => (
                    <p key={line}>
                      {line.split(CONTACT_LABEL).map((bit, k) => (
                        <Fragment key={k}>
                          {k > 0 ? <a href={CONTACT} className="pg-a">{CONTACT_LABEL}</a> : null}
                          {bit}
                        </Fragment>
                      ))}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
