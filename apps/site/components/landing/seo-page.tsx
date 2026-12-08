import type { ReactNode } from "react";
import { SiteBar } from "@/components/landing/site-bar";
import { SiteFooter } from "@/components/landing/site-footer";
import { PageStructuredData, type HowTo } from "@/components/landing/structured-data";
import { Accent, Close, Crumbs, InShort, PageHero, Questions } from "@/components/pages/parts";
import { HOME, type SitePage } from "@/lib/pages";
import type { PersonId } from "@/lib/people";
import { FOUNDER, FOUNDER_URL } from "@/lib/site";

// A GUIDE PAGE (/channels, /channels/<slug>, /compare/<slug>, /docs): the home's shell for one question. The breadcrumb,
// the question as the H1 (its red italic phrase), who wrote it and the day its words last changed, the page in short
// (three self-contained lines, each a fact the answer does not repeat), the answer first, beside its picture;
// then the page's own sections (`children`, each a full-width band), its questions, and the close with the setup line.
export function SeoPage({ page, parent, article, howTo, collection, setup = true, h1, accent, pill, updated, tldr, answer, after, picture, faq, faqAside, close, children }: {
  page: SitePage;
  parent?: SitePage;
  article?: boolean;
  howTo?: HowTo;
  collection?: readonly SitePage[];
  /** false on a page whose own sections end on the setup */
  setup?: boolean;
  h1: string;
  /** the words of the H1 set in the red italic */
  accent?: string;
  pill?: { b: string; span?: string };
  updated: string;
  /** the page in short: required, every guide page opens on one */
  tldr: readonly string[];
  answer: string;
  /** under the answer: the action, a panel */
  after?: ReactNode;
  picture?: ReactNode;
  faq?: readonly { q: string; a: string }[];
  faqAside?: ReactNode;
  /** the person of the close, in her ring */
  close?: { who: PersonId; channels?: readonly string[] };
  children: ReactNode;
}) {
  const trail = [HOME, ...(parent ? [parent] : [])];
  return (
    <>
      <SiteBar />
      <main id="main">
        <PageStructuredData page={page} parent={parent} faq={faq} article={article ? h1 : undefined} howTo={howTo} collection={collection} />
        <PageHero crumbs={<Crumbs trail={trail} page={page} />} pill={pill} updated={<>By <a href={FOUNDER_URL} rel="author" className="pg-a">{FOUNDER}</a> · {updated}</>} tldr={<InShort lines={tldr} />} lead={answer} after={after} picture={picture}>
          <h1 className={`headline hero-title pg-h1 ${picture ? "pg-h1-sm" : ""}`}>
            <Accent text={h1} accent={accent} />
          </h1>
        </PageHero>
        {children}
        {faq?.length ? <Questions faq={faq} aside={faqAside} /> : null}
        {setup ? <Close who={close?.who} channels={close?.channels} /> : null}
      </main>
      <SiteFooter />
    </>
  );
}
