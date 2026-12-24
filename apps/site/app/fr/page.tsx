import type { Metadata } from "next";
import { Ringed } from "@/components/brand/ring";
import { FrFrame } from "@/components/fr/frame";
import { PageStructuredData } from "@/components/landing/structured-data";
import { GuideHalo } from "@/components/pages/channel-halo";
import { CodeBlock } from "@/components/pages/code-block";
import { Section } from "@/components/pages/guide-page";
import { Accent, PageHero, Questions } from "@/components/pages/parts";
import { Container } from "@/components/primitives/layout";
import { CAST, ringOf } from "@/lib/channel-cast";
import { FR_FRONT as fr, FR_HOME, FR_WORDS } from "@/lib/fr";
import { ASSISTANTS, SETUP_LINE } from "@/lib/install";
import { HOME, pageMetadata } from "@/lib/pages";

// The French front page: the answer, the line to paste, what it looks like, what it does not do. Words: lib/fr.ts.
export const metadata: Metadata = pageMetadata(FR_HOME);

function Line({ from }: { from: string }) {
  return (
    <>
      <CodeBlock code={SETUP_LINE} label={fr.line} words={FR_WORDS} setupFrom={from} />
      <p className="pg-body">{fr.lineNote}</p>
    </>
  );
}

export default function Page() {
  const assistants = ["claude", "chatgpt"].map((id) => ASSISTANTS.find((a) => a.id === id)!);
  return (
    <FrFrame en={HOME.path} install="#brancher">
      <PageStructuredData page={FR_HOME} faq={fr.faq} />
      <PageHero
        pill={{ b: fr.pill }}
        crumbs={null}
        lead={fr.lead}
        after={<div id="brancher" className="mt-8"><Line from="fr_hero" /></div>}
        picture={<GuideHalo who="tomas" assistants={assistants} ask={fr.ask} answer={fr.answer} you={FR_WORDS.you} about={fr.about} />}
      >
        <h1 className="headline hero-title pg-h1 pg-h1-sm">
          <Accent text={fr.h1} accent={fr.accent} />
        </h1>
      </PageHero>
      {fr.sections.map((s, i) => <Section key={s.id} s={s} wash={i % 2 === 0} ai="Claude" words={FR_WORDS} />)}
      <Questions faq={fr.faq} />
      <section className="band-y pb-24 md:pb-32">
        <Container>
          <div className="pg-close">
            <Ringed who={CAST.maya.who} size={88} channels={ringOf(CAST.maya)} />
            <h2 className="headline hero-title pg-h2">
              <Accent text={fr.close.title} accent={fr.close.accent} />
            </h2>
            <div className="pg-close-panel text-left">
              <Line from="fr_close" />
            </div>
          </div>
        </Container>
      </section>
    </FrFrame>
  );
}
