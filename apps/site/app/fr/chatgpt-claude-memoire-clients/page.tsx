import type { Metadata } from "next";
import { FrFrame } from "@/components/fr/frame";
import { PageStructuredData } from "@/components/landing/structured-data";
import { GuideHalo } from "@/components/pages/channel-halo";
import { Section } from "@/components/pages/guide-page";
import { Accent, Crumbs, InShort, PageHero, Questions } from "@/components/pages/parts";
import { FR_GUIDE as g, FR_GUIDE_PICTURE, FR_HOME, FR_WORDS } from "@/lib/fr";
import { guideSitePage } from "@/lib/guides";
import { ASSISTANTS } from "@/lib/install";
import { pageMetadata } from "@/lib/pages";
import { FOUNDER, FOUNDER_URL } from "@/lib/site";

// The French guide, drawn with the parts of an English one (components/pages/guide-page.tsx). Its words: lib/fr.ts.
const page = guideSitePage(g);
export const metadata: Metadata = pageMetadata(page);

export default function Page() {
  const assistants = ["claude", "chatgpt"].map((id) => ASSISTANTS.find((a) => a.id === id)!);
  return (
    <FrFrame en={g.twin!} install="#brancher">
      <PageStructuredData page={page} faq={g.faq} article={g.h1} howTo={g.howTo} />
      <PageHero
        crumbs={<Crumbs trail={[FR_HOME]} page={page} label="Fil d’Ariane" />}
        pill={{ b: g.pill }}
        updated={<>Par <a href={FOUNDER_URL} rel="author" className="pg-a">{FOUNDER}</a> · {FR_WORDS.updated}</>}
        tldr={<InShort lines={g.tldr} label="En bref" />}
        lead={g.answer}
        after={
          <p className="pg-actions">
            <a href="#sans-rien-installer" className="pg-a">{FR_WORDS.toFree}</a>
            <a href="#brancher" className="pg-a">{FR_WORDS.toSetup}</a>
          </p>
        }
        picture={<GuideHalo who={g.who} assistants={assistants} you={FR_WORDS.you} {...FR_GUIDE_PICTURE} />}
      >
        <h1 className="headline hero-title pg-h1 pg-h1-sm">
          <Accent text={g.h1} accent={g.accent} />
        </h1>
      </PageHero>
      {g.sections.map((s, i) => <Section key={s.id} s={s} wash={i % 2 === 0} ai="Claude" words={FR_WORDS} />)}
      <Questions faq={g.faq} title="Questions" />
    </FrFrame>
  );
}
