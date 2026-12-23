import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Download, ListChecks, Play, Search, X } from "lucide-react";
import { emailGate, FILTERS, LISTS_PAGE, listsHref, SORTS, UNFILTERED } from "@gtmsync/core/view/lists";
import type { Facet, ListCounts, ListLine, ListMember, ListShow, ListStep, ListsQuery, ListsView, OpenList } from "@gtmsync/core/view/lists";
import { count, dayWords, n } from "@gtmsync/core/view/words";
import { FACT_KEYS, UNKNOWN } from "@gtmsync/core/view/facts";
import { agoShort } from "@gtmsync/core/web/page";
import { countryWords, EMAIL_CHECK, facetWords, FILTER_TITLES, filterWords, sizeWords, SORT_WORDS } from "@/lib/list-words";
import { OpenLink } from "./open";
import { ListFilters } from "./list-filters";
import { Report } from "./report";
import { Work } from "./work";
import { Empty } from "../shell";
import { Avatar } from "../ui/avatar";
import { buttonVariants } from "../ui/button";
import { cn } from "@/lib/utils";
import { Segment, Segments } from "../ui/segment";

/** People, the lists beside them, and the personas lists are written to. */
export function PeopleTabs({ on }: { on: "people" | "lists" | "personas" }) {
  return (
    <div className="toolbar">
      <Segments label="People, lists or personas">
        <Segment href="/people" on={on === "people"}>Everyone</Segment>
        <Segment href="/people/lists" on={on === "lists"}>Lists</Segment>
        <Segment href="/people/personas" on={on === "personas"}>Personas</Segment>
      </Segments>
    </div>
  );
}

const COLUMNS: [keyof ListCounts, string][] = [["people", "People"], ["ready", "To write"], ["emailed", "Emailed"], ["replied", "Replied"], ["interested", "Interested"], ["met", "Met"], ["signedUp", "Signed up"], ["paying", "Paying"]];
/** What share of the emailed: once enough were written to for a share to mean something. */
const share = (part: number, of: number) => (of >= 50 && part ? `${((100 * part) / of).toFixed(1)}%` : null);

function Results({ label, first, omit, rows }: { label: string; first: string; /** A column said elsewhere on the page. */ omit?: keyof ListCounts; rows: { key: string; href: string; on?: boolean; name: string; sub?: string | null; counts: ListCounts }[] }) {
  // A count that is zero on every row says nothing: no column for it.
  const columns = COLUMNS.filter(([k]) => k === "people" || (k !== omit && rows.some((r) => r.counts[k])));
  return (
    <div className="lst-wrap">
      <table className="lst" aria-label={label}>
        <thead><tr><th scope="col">{first}</th>{columns.map(([k, title]) => <th key={k} scope="col">{title}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-current={r.on ? "" : undefined}>
              <th scope="row"><Link href={r.href} scroll={false} aria-current={r.on ? "true" : undefined}>{r.name}</Link>{r.sub && <i>{r.sub}</i>}</th>
              {columns.map(([k]) => <td key={k} data-zero={r.counts[k] === 0 ? "" : undefined}>{n(r.counts[k])}{k === "replied" && share(r.counts.replied, r.counts.emailed) && <i>{share(r.counts.replied, r.counts.emailed)}</i>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Part = "ready" | "written" | "aside" | "known";
const BAR: { key: Part; words: string }[] = [{ key: "ready", words: "Ready" }, { key: "written", words: "Written to" }, { key: "aside", words: "Set aside" }, { key: "known", words: "Already yours" }];

/** How a list's people divide, as one bar. */
const parts = (c: ListCounts): Record<Part, number> => ({ ready: c.ready, written: c.emailed, aside: c.aside, known: Math.max(0, c.people - c.ready - c.emailed - c.aside) });

function ListRowLine({ l, v }: { l: ListLine; v: ListsView }) {
  const c = l.counts;
  const by = parts(c);
  const href = listsHref(v.query, { list: l.id, show: null });
  const rate = (part: number) => (c.emailed ? <>{n(part)}<i>of {n(c.emailed)}{share(part, c.emailed) ? ` · ${share(part, c.emailed)}` : ""}</i></> : <span aria-label="Nobody written to yet">–</span>);
  const figures: [string, React.ReactNode, string?][] = [["People read", n(c.people)], ["Ready", n(c.ready), "go"], ["Set aside", n(c.aside), "hold"], ["Written to", n(c.emailed)], ["Answered", rate(c.replied)], ["Interested", rate(c.interested)]];
  const after = [c.met && `${n(c.met)} met`, c.signedUp && `${n(c.signedUp)} signed up`, c.paying && `${n(c.paying)} paying`, c.bounced && `${n(c.bounced)} bounced`].filter(Boolean);
  const added = l.added && `last added ${dayWords(new Date(l.added), new Date(v.at), v.timezone)}`;
  return (
    <li className="lx-row">
      <div className="lx-name">
        <h3><Link href={href}>{l.name}</Link></h3>
        <p>{[l.campaign ? `Campaign${l.status ? `, ${l.status}` : ""}` : null, added, ...after].filter(Boolean).join(" · ")}</p>
      </div>
      {c.waiting > 0 && <Link className="lx-waiting" href={listsHref(v.query, { list: l.id, show: "waiting" })}>{count(c.waiting, "person waits", "people wait")} for us</Link>}
      <dl className="lx-figs">
        {figures.map(([title, value, tone]) => <div key={title} data-tone={tone}><dt>{title}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="lx-bar" role="img" aria-label={BAR.map((b) => `${b.words}: ${n(by[b.key])}`).join(", ")}>
        {BAR.map((b) => by[b.key] > 0 && <i key={b.key} data-part={b.key} style={{ flexGrow: by[b.key] }} />)}
      </div>
    </li>
  );
}

/** Every list, the user's own first and then the campaigns, with what came of each. */
export function ListsTable({ v }: { v: ListsView }) {
  if (!v.lists.length) return <Empty icon={ListChecks} title="No list yet">Give your AI a list of people to write to later, or connect your email campaigns.</Empty>;
  const groups = [{ title: "Your lists", lines: v.lists.filter((l) => !l.campaign) }, { title: "Campaigns", lines: v.lists.filter((l) => l.campaign) }].filter((g) => g.lines.length);
  const shown = BAR.filter((b) => v.lists.some((l) => parts(l.counts)[b.key] > 0));
  return (
    <div className="lx">
      <ul className="lx-legend" aria-hidden="true">{shown.map((b) => <li key={b.key} data-part={b.key}>{b.words}</li>)}</ul>
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <h2>{g.title}</h2>
          <ul>{g.lines.map((l) => <ListRowLine key={l.id} l={l} v={v} />)}</ul>
        </section>
      ))}
    </div>
  );
}

/** One email of a campaign: what it says, each version of it, and how many answered it. */
function Step({ s }: { s: ListStep }) {
  const first = s.variants[0];
  return (
    <details className="lst-step">
      <summary><b>Email {s.n}</b><span>{first?.subject || (s.n > 1 ? "Same thread" : "No subject")}</span><i>{[s.variants.length > 1 ? `${s.variants.length} versions` : null, s.replies ? count(s.replies, "reply", "replies") : null].filter(Boolean).join(" · ")}</i></summary>
      {s.variants.map((x, i) => <p key={i}>{s.variants.length > 1 && <b>Version {i + 1}{x.subject ? `: ${x.subject}` : ""}</b>}{x.body}</p>)}
    </details>
  );
}

/** A row's written email in a word; nothing when none is. */
function Written({ d }: { d: ListMember["data"] }) {
  const gate = emailGate(d);
  return gate && <span className="verdict" data-tone={gate === "safe" ? "go" : "hold"}>{gate === "safe" ? "Email written" : gate === "other" ? "Email written, another company" : "Email written, not proven"}</span>;
}

/** The reasons shown before the rest is asked for. */
const REASONS = 5;

function Reasons({ q, reasons }: { q: ListsQuery; reasons: OpenList["sieve"]["reasons"] }) {
  const most = Math.max(1, ...reasons.map((r) => r.n));
  const line = (r: OpenList["sieve"]["reasons"][number]) => {
    const on = q.reason === r.value;
    return (
      <li key={r.value}>
        <Link href={listsHref(q, on ? { reason: null } : { ...UNFILTERED, show: "aside", reason: r.value })} scroll={false} aria-current={on ? "true" : undefined}>
          <span>{r.value || "No reason given"}</span><b>{n(r.n)}</b>
          <i style={{ width: `${(100 * r.n) / most}%` }} />
        </Link>
      </li>
    );
  };
  // A reason written for one person only is read on their sheet, not in a list of a hundred.
  const rest = reasons.slice(REASONS).filter((r) => r.n > 1 || r.value === q.reason);
  const single = reasons.slice(REASONS).length - rest.length;
  return (
    <>
      <ul className="sieve-reasons">{reasons.slice(0, REASONS).map(line)}</ul>
      {reasons.length > REASONS && (
        <details className="sieve-rest" open={rest.some((r) => r.value === q.reason) || undefined}>
          <summary><span>All {n(reasons.length)} reasons</span><span>Fewer reasons</span></summary>
          <ul className="sieve-reasons">{rest.map(line)}</ul>
          {single > 0 && <p className="sieve-single">{count(single, "more reason", "more reasons")}, each given to one person.</p>}
        </details>
      )}
    </>
  );
}

/** The facets the sieve divides those ready by. */
const SPLIT = ["persona", "country", "group", "channel"] as const;
/** More values than this are picked from the menu, not from a wall of chips. */
const CHIPS = 6;

/**
 * THE SIEVE of a list of the user's: everybody read, who was set aside and why, and how those ready divide. Every count
 * is a filter. The figures add up: read = set aside + already yours + written to + ready.
 */
function Sieve({ q, open }: { q: ListsQuery; open: OpenList }) {
  const s = open.sieve;
  // Nobody without a persona is a persona.
  const ready = { ...s.split, persona: s.split.persona.filter((o) => o.value) };
  const split = SPLIT.filter((k) => ready[k].some((o) => o.value) && ready[k].length <= CHIPS);
  const also = [s.known ? { n: s.known, words: "already your people", show: "known" as const } : null, s.written ? { n: s.written, words: "already written to", show: "emailed" as const } : null].filter((x) => x !== null);
  return (
    <section className="sieve" aria-label="How this list was screened">
      <div className="sieve-figures">
        <Link href={listsHref(q, { ...UNFILTERED, show: "all" })} scroll={false}><b>{n(s.read)}</b><span>people read</span></Link>
        <ChevronRight aria-hidden="true" />
        <Link href={listsHref(q, { ...UNFILTERED, show: "aside" })} scroll={false} data-tone="hold"><b>{n(s.aside)}</b><span>set aside</span></Link>
        <ChevronRight aria-hidden="true" />
        <Link href={listsHref(q, { ...UNFILTERED, show: "ready" })} scroll={false} data-tone="go"><b>{n(s.ready)}</b><span>ready to write to</span></Link>
        {also.length > 0 && <p>{also.map((x) => <Link key={x.show} className="link" href={listsHref(q, { ...UNFILTERED, show: x.show })} scroll={false}>{n(x.n)} {x.words}</Link>)}</p>}
      </div>
      {(open.emails.written > 0 || open.emails.safeAddress > 0) && (
        <p className="sieve-emails">
          <span>Of those ready:</span>
          <span><b>{n(open.emails.safeAddress)}</b> with a safe email</span>
          <span><b>{n(open.emails.written)}</b> with an email written (<Link className="link" href={listsHref(q, { ...UNFILTERED, show: "ready", written: "safe" })} scroll={false}>{n(open.emails.safeWritten)} safe to send</Link>)</span>
          <span><b>{n(open.emails.linkedinOnly)}</b> LinkedIn only</span>
          {open.line.counts.waiting > 0 && <Link className="link" href={listsHref(q, { ...UNFILTERED, show: "waiting" })} scroll={false}>{count(open.line.counts.waiting, "person waits", "people wait")} for us</Link>}
        </p>
      )}
      {(s.reasons.length > 0 || split.length > 0) && (
        <>
        {/* On a phone the two halves are asked for, so the people come first: a checkbox, no script. */}
        <input type="checkbox" id="sieve-more" className="sieve-toggle sr-only" />
        <label htmlFor="sieve-more" className="sieve-ask">{[s.reasons.length ? "Why set aside" : null, split.length ? "who is ready" : null].filter(Boolean).join(" and ")}<ChevronDown aria-hidden="true" /></label>
        <div className="sieve-body" data-one={!s.reasons.length || !split.length ? "" : undefined}>
          {s.reasons.length > 0 && (
            <div>
              <h2>Why set aside</h2>
              <Reasons q={q} reasons={s.reasons} />
            </div>
          )}
          {split.length > 0 && (
            <div>
              <h2>Who is ready</h2>
              <dl className="sieve-split">
                {split.map((k) => (
                  <div key={k}>
                    <dt>{FILTER_TITLES[k]}</dt>
                    <dd>
                      {ready[k].map((o) => {
                        const on = q[k] === o.value;
                        return <Link key={o.value} href={listsHref(q, on ? { [k]: null } : { show: "ready", reason: null, [k]: o.value })} scroll={false} aria-current={on ? "true" : undefined}>{facetWords(k, o.value, open.names)}<b>{n(o.n)}</b></Link>;
                      })}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
        </>
      )}
    </section>
  );
}

const SHOW_WORDS: [ListShow, string][] = [["waiting", "Waiting for us"], ["ready", "Ready"], ["aside", "Set aside"], ["emailed", "Written to"], ["replied", "Answered"], ["interested", "Interested"], ["bounced", "Bounced"], ["all", "Everybody"]];

/** The verdict a row wears: waiting for us, set aside, its group when ready, else where it stands. */
export function Verdict({ m }: { m: ListMember }) {
  if (m.data.owes === "us") return <span className="verdict" data-tone="hold">Waiting for us</span>;
  if (m.standing === "skipped") return <span className="verdict" data-tone="hold">Set aside</span>;
  if (m.standing === "ready") return m.data.group ? <span className="verdict" data-tone={m.data.group === "A" ? "go" : undefined}>Ready · {m.data.group}</span> : <span className="verdict">Ready</span>;
  return <span className="verdict" data-tone={m.standing === "interested" || m.standing === "replied" ? "go" : undefined}>{m.state}</span>;
}

/** The chips of the filters chosen, each with the address without it. */
function chipsOf(q: ListsQuery, names: Record<string, string>) {
  const chips = FILTERS.flatMap((k) => (q[k] === null ? [] : [{ words: k === "reason" ? filterWords(k, q[k]!, names) : `${FILTER_TITLES[k]}: ${filterWords(k, q[k]!, names)}`, href: listsHref(q, { [k]: null }) }]));
  if (q.q) chips.push({ words: `Find: ${q.q}`, href: listsHref(q, { q: "" }) });
  return chips;
}

/** One list open: its people, its report, or one of its people at a time. `busy`: a person's history is open over it. */
export function ListOpen({ v, open, busy }: { v: ListsView; open: OpenList; busy: boolean }) {
  const q = v.query;
  if (q.work) return <Work q={q} open={open} chosen={[SHOW_WORDS.find(([k]) => k === open.show)![1], ...chipsOf(q, open.names).map((c) => c.words)]} busy={busy} now={new Date(v.at)} timezone={v.timezone} />;
  return (
    <div className="lst-open">
      <header className="lst-head">
        <Link href="/people/lists"><ChevronLeft aria-hidden="true" />All lists</Link>
        <h1>{open.line.name}</h1>
        <p>{open.line.campaign ? `Email campaign${open.line.status ? `, ${open.line.status}` : ""}` : "Your list"}</p>
        <Segments label="People or report">
          <Segment href={listsHref(q, { report: false, row: null })} on={!q.report}>People</Segment>
          <Segment href={listsHref(q, { report: true, row: null })} on={q.report}>Report</Segment>
        </Segments>
      </header>
      {open.report ? <Report q={q} open={open} report={open.report} /> : <ListPeople v={v} open={open} />}
    </div>
  );
}

/** The menus of the filters, the first held in view: the closed facts, then what a row's research left. */
const MENUS = [...FACT_KEYS, "source", "channel", "audit", "email", "written", "site_fit", "site_state"] as const;
/** How many menus stand in view; the rest wait behind "More filters". */
const PRIMARY = 4;
const FACT_MENU = new Set<string>(FACT_KEYS);
/** The missing fields named in the summary. */
const MISSING = 6;

/** How full the records of a list are, and what they most often lack. */
function Fill({ fill }: { fill: NonNullable<OpenList["fill"]> }) {
  const pct = (k: number) => `${Math.floor((100 * k) / fill.rows)}%`;
  return (
    <section className="lst-fill" aria-label="How complete the records are">
      {fill.full !== null && (
        <p className="lst-fill-full">
          <b>{pct(fill.full)}</b>
          <span>{n(fill.full)} of {n(fill.rows)} records are full</span>
          <i aria-hidden="true"><i style={{ width: pct(fill.full) }} /></i>
        </p>
      )}
      {fill.missing.length > 0 && (
        <p className="lst-fill-missing">
          <span>Missing most</span>
          {fill.missing.slice(0, MISSING).map((m) => <span key={m.label}>{m.label}<b>{m.n === fill.rows ? "all" : m.n < fill.rows / 100 ? n(m.n) : pct(m.n)}</b></span>)}
        </p>
      )}
    </section>
  );
}

/** The facts worth a glance on a person's line: heat and signal, sector, team, country, how to reach them, how full. */
function Tags({ m }: { m: ListMember }) {
  const d = m.data;
  const known = (v: string | number | undefined) => (v === undefined || v === UNKNOWN ? null : String(v));
  const team = known(d.team);
  const signal = d.signal === "None found" ? null : known(d.signal);
  const tags: [string, string | null, string?][] = [
    ["heat", known(d.heat), d.heat === "Hot, 14 days" ? "go" : d.heat === "Warm, 60 days" ? "hold" : undefined],
    ["signal", signal],
    ["sector", known(d.sector)],
    ["team", team && (team === "Alone" ? "Works alone" : `${team} people`)],
    ["country", m.country && countryWords(m.country)],
    ["reach", known(d.reach)],
    ["complete", d.complete === undefined ? null : `${d.complete}% full`],
  ];
  return <span className="lst-tags">{tags.map(([key, text, tone]) => text && <span key={key} data-tone={tone}>{text}</span>)}</span>;
}
/** A row from a list whose records are filled with facts: its line says them. */
const tagged = (m: ListMember) => [m.data.heat, m.data.sector, m.data.team, m.data.reach, m.data.complete].some((v) => v !== undefined);

/** How it was screened, its emails and results, and its people a page at a time. */
function ListPeople({ v, open }: { v: ListsView; open: OpenList }) {
  const q = v.query;
  const c = open.line.counts;
  const now = new Date(v.at);
  const answerDay = (iso: string) => (Number.isNaN(Date.parse(iso)) ? iso : dayWords(new Date(iso), now, v.timezone));
  const has: Record<ListShow, boolean> = { waiting: c.waiting > 0, ready: open.sieve.ready > 0, aside: open.sieve.aside > 0, emailed: c.emailed > 0, replied: c.replied > 0, interested: c.interested > 0, bounced: c.bounced > 0, known: open.sieve.known > 0, all: true };
  const select = (facet: string, title: string, value: string, all: string, allHref: string, choices: { value: string; label: string; href: string }[]) => ({ facet, title, value, choices: [{ value: "", label: all, href: allHref }, ...choices] });
  const held = new Set(open.held);
  const menus = MENUS
    // A list that holds nothing for a filter is not asked about it; nor one with no email written about its emails.
    .filter((k) => q[k] !== null || (FACT_MENU.has(k) ? held.has(k) : open.options[k].some((o) => o.value && !(k === "written" && o.value === "none"))))
    .map((k) => {
      const picked = q[k];
      const options = picked !== null && !open.options[k].some((o) => o.value === picked) ? [...open.options[k], { value: picked, n: 0 }] : open.options[k];
      return select(k, FILTER_TITLES[k], picked === null ? "" : picked || "-", "All", listsHref(q, { [k]: null }), options.map((o) => ({ value: o.value || "-", label: `${facetWords(k, o.value, open.names)} (${n(o.n)})`, href: listsHref(q, { [k]: o.value }) })));
    });
  const sorts = SORTS.filter((s) => s !== "heat" || q.sort === s || held.has("heat") || held.has("complete"));
  const filters = menus.slice(0, PRIMARY);
  if (open.found > 1) filters.push(select("sort", "Sort", q.sort ?? "", "Usual order", listsHref(q, { sort: null }), sorts.map((s) => ({ value: s, label: SORT_WORDS[s], href: listsHref(q, { sort: s }) }))));
  // Those whose website says no are read with the site's reason, not the list's.
  const wrongSite = q.site_fit === "wrong";
  const whyOf = (r: ListMember) => (wrongSite ? r.data.site_fit_why : r.standing === "skipped" ? r.data.aside : r.data.why);
  // A column nobody on the page fills says nothing: a list from before these facts keeps a short table.
  const answered = open.rows.some((r) => r.data.answer);
  const tags = open.rows.some(tagged);
  const col = {
    company: open.rows.some((r) => r.company || r.data.size !== undefined),
    persona: open.rows.some((r) => r.persona),
    country: !tags && open.rows.some((r) => r.country),
    why: open.rows.some(whyOf),
    words: answered || open.rows.some((r) => r.data.quote),
    email: open.rows.some((r) => r.data.email_check),
  };
  // By persona: only those somebody was written to, and no line for those without one.
  const sent = open.personas.flatMap((x) => (x.persona && x.counts.emailed ? [{ key: x.persona, href: listsHref(q, { persona: q.persona === x.persona ? null : x.persona }), on: q.persona === x.persona, name: facetWords("persona", x.persona, open.names), counts: x.counts }] : []));
  const results = sent.length > 0 && <Results label="Results by persona" first="Persona" omit="ready" rows={sent} />;
  const chips = chipsOf(q, open.names);
  const from = (Math.min(q.page, open.pages) - 1) * LISTS_PAGE;
  return (
    <>
      {open.fill && <Fill fill={open.fill} />}
      {!open.line.campaign && <Sieve q={q} open={open} />}
      {open.line.campaign && results}
      {open.steps.length > 0 && (
        <section className="lst-steps" aria-label="The emails">
          {open.steps.map((s) => <Step key={s.n} s={s} />)}
          {open.mailboxes.length > 0 && (
            <details className="lst-step">
              <summary><b>Sent from</b><span>{count(open.mailboxes.length, "address", "addresses")}</span></summary>
              <ul>{open.mailboxes.map((m) => <li key={m.mailbox}><b>{m.mailbox}</b>{`${n(m.emailed)} people, ${count(m.replied, "reply", "replies")}, ${n(m.bounced)} bounced`}</li>)}</ul>
            </details>
          )}
        </section>
      )}
      <div className="toolbar lst-bar">
        <Segments label="Where they are">
          {SHOW_WORDS.filter(([k]) => has[k] || open.show === k).map(([k, title]) => <Segment key={k} href={listsHref(q, { show: k, reason: null })} on={open.show === k}>{title}</Segment>)}
        </Segments>
        {menus.length > 0 || filters.length > 0 ? <ListFilters filters={filters} more={menus.slice(PRIMARY)} /> : null}
        <form method="get" action="/people/lists" role="search" className="find">
          <Search aria-hidden="true" />
          <input type="hidden" name="list" value={open.line.id} />
          <input type="hidden" name="show" value={open.show} />
          {q.sort && <input type="hidden" name="sort" value={q.sort} />}
          {FILTERS.map((k) => q[k] !== null && <input key={k} type="hidden" name={k} value={q[k]!} />)}
          <input name="q" type="search" defaultValue={q.q} key={q.q} placeholder="Find on this list" aria-label="Find on this list by name, company, headline or words" autoComplete="off" spellCheck={false} />
        </form>
      </div>
      <div className="lst-count">
        <span>{count(open.found, "person", "people")}</span>
        {chips.map((x) => <Link key={x.words} className="lst-chip" href={x.href} scroll={false} aria-label={`Remove filter ${x.words}`}>{x.words}<X aria-hidden="true" /></Link>)}
        {chips.length > 1 && <Link className="link" href={listsHref(q, UNFILTERED)} scroll={false}>Clear all</Link>}
        {open.found > 0 && <Link className={cn(buttonVariants({ size: "sm" }), "lst-work")} href={listsHref(q, { work: true })} title="One person at a time, with the filters chosen"><Play aria-hidden="true" />Work through them</Link>}
        {open.found > 0 && <a className="tool-btn lst-export" href={listsHref(q, { row: null, show: open.show }).replace("/people/lists", "/view/lists.csv")} download title="Everybody shown, every page, as a file a spreadsheet opens"><Download aria-hidden="true" /><span>Export</span></a>}
      </div>
      {open.rows.length ? (
        <div className="lst-wrap lst-rows">
          <table className="lst-people" aria-label="People on this list">
            <thead>
              <tr>
                <th scope="col" data-col="person">Person</th>
                {col.company && <th scope="col" data-col="company">Company</th>}
                {col.persona && <th scope="col" data-col="persona">Persona</th>}
                {col.country && <th scope="col" data-col="country">Country</th>}
                {col.why && <th scope="col" data-col="why">{wrongSite ? "Why the site says no" : open.show === "aside" ? "Why set aside" : "Why"}</th>}
                {col.words && <th scope="col" data-col={answered ? "answer" : "words"}>{answered ? "Their answer" : "Their words"}</th>}
                {col.email && <th scope="col" data-col="email">Email</th>}
                <th scope="col" data-col="state">State</th>
              </tr>
            </thead>
            <tbody>
              {open.rows.map((r) => {
                const name = r.name ?? r.email ?? "No name";
                const why = whyOf(r);
                const check = r.data.email_check === undefined ? null : String(r.data.email_check);
                const on = q.row === r.id;
                const sorted = q.sort === "fit" && r.data.fit !== undefined ? `Fit ${r.data.fit} of 10` : q.sort === "rank" && r.data.rank !== undefined ? `Rank ${r.data.rank}` : q.sort === "latest" && r.data.quote_day ? String(r.data.quote_day).slice(0, 10) : null;
                return (
                  <tr key={r.id} data-current={on ? "" : undefined}>
                    <th scope="row" data-col="person">
                      <Avatar name={name} size={32} />
                      <span>
                        <OpenLink href={listsHref(q, { row: r.id })} current={on} className="lst-row">{name}</OpenLink>
                        {(r.data.headline ?? r.role ?? (r.name ? r.email : null)) && <i>{r.data.headline ?? r.role ?? r.email}</i>}
                        {tags && <Tags m={r} />}
                        <Written d={r.data} />
                        {r.data.hold ? <span className="today-hold" data-tone="hold"><b>Hold:</b> {r.data.hold}</span> : r.data.owes === "us" && r.data.draft && <span className="verdict" data-tone="go">Reply written</span>}
                      </span>
                    </th>
                    {col.company && <td data-col="company">{r.company}{r.data.size !== undefined && <i>{sizeWords(r.data.size)}</i>}</td>}
                    {col.persona && <td data-col="persona">{r.persona && facetWords("persona", r.persona, open.names)}</td>}
                    {col.country && <td data-col="country">{r.country && facetWords("country", r.country, open.names)}</td>}
                    {col.why && <td data-col="why">{why && <span>{why}</span>}</td>}
                    {col.words && (
                      <td data-col={answered ? "answer" : "words"}>
                        {r.data.answer ? <><q>{r.data.answer}</q>{(r.data.asks || r.data.answer_day) && <i>{[r.data.asks, r.data.answer_day && answerDay(String(r.data.answer_day))].filter(Boolean).join(" · ")}</i>}</> : r.data.quote && <q>{r.data.quote}</q>}
                      </td>
                    )}
                    {col.email && <td data-col="email">{check && <span className="check-mark" data-check={check}>{EMAIL_CHECK[check] ?? check}</span>}</td>}
                    <td data-col="state"><Verdict m={r} />{sorted && <i>{sorted}</i>}{r.at && <i>{agoShort(new Date(r.at), now, v.timezone)}{open.steps.length > 0 && r.step !== null ? ` · ${r.step} of ${open.steps.length}` : ""}</i>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty icon={ListChecks} title="Nobody here."><Link className="link" href={listsHref(q, { ...UNFILTERED, show: "all" })} scroll={false}>Show everybody</Link></Empty>}
      {open.pages > 1 && (
        <nav className="lst-pages" aria-label="Pages">
          {q.page > 1 ? <Link href={listsHref(q, { page: Math.min(q.page, open.pages) - 1 })}><ChevronLeft aria-hidden="true" />Previous</Link> : <span />}
          <span>{n(from + 1)} to {n(from + open.rows.length)} of {n(open.found)}</span>
          {q.page < open.pages ? <Link href={listsHref(q, { page: q.page + 1 })}>Next<ChevronRight aria-hidden="true" /></Link> : <span />}
        </nav>
      )}
      {!open.line.campaign && results && (
        <details className="lst-results">
          <summary>Results by persona<ChevronDown aria-hidden="true" /></summary>
          {results}
        </details>
      )}
    </>
  );
}
