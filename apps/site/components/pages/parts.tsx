import "@/app/pages.css";
import type { ReactNode } from "react";
import { Ringed } from "@/components/brand/ring";
import { SetupPanel } from "@/components/home/setup";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { Container } from "@/components/primitives/layout";
import type { PersonId } from "@/lib/people";
import type { SitePage } from "@/lib/pages";

// THE PARTS EVERY PAGE BEYOND THE HOME IS BUILT FROM (app/pages.css): the breadcrumb, the hero, a section's head, the
// questions, the close. One rhythm with the home (`band-y`), one red italic phrase per heading, the same rise on scroll.

/** The visible trail, the page itself last and unlinked. */
export function Crumbs({ trail, page, label = "Breadcrumb" }: { trail: readonly SitePage[]; page: SitePage; label?: string }) {
  return (
    <nav aria-label={label}>
      <ol className="pg-crumbs">
        {trail.map((t) => (
          <li key={t.path}><a href={t.path}>{t.name}</a></li>
        ))}
        <li aria-current="page">{page.name}</li>
      </ol>
    </nav>
  );
}

/** A heading's words with `accent` set in the red italic, inline (the first time it occurs; none when absent). */
export function Accent({ text, accent }: { text: string; accent?: string }) {
  const i = accent ? text.indexOf(accent) : -1;
  if (!accent || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <em data-inline="">{accent}</em>
      {text.slice(i + accent.length)}
    </>
  );
}

/** The one action: copies the setup line and opens the setup window (components/home/setup.tsx SetupDoor). */
export function PageHero({ crumbs, pill, children, lead, updated, tldr, after, picture, wide }: {
  crumbs: ReactNode;
  pill?: { b: string; span?: string };
  /** the H1, inside its own heading element */
  children: ReactNode;
  lead?: ReactNode;
  /** the byline: who wrote it, the day its words last changed */
  updated?: ReactNode;
  /** the page in short, between the byline and the answer */
  tldr?: ReactNode;
  /** what follows the words: the action, the setup panel, a short box */
  after?: ReactNode;
  picture?: ReactNode;
  wide?: boolean;
}) {
  return (
    <header className="pg-hero">
      <Container>
        {crumbs}
        <div className="pg-hero-grid" data-picture={picture ? "" : undefined}>
          <div className={picture || wide ? "min-w-0" : "min-w-0 max-w-[52rem]"}>
            {pill ? (
              <p className="pill m-0">
                <b>{pill.b}</b>
                {pill.span ? <span>{pill.span}</span> : null}
              </p>
            ) : null}
            {children}
            {updated ? <p className="pg-updated">{updated}</p> : null}
            {tldr}
            {lead ? <p className="pg-lead">{lead}</p> : null}
            {after}
          </div>
          {picture ? <div className="min-w-0">{picture}</div> : null}
        </div>
      </Container>
    </header>
  );
}

/** The page in short: three self-contained lines, each a fact the answer below does not repeat. */
export function InShort({ lines, label = "In short" }: { lines: readonly string[]; label?: string }) {
  return (
    <aside aria-label={label} data-tldr="" className="pg-tldr">
      <p>{label}</p>
      <ul>
        {lines.map((x) => <li key={x}>{x}</li>)}
      </ul>
    </aside>
  );
}

/** A section's head: the heading with its red italic line under it, and its sentence. */
export function Head({ id, title, accent, line, center, dark }: { id?: string; title: string; accent?: string; line?: ReactNode; center?: boolean; dark?: boolean }) {
  return (
    <div className={center ? "mx-auto flex max-w-[48rem] flex-col items-center text-center" : ""}>
      <h2 id={id} className={`headline pg-h2 ${dark ? "" : "hero-title"}`}>
        {title}
        {accent ? <em>{accent}</em> : null}
      </h2>
      {line ? <p className={`pg-p ${center ? "mx-auto" : ""}`}>{line}</p> : null}
    </div>
  );
}

/** The questions, as the home asks them: the heading held beside, each answer behind its question. */
export function Questions({ faq, title = "Questions", aside }: { faq: readonly { q: string; a: string }[]; title?: string; aside?: ReactNode }) {
  return (
    <section id="questions" className="band-y">
      <Container>
        <div className="pg-split">
          <div className="pg-split-sticky">
            <h2 className="headline pg-h2">{title}</h2>
            {aside ? <p className="pg-p">{aside}</p> : null}
          </div>
          <div className="pg-faq">
            {faq.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <i aria-hidden="true">+</i>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

/** The last section of every page: a person in her ring, the owner's line, the setup panel. */
export function Close({ who = "maya", channels }: { who?: PersonId; channels?: readonly string[] }) {
  return (
    <section id="add" data-nosnippet className="band-y pb-24 md:pb-32">
      <Container>
        <ScrollReveal className="pg-close">
          <Ringed who={who} size={88} channels={channels} />
          <h2 className="headline hero-title pg-h2">
            Give your assistant <em>a memory for people.</em>
          </h2>
          <p className="pg-p mx-auto">Paste one line in your AI. It adds supacrm, you sign in, and from then on it remembers everyone.</p>
          <div className="pg-close-panel">
            <SetupPanel />
          </div>
        </ScrollReveal>
      </Container>
    </section>
  );
}
