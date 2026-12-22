/**
 * THE REPORT OF A LIST: what the list is made of, on one screen. A block with no data is not drawn; most figures open
 * the people they count.
 */
import type { CSSProperties } from "react";
import Link from "next/link";
import { listsHref, UNFILTERED } from "@gtmsync/core/view/lists";
import type { ListsQuery, OpenList } from "@gtmsync/core/view/lists";
import type { Fresh, Known, ListReport } from "@gtmsync/core/view/list-report";
import { count, n } from "@gtmsync/core/view/words";
import { AUDIT_WORDS, EMAIL_CHECK, facetWords, FRESH_WORDS, GROUP_WORDS, KNOWN_WORDS, themeWords } from "@/lib/list-words";

/** A share as it is read: whole percent, never "0%" for somebody. */
const pct = (part: number, of: number) => (of ? `${part > 0 && part * 200 < of ? "<1" : Math.round((100 * part) / of)}%` : "0%");

function Block({ title, note, wide, children }: { title: string; note?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className="rp-block" data-wide={wide ? "" : undefined}>
      <header><h2>{title}</h2>{note && <p>{note}</p>}</header>
      {children}
    </section>
  );
}

function Bars({ rows, of }: { rows: { key: string; label: string; n: number; href: string; tone?: "go" | "hold" }[]; /** What a share is of. */ of: number }) {
  return (
    <ul className="rp-bars">
      {rows.map((r) => (
        <li key={r.key}>
          <Link href={r.href} scroll={false} data-tone={r.tone}>
            <i style={{ width: pct(r.n, of) }} />
            <span>{r.label}</span>
            <b>{n(r.n)}</b>
            <em>{pct(r.n, of)}</em>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const QUALITY_WORDS: Record<string, string> = { "4": "80 to 100", "3": "60 to 79", "2": "40 to 59", "1": "20 to 39", "0": "Under 20" };

/** The same bars with nobody to open. */
function Figures({ rows, of }: { rows: { key: string; label: string; n: number }[]; of: number }) {
  return (
    <ul className="rp-bars">
      {rows.map((r) => (
        <li key={r.key}><span><i style={{ width: pct(r.n, of) }} /><span>{r.label}</span><b>{n(r.n)}</b><em>{pct(r.n, of)}</em></span></li>
      ))}
    </ul>
  );
}

export function Report({ q, open, report }: { q: ListsQuery; open: OpenList; report: ListReport }) {
  /** The people of this list under these filters alone. */
  const to = (patch: Partial<ListsQuery>) => listsHref(q, { ...UNFILTERED, report: false, sort: null, row: null, show: report.show, ...patch });
  const who = report.show === "ready" ? "ready to write to" : "on the list";
  const persona = (id: string) => facetWords("persona", id, open.names);
  const judged = report.audit.reduce((a, x) => a + x.n, 0);
  const matrix = report.matrix;
  const most = Math.max(1, ...(matrix?.rows.flatMap((r) => r.cells) ?? []));
  const rest = matrix?.rows.some((r) => r.rest) ?? false;
  const empty = !matrix && !report.groups.length && !report.email.length && !report.fresh.length && !report.known.length && !judged && !report.sources.length && !report.themes.length && !report.quality.length && !report.reasons.length;
  if (empty) return <p className="rp-empty">Nothing to report yet: these people carry no persona, group, email check, date or source.</p>;
  return (
    <div className="rp">
      <p className="rp-lead">{count(report.people, "person", "people")} {who}. Most figures open their people.</p>
      {matrix && (
        <Block title="Persona by country" note={`People ${who}`} wide>
          <div className="rp-scroll">
            <table className="rp-matrix">
              <thead>
                <tr><th scope="col">Persona</th>{matrix.countries.map((c) => <th key={c} scope="col">{facetWords("country", c, open.names)}</th>)}{rest && <th scope="col">Elsewhere</th>}<th scope="col">All</th></tr>
              </thead>
              <tbody>
                {matrix.rows.map((r) => (
                  <tr key={r.persona}>
                    <th scope="row">{persona(r.persona)}</th>
                    {r.cells.map((cell, i) => (
                      <td key={matrix.countries[i]}>
                        {cell ? <Link href={to({ persona: r.persona, country: matrix.countries[i]! })} scroll={false} style={{ "--share": `${Math.round(8 + (62 * cell) / most)}%` } as CSSProperties}>{n(cell)}</Link> : <span>0</span>}
                      </td>
                    ))}
                    {rest && <td><span>{n(r.rest)}</span></td>}
                    <td data-total=""><Link href={to({ persona: r.persona })} scroll={false}>{n(r.total)}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}
      {report.groups.length > 0 && (
        <Block title="Groups" note={`People ${who}`} wide>
          <ul className="rp-groups">
            {report.groups.map((g) => (
              <li key={g.value}>
                <Link href={to({ group: g.value })} scroll={false}>
                  <b>Group {g.value}</b>
                  <strong>{n(g.n)}</strong>
                  <span>{GROUP_WORDS[g.value] ?? "Group of the list"}</span>
                  <i>{[g.verified === g.n ? "all with a verified email" : `${n(g.verified)} with a verified email`, g.words === g.n ? "all with their own words" : `${n(g.words)} with their own words`].join(", ")}</i>
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {report.email.length > 0 && (
        <Block title="Email" note={`Of ${n(report.people)} ${who}`}>
          <Bars of={report.people} rows={report.email.map((x) => ({ key: x.value, label: EMAIL_CHECK[x.value] ?? x.value, n: x.n, href: to({ email: x.value }), tone: x.value === "verified" ? "go" : x.value === "unsure" ? "hold" : undefined }))} />
        </Block>
      )}
      {report.fresh.length > 0 && (
        <Block title="How fresh their words are" note={`Of ${n(report.people)} ${who}`}>
          <Bars of={report.people} rows={report.fresh.map((x) => ({ key: x.value, label: FRESH_WORDS[x.value as Fresh], n: x.n, href: to({ fresh: x.value }) }))} />
        </Block>
      )}
      {report.known.length > 0 && (
        <Block title="How good is this data" note={`Known of ${n(report.people)} ${who}`}>
          <Bars of={report.people} rows={report.known.map((x) => ({ key: x.value, label: KNOWN_WORDS[x.value as Known], n: x.n, href: to({ has: x.value }) }))} />
        </Block>
      )}
      {judged > 0 && (
        <Block title="What the second reader said" note={`Of ${n(judged)} judged`}>
          <Bars of={judged} rows={report.audit.map((x) => ({ key: x.value, label: AUDIT_WORDS[x.value] ?? x.value, n: x.n, href: to({ show: "all", audit: x.value }), tone: x.value === "RIGHT" ? "go" : "hold" }))} />
        </Block>
      )}
      {report.sources.length > 0 && (
        <Block title="Where they were found" note="Kept: not set aside. Of those kept: with an email, confirmed by the second reader" wide>
          <div className="rp-scroll">
            <table className="rp-sources">
              <thead><tr><th scope="col">Found from</th><th scope="col">Read</th><th scope="col">Kept</th><th scope="col">With email</th><th scope="col">Right</th></tr></thead>
              <tbody>
                {report.sources.map((s) => (
                  <tr key={s.value}>
                    <th scope="row"><Link href={to({ show: "all", source: s.value })} scroll={false}>{s.value}</Link></th>
                    <td>{n(s.read)}</td>
                    <td>{n(s.kept)}<i>{pct(s.kept, s.read)}</i></td>
                    <td>{n(s.email)}<i>{pct(s.email, s.kept)}</i></td>
                    <td>{n(s.right)}<i>{pct(s.right, s.kept)}</i></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}
      {(report.quality.length > 0 || report.missing.length > 0) && (
        <Block title="Data quality, 0 to 100" note={`Of ${n(report.people)} ${who}`}>
          {report.quality.length > 0 && <Figures of={report.people} rows={report.quality.map((x) => ({ key: x.value, label: QUALITY_WORDS[x.value]!, n: x.n }))} />}
          {report.missing.length > 0 && <><h3>Most often missing</h3><Figures of={report.people} rows={report.missing.map((x) => ({ key: x.value, label: x.value, n: x.n }))} /></>}
        </Block>
      )}
      {report.reasons.length > 0 && (
        <Block title="Why people were set aside" note="Over everybody read">
          <Bars of={report.reasons.reduce((a, x) => a + x.n, 0)} rows={report.reasons.map((x) => ({ key: x.value, label: x.value || "No reason given", n: x.n, href: to({ show: "aside", reason: x.value }), tone: "hold" }))} />
        </Block>
      )}
      {report.themes.length > 0 && (
        <Block title="What they care about" note={`Themes in their words, ${who}`} wide>
          <div className="rp-themes">
            {report.themes.map((t) => (
              <div key={t.persona}>
                <h3>{persona(t.persona)} <span>{count(t.people, "person", "people")} with themes</span></h3>
                <Bars of={t.people} rows={t.top.map((x) => ({ key: x.value, label: themeWords(x.value), n: x.n, href: to({ persona: t.persona, theme: x.value }) }))} />
              </div>
            ))}
          </div>
        </Block>
      )}
    </div>
  );
}
