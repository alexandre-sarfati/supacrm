import type { Metadata } from "next";
import { SeoPage } from "@/components/landing/seo-page";
import { CodeBlock } from "@/components/pages/code-block";
import { Head } from "@/components/pages/parts";
import { Container } from "@/components/primitives/layout";
import { updatedLine } from "@/lib/channel-pages";
import { pageMetadata } from "@/lib/pages";
import { APP_URL, REPO_URL } from "@/lib/site";
import { ARTICLE, ASKERS, CHART, CHECKED, DOWNLOADS, EARLIER, FEATURE_HEAD, FEATURES, LIMITS, MAINTAINERS, METHOD, PARTS, SUPACRM, UNANSWERED_PAGE, WAITING_INSTALL, WHAT, WHEN, WHERE } from "@/lib/unanswered";

// The article's words and numbers: lib/unanswered.ts.
export const metadata: Metadata = pageMetadata(UNANSWERED_PAGE);

// One bar per group, every issue once: the drawing is the SVG, every word of it is HTML.
function Chart() {
  return (
    <figure className="m-0 rounded-3xl bg-surface p-5">
      <ul className="m-0 grid list-none gap-2 p-0 t-small text-ink-2">
        {PARTS.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden className="size-4 flex-none rounded-sm" style={{ background: p.fill }} />
            {p.label}
          </li>
        ))}
      </ul>
      {CHART.map((g) => {
        let x = 0;
        return (
          <div key={g.name} className="mt-5">
            <p className="m-0 t-body font-semibold text-ink">{g.name}</p>
            <p className="m-0 t-small text-ink-2">{g.note}</p>
            <svg viewBox="0 0 1000 32" preserveAspectRatio="none" className="mt-2 block h-8 w-full" role="img" aria-label={g.parts.map((p, i) => `${PARTS[i]!.label}: ${p.of100} of 100`).join(", ")}>
              {g.parts.map((p, i) => {
                const at = x;
                x += p.share * 1000;
                return <rect key={PARTS[i]!.label} x={at} y={0} width={p.share * 1000} height={32} style={{ fill: PARTS[i]!.fill }} />;
              })}
            </svg>
            <p className="m-0 mt-1 t-small text-ink-3">Per 100, left to right: {g.parts.map((p) => p.of100).join(" · ")}</p>
          </div>
        );
      })}
    </figure>
  );
}

function Band({ id, title, accent, wash, children }: { id: string; title: string; accent: string; wash?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={wash ? "band-y2 pg-wash" : "band-y"}>
      <Container>
        <div className="pg-split">
          <Head title={title} accent={accent} />
          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </section>
  );
}

const words = (xs: readonly string[]) => xs.map((x, i) => <p key={x} className={i === 0 ? "pg-body t-lead" : "pg-body"}>{x}</p>);
const checks = (xs: readonly { h: string; p: string }[]) => (
  <ul className="pg-checks">
    {xs.map((x) => <li key={x.h}><b>{x.h}.</b> {x.p}</li>)}
  </ul>
);

export default function Page() {
  return (
    <SeoPage
      page={UNANSWERED_PAGE}
      article
      setup={false}
      h1={ARTICLE.h1}
      accent={ARTICLE.accent}
      pill={{ b: "Study" }}
      updated={updatedLine(UNANSWERED_PAGE.updated)}
      tldr={ARTICLE.tldr}
      answer={ARTICLE.answer}
      picture={<Chart />}
      after={<div className="pg-actions"><a href="#when" className="pg-a">How fast replies come</a><a href="#method" className="pg-a">How it was counted</a></div>}
    >
      <Band id="when" title="Fast," accent="or not at all" wash>
        {words(WHEN)}
      </Band>

      <Band id="what" title="What you write" accent="changes little">
        {words(WHAT)}
        <table className="pg-table">
          <thead><tr>{FEATURE_HEAD.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {FEATURES.map((row) => (
              <tr key={row[0]}>{row.map((c, i) => <td key={FEATURE_HEAD[i]} data-label={FEATURE_HEAD[i]}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </Band>

      <Band id="where" title="Where you ask" accent="counts most" wash>{words(WHERE)}</Band>

      <Band id="askers" title="If you" accent="ask">{checks(ASKERS)}</Band>

      <Band id="maintainers" title="If you" accent="maintain" wash>
        {checks(MAINTAINERS)}
        <CodeBlock code={WAITING_INSTALL} label="gh waiting, in a terminal" />
        <ul className="pg-more"><li><a href={`${REPO_URL.replace(/[^/]+$/, "")}gh-waiting`} className="pg-a">What gh waiting counts, and what it does not</a></li></ul>
      </Band>

      <Band id="method" title="How it was" accent="counted">
        {checks(METHOD)}
        <p className="pg-body">{CHECKED}</p>
        {LIMITS.map((x) => <p key={x} className="pg-body">{x}</p>)}
        <ul className="pg-more">
          {DOWNLOADS.map((d) => <li key={d.href}><a href={d.href} className="pg-a">{d.label}</a></li>)}
          <li><a href={EARLIER} className="pg-a">An earlier count of ours, on the most starred projects only</a></li>
        </ul>
        <p className="pg-body">To run it again: <code>python3 unanswered.py collect</code>, then <code>count</code>. It needs GitHub’s <code>gh</code>. A new draw will differ, because projects and issues change.</p>
        <p className="pg-body">{SUPACRM} <a href={APP_URL} className="pg-a">Open it</a>.</p>
      </Band>
    </SeoPage>
  );
}
