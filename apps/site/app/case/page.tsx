import type { Metadata } from "next";
import "./case.css";
import { Play } from "./play";
import { SeoPage } from "@/components/landing/seo-page";
import { PlansNote } from "@/components/pages/plans-note";
import { CodeBlock } from "@/components/pages/code-block";
import { Head } from "@/components/pages/parts";
import { Container } from "@/components/primitives/layout";
import { CASE_URL, SUSPECTS } from "@/lib/case/game";
import { CASE_PAGE, pageMetadata } from "@/lib/pages";

export const metadata: Metadata = pageMetadata(CASE_PAGE);

export default function Page() {
  return (
    <SeoPage
      page={CASE_PAGE}
      pill={{ b: "A mystery", span: "ten minutes, no account" }}
      h1="Who killed the deal?"
      accent="killed"
      updated="23 December 2026"
      answer="Friday, 16:02. Norrgate Foods ends our biggest deal in one email. Somebody told them something. You joined the company this morning, and all you have is the CRM. You never open it: you ask."
      tldr={["Add one address to Claude, ChatGPT or Claude Code. No account.", "Ask about the eight people. Your assistant reads the CRM and tells you what it says.", "Accuse one of them, with the proof."]}
      after={
        <div className="grid gap-4">
          <p className="pg-body">Or <a href="#play" className="pg-a">play on this page</a>, with nothing to connect.</p>
          <CodeBlock label="Claude or ChatGPT: add a custom connector with this address" code={CASE_URL} />
          <PlansNote className="pg-body" />
          <CodeBlock label="Claude Code, in a terminal" code={`claude mcp add --transport http norrgate ${CASE_URL}`} />
          <CodeBlock label="Then say" code="Start the Norrgate case." />
        </div>
      }
      close={{ who: "maya" }}
    >
      <section id="play" className="band-y2 pg-wash">
        <Container>
          <Head title="No assistant at hand? Read it" accent="yourself." line="The same CRM, the same eight people. The ending is not on this page: you have to accuse. Norrgate, Larkspur and everybody in them are fiction." />
          <div className="mt-10"><Play suspects={SUSPECTS} /></div>
        </Container>
      </section>
    </SeoPage>
  );
}
