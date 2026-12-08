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
import { GLANCE, RIVALS, type Rival } from "@/lib/rivals";
import { PRODUCT_NAME } from "@/lib/site";

// THE ONE COMPARE PAGE (owner, 2026-12-08: one page, not one per CRM): the answer, the glance (one short cell per CRM),
// then one part per CRM under its own anchor (/compare#attio; the old /compare/<crm> addresses send there,
// next.config.ts): its table row by row, when to pick which, using both, its sources and its own questions. The words
// live in lib/pages.ts (COMPARE_PAGE) and lib/rivals.ts, so llms-full.txt carries the same ones.
export const metadata: Metadata = pageMetadata(COMPARE_PAGE.page);

const longDate = (iso: string) => updatedLine(iso).replace("Last updated ", "");

type Part = {
  id: string;
  name: string;
  title: string;
  line: string;
  answer?: string;
  rows: readonly { what: string; supa: string; them: string }[];
  pickThem: readonly string[];
  pickSupa: readonly string[];
  both: readonly string[];
  checked?: string;
  sources?: Rival["sources"];
  faq?: Rival["faq"];
};

const w = COMPARE_PAGE.words;
const PARTS: readonly Part[] = [
  {
    id: "classic-crm",
    name: "A classic CRM",
    title: w.tableTitle,
    line: "Row by row, including where a classic CRM wins.",
    rows: w.rows.map((r) => ({ what: r.what, supa: r.supa, them: r.classic })),
    pickThem: w.pickClassic.items,
    pickSupa: w.pickSupa.items,
    both: w.both.p,
  },
  ...RIVALS.map((r) => ({
    id: r.slug,
    name: r.name,
    title: r.h1,
    line: `Row by row, including where ${r.name} wins. Checked on ${longDate(r.checked)}.`,
    answer: r.answer,
    rows: r.rows.map((x) => ({ what: x.what, supa: x.supa, them: x.rival })),
    pickThem: r.pickRival,
    pickSupa: r.pickSupa,
    both: r.both,
    checked: r.checked,
    sources: r.sources,
    faq: r.faq,
  })),
];

function PartOf({ p, wash }: { p: Part; wash: boolean }) {
  return (
    <section id={p.id} className={`band-y cmp-part ${wash ? "pg-wash" : ""}`}>
      <Container>
        <Head title={p.title} line={p.line} />
        {p.answer ? <p className="pg-body t-lead cmp-answer">{p.answer}</p> : null}
        <ScrollReveal className="cmp-table">
          <div className="cmp-row cmp-head" aria-hidden="true">
            <span />
            <span data-us="">{PRODUCT_NAME}</span>
            <span>{p.name}</span>
          </div>
          {p.rows.map((r) => (
            <div key={r.what} className="cmp-row">
              <h3>{r.what}</h3>
              <p data-us=""><b>{PRODUCT_NAME}</b>{r.supa}</p>
              <p><b>{p.name}</b>{r.them}</p>
            </div>
          ))}
        </ScrollReveal>
        <div className="pg-grid cmp-picks" data-cols="2">
          <div className="pg-card cmp-pick" data-lift="">
            <h3 className="headline pg-h3">Pick {p.name === "A classic CRM" ? "a classic CRM" : p.name} if…</h3>
            <ul className="pg-checks">{p.pickThem.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div className="pg-card cmp-pick dark" data-us="" data-lift="">
            <h3 className="headline pg-h3">Pick {PRODUCT_NAME} if…</h3>
            <ul className="pg-checks">{p.pickSupa.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <div className="pg-split cmp-both">
          <h3 className="headline pg-h3">Can I use {PRODUCT_NAME} and {p.name === "A classic CRM" ? "a classic CRM" : p.name} together?</h3>
          <div>
            {p.both.map((x) => <p key={x} className="pg-body">{x}</p>)}
            {p.sources ? (
              <p className="pg-body">
                Every {p.name} fact here was read on {p.name}&apos;s own pages on {longDate(p.checked!)}:{" "}
                {p.sources.map((s, i) => (
                  <span key={s.url}>
                    {i ? ", " : ""}
                    <a href={s.url} className="pg-a" rel="noopener">{s.label}</a>
                  </span>
                ))}
                .
              </p>
            ) : null}
          </div>
        </div>
        {p.faq?.length ? (
          <details className="ch-guide-more">
            <summary>Questions about {p.name}<i aria-hidden="true">+</i></summary>
            <dl className="ch-faq">
              {p.faq.map((f) => (
                <div key={f.q}>
                  <dt>{f.q}</dt>
                  <dd>{f.a}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}
      </Container>
    </section>
  );
}

export default function Compare() {
  const { page, hub } = COMPARE_PAGE;
  return (
    <SeoPage
      page={page}
      article
      h1={hub.h1}
      accent={hub.accent}
      pill={{ b: "Compare", span: "An honest table" }}
      updated={updatedLine(page.updated)}
      tldr={hub.tldr}
      answer={hub.answer}
      after={
        <div className="pg-actions">
          <InstallButton className="h-12 px-5" />
          <a href="#glance" className="pg-a">See the table</a>
        </div>
      }
      picture={<VsPicture other="Another CRM" person={CAST.lena} kind="app" />}
      faq={w.faq}
      close={{ who: CAST.maya.who, channels: ringOf(CAST.maya) }}
    >
      <section id="glance" className="band-y">
        <Container>
          <Head title={hub.glanceTitle} line="One line each. Every cell is said at length in that CRM's part below." />
          <ScrollReveal className="cmp-glance-wrap">
            <table className="cmp-glance">
              <thead>
                <tr>
                  <td />
                  {GLANCE.cols.map((c, i) => (
                    <th key={c} scope="col" data-us={i === 0 ? "" : undefined}>
                      {i === 0 ? c : <a href={`#${PARTS[i === GLANCE.cols.length - 1 ? 0 : i]!.id}`}>{c}</a>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GLANCE.rows.map((r) => (
                  <tr key={r.what}>
                    <th scope="row">{r.what}</th>
                    {r.cells.map((c, i) => <td key={GLANCE.cols[i]} data-us={i === 0 ? "" : undefined}>{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollReveal>
          <nav className="cmp-jump" aria-label="Each CRM, at length">
            {PARTS.map((p) => <a key={p.id} href={`#${p.id}`} className="pg-a">{PRODUCT_NAME} vs {p.name === "A classic CRM" ? "a classic CRM" : p.name}</a>)}
          </nav>
        </Container>
      </section>

      {PARTS.map((p, i) => <PartOf key={p.id} p={p} wash={i % 2 === 0} />)}

      <section className="band-y">
        <Container>
          <p className="pg-body t-lead">
            See <a href={CHANNELS_PAGE.path} className="pg-a">the channels {PRODUCT_NAME} listens to today</a>, or <a href={channelPath(IMPORT_PAGE.slug)} className="pg-a">import your contacts from another CRM</a>.
          </p>
        </Container>
      </section>
    </SeoPage>
  );
}
