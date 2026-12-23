/**
 * THE CONTACT SHEET: one row of a list, read before writing to them, in the book or not. First what calls for an act
 * (the email written, a hold, their answer, the verdict), then every fact held in sections: who they are, their
 * business, their clients, why now, how to reach them, what is missing; then what happened and the rest. An empty fact
 * draws nothing, and no fact held is left out.
 */
import { Fragment } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Globe, Mail, Phone, TriangleAlert, X } from "lucide-react";
import { draftToCopy, emailGate, listsHref } from "@gtmsync/core/view/lists";
import type { ListData, ListSheet, ListsQuery, OpenList } from "@gtmsync/core/view/lists";
import { themesOf } from "@gtmsync/core/view/list-report";
import { safeHref } from "@gtmsync/core/web/page";
import { dayWords } from "@gtmsync/core/view/words";
import { FACT, FACTS, factLabel, UNKNOWN } from "@gtmsync/core/view/facts";
import type { FactSection } from "@gtmsync/core/view/facts";
import { AUDIT_WORDS, countryWords, EMAIL_CHECK, facetWords, factValueWords, themeWords } from "@/lib/list-words";
import { cn } from "@/lib/utils";
import { Avatar } from "../ui/avatar";
import { buttonVariants } from "../ui/button";
import { Sheet, wideSheet } from "../ui/sheet";
import { CopyButton } from "../copy";
import { OpenLink, PanelKeys, SheetSlot, SheetSkeleton } from "./open";

const out = { target: "_blank", rel: "noreferrer" } as const;
/** A link as a row gave it: a bare domain is an https address. */
const web = (v: string) => safeHref(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
const bare = (v: string) => v.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

function Part({ title, note, children }: { title: string; note?: string | null; children: React.ReactNode }) {
  return (
    <section className="ct-part">
      <h3>{title}{note && <span>{note}</span>}</h3>
      {children}
    </section>
  );
}

/** A message ready to send, to copy; `copy: null` leaves it to be read only. */
export function Draft({ text, copy = text }: { text: string; copy?: string | null }) {
  return (
    <div className="ct-opening">
      <p>{text}</p>
      {copy !== null && <CopyButton text={copy} />}
    </div>
  );
}

export function ContactSheet({ q, open, sheet, now, timezone }: { q: ListsQuery; open: OpenList; sheet: ListSheet; now: Date; timezone: string }) {
  const { member: m, position } = sheet;
  const close = listsHref(q, { row: null });
  const prev = position?.prev ? listsHref(q, position.prev) : null;
  const next = position?.next ? listsHref(q, position.next) : null;
  const icon = buttonVariants({ variant: "ghost", size: "icon-sm" });
  const step = (href: string | null, label: string, Icon: typeof ChevronLeft) =>
    href ? <OpenLink href={href} className={icon} label={label}><Icon aria-hidden="true" /></OpenLink> : <span aria-hidden="true" className={cn(icon, "opacity-30")}><Icon /></span>;
  const name = m?.name ?? m?.email ?? "Nobody";
  return (
    <SheetSlot open skeleton={<SheetSkeleton className={wideSheet} />}>
      <Sheet aria-label={name} className={cn("animate-slide", wideSheet)}>
        <PanelKeys close={close} prev={prev} next={next} />
        <div className="sticky top-0 z-10 flex h-11 items-center gap-0.5 bg-paper/95 px-3 backdrop-blur">
          {position && (
            <>
              {step(prev, "Previous (← or k)", ChevronLeft)}
              {step(next, "Next (→ or j)", ChevronRight)}
              <span className="ml-1 font-mono text-sm text-ink-3 tabular-nums">{position.at} / {position.total}</span>
              <span className="ct-keys"><kbd>j</kbd><kbd>k</kbd> to move</span>
            </>
          )}
          <span className="ml-auto" />
          <OpenLink href={close} className={icon} label="Close (Esc)"><X aria-hidden="true" /></OpenLink>
        </div>
        {m ? <Contact q={q} open={open} sheet={sheet} now={now} timezone={timezone} /> : <div className="px-5 py-4"><h2 className="text-xl font-semibold text-ink">Nobody here</h2><p className="mt-1 text-sm text-ink-2">This link points to no row of this list.</p></div>}
      </Sheet>
    </SheetSlot>
  );
}

/** "Name, title, company, url | …": the people who could buy from them. */
const buyersOf = (text: string) => text.split("|").flatMap((entry) => {
  const parts = entry.split(",").map((x) => x.trim()).filter(Boolean);
  const link = /^(https?:\/\/|(www\.)?linkedin\.com\/)/i.test(parts.at(-1) ?? "") ? parts.pop()! : null;
  const [name, ...rest] = parts;
  if (!name) return [];
  const company = rest.length > 1 ? rest.pop()! : null;
  return [{ name, title: rest.join(", "), company, link }];
});

/** The keys of a site reading the website block says, by whether the site could be read and what it concluded. */
const websiteKeys = (d: ListData): string[] => {
  const keys = d.site_state === "no_answer" || d.site_state === "thin" ? ["site_state"] : ["site_offer", "site_buyers", "site_clients", "site_price", "site_way_in", "site_quote", "site_quote_link", "site_note", ...(d.site_fit === "unclear" && d.site_fit_why ? ["site_fit", "site_fit_why"] : [])];
  return keys.some((k) => d[k] !== undefined) ? [...keys, "site_read_at"] : [];
};

/** What reading their website showed, to write from: one quiet line when there was too little to read. */
function Website({ d, day }: { d: ListData; day: (iso: string) => string }) {
  const read = d.site_read_at === undefined ? null : `read ${day(String(d.site_read_at))}`;
  if (d.site_state === "no_answer" || d.site_state === "thin") {
    return <p className="ct-quiet">{d.site_state === "thin" ? "Their website says too little to go on" : "Their website did not answer"}{read && ` (${read})`}.</p>;
  }
  const facts = ([["Offer", d.site_offer], ["For", d.site_buyers], ["Clients named", d.site_clients], ["Price", d.site_price], ["Way in", d.site_way_in]] as const).filter(([, v]) => v !== undefined);
  const unclear = d.site_fit === "unclear" && d.site_fit_why;
  if (!websiteKeys(d).length) return null;
  return (
    <div className="ct-site">
      <h4>Their website{read && <span>{read}</span>}</h4>
      {facts.length > 0 && <dl className="ct-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {d.site_quote && (
        <figure className="ct-quote">
          <blockquote>{d.site_quote}</blockquote>
          {d.site_quote_link && <figcaption><a className="link" href={web(String(d.site_quote_link))} {...out}>See the page</a></figcaption>}
        </figure>
      )}
      {unclear && <p className="ct-reading"><b>Fit unclear</b>{d.site_fit_why}</p>}
      {d.site_note && <p className="ct-reading"><b>Our reading, not a fact</b>{d.site_note}</p>}
    </div>
  );
}

const UNSAFE = { other: "This address belongs to another company: do not use it", unproven: "Not proven to be theirs" } as const;
const WHOSE = { safe: "Their own business", unproven: "Not proven to be theirs", other: "Another company’s address" } as const;

/** The email written for them: ready to copy only when the address is proven theirs, else folded behind a warning. */
function Email({ d }: { d: ListData }) {
  const gate = emailGate(d);
  if (!gate) return null;
  const safe = gate === "safe";
  const follows = ([["Step 2", d.email_follow_1], ["Step 3", d.email_follow_2]] as const).filter(([, v]) => v);
  const copy = (text: string | number, label: string) => safe && <CopyButton text={String(text)} label={label} variant="outline" size="sm" />;
  const body = (
    <>
      {d.email_subject && <><h4>Subject</h4><p>{d.email_subject}</p>{copy(d.email_subject, "Copy subject")}</>}
      <h4>Text</h4>
      <p>{d.email_text}</p>
      {copy(d.email_text!, "Copy text")}
      {d.email_tip && <><h4>What they get</h4><p>{d.email_tip}</p></>}
      {follows.map(([title, text]) => <div key={title}><h4>{title}</h4><p>{text}</p>{copy(text!, `Copy ${title.toLowerCase()}`)}</div>)}
    </>
  );
  return (
    <section className="ct-email" aria-label="Email written">
      {safe ? <><h3>Email ready</h3><div className="ct-opening">{body}</div></> : (
        <>
          <div className="ct-verdict ct-warn" data-tone="hold" role="note"><p><TriangleAlert aria-hidden="true" /><b>{UNSAFE[gate]}</b></p></div>
          <details><summary>Show the email written</summary>{body}</details>
        </>
      )}
    </section>
  );
}

/** Everything known of one person, in the order to decide in. */
export function Contact({ q, open, sheet, now, timezone }: { q: ListsQuery; open: OpenList; sheet: ListSheet; now: Date; timezone: string }) {
  const m = sheet.member!;
  const d: ListData = m.data;
  const name = m.name ?? m.email ?? "No name";
  const day = (iso: string) => {
    const at = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
    return Number.isNaN(at.getTime()) ? iso : dayWords(at, now, timezone);
  };
  const place = [m.city, m.country && countryWords(m.country)].filter(Boolean).join(", ");
  const work = [m.role, m.company].filter(Boolean).join(" at ");
  const check = d.email_check === undefined ? null : String(d.email_check);
  const linkedin = m.linkedin && `https://www.linkedin.com/in/${m.linkedin}`;
  const site = d.site === undefined ? null : String(d.site);
  const aside = m.standing === "skipped";
  const why = aside ? d.aside : d.why;
  // Nothing says "write to them first" beside a website that says not to.
  const wrong = d.site_fit === "wrong";
  const first = d.group === "A" && !wrong;
  const verdict = aside ? "Set aside" : m.standing === "ready" ? (d.group ? `Group ${d.group}${first ? " · contact first" : ""}` : "Ready to write to") : m.state;
  const tone = aside ? "hold" : m.standing === "replied" || m.standing === "interested" || (m.standing === "ready" && first) ? "go" : undefined;
  const owes = d.owes === "us" ? "You owe the next message" : d.owes === "them" ? "They owe the next message" : null;
  // What can be sent, each to copy.
  const messages = ([["First line", d.opening], ["Second line", d.second_line], ["P.S.", d.ps], ["LinkedIn invitation note", d.li_note]] as const).filter(([, v]) => v);
  const talks = [...themesOf(d.talks_about === undefined ? null : String(d.talks_about))];
  const buyers = d.buyers === undefined ? [] : buyersOf(String(d.buyers));
  const themes = [...themesOf(d.themes === undefined ? null : String(d.themes))];
  const audit = d.audit === undefined ? null : String(d.audit);
  const quoteKind = d.quote_kind === "clients" ? "about getting clients" : d.quote_kind === "trade" ? "about their trade" : null;

  // Every key a block above the facts, or a rich block inside a section, already says: the rest is listed as facts.
  const used = new Set<string>(["headline", "comment", "comment_day", "comment_link", "companySite", ...websiteKeys(d)]);
  const uses = (...keys: (string | number | false | null | undefined)[]) => keys.forEach((k) => k && used.add(String(k)));
  uses(site && "site", d.phone !== undefined && "phone", check !== null && "email_check", m.email && "email_at", why !== undefined && (aside ? "aside" : "why"));
  if (emailGate(d)) uses("email_text", "email_subject", "email_tip", "email_follow_1", "email_follow_2");
  uses(d.hold && "hold", d.quote && "quote", d.quote && "quote_day", d.quote && "quote_link", d.quote && quoteKind && "quote_kind");
  if (d.answer) uses("answer", "answer_day", "asks", owes && "owes", "draft");
  if (wrong) uses("site_fit", "site_fit_why");
  if (!aside) uses("fit", "rank", "channel");
  if (m.standing === "ready") uses("group");
  uses("estimated", d.signal_text && "signal_text", d.signal_text && "signal_link");
  uses("opening", "second_line", "ps", "li_note", "doubt", "audit", "audit_reason", "mindset", "themes", "talks_about", buyers.length > 0 && "buyers", "about");

  const value = (key: string, v: string | number): React.ReactNode => {
    const text = String(v);
    if (key === "site_email") return <a className="link" href={`mailto:${text}`}>{text}</a>;
    if (key === "phone_public") return <a className="link" href={`tel:${text.replace(/[^+\d]/g, "")}`}>{text}</a>;
    if (/^https?:\/\//i.test(text)) return <a className="link" href={web(text)} {...out}>{bare(text)}</a>;
    if (/^\d{4}-\d{2}-\d{2}(T|$)/.test(text)) return day(text);
    return factValueWords(key, v, open.names);
  };
  /** The facts of one section as a list of name and value, those a block says left out. */
  const facts = (section: FactSection, more: [string, React.ReactNode][] = []) => {
    const rows: [string, React.ReactNode][] = [
      ...more,
      ...FACTS.flatMap((f): [string, React.ReactNode][] => (f.section === section && !used.has(f.key) && d[f.key] !== undefined ? [[f.label, value(f.key, d[f.key]!)]] : [])),
      // A key nothing names is said with the rest, under a name made of its own words.
      ...(section === "other" ? Object.entries(d).flatMap(([k, v]): [string, React.ReactNode][] => (FACT.has(k) || used.has(k) ? [] : [[factLabel(k), value(k, v)]])) : []),
    ];
    return rows.length > 0 && <dl className="ct-facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  };
  const section = (title: string, ...children: React.ReactNode[]) => children.some(Boolean) && <Part title={title}>{children.map((child, i) => <Fragment key={i}>{child}</Fragment>)}</Part>;

  // What is still to find: of the facts this list's records are made of, those this one has no value for.
  const held = new Set(open.held);
  // A row that says itself what it misses is taken at its word.
  const lacking = d.still_missing !== undefined ? [] : [
    ...FACTS.filter((f) => f.record && held.has(f.key) && (d[f.key] === undefined || d[f.key] === UNKNOWN)).map((f) => f.label),
    ...([["Email", m.email], ["LinkedIn", m.linkedin], ["Role", m.role], ["Company", m.company], ["Country", m.country]] as const).filter(([, v]) => !v).map(([k]) => k),
  ];
  const incomplete = facts("missing");
  return (
    <article className="ct">
      <header className="ct-head">
        <Avatar name={name} size={56} />
        <div>
          <h2>{name}</h2>
          {d.headline && <p className="ct-headline">{d.headline}</p>}
          {(work || place) && <p className="ct-meta">{[work, place].filter(Boolean).join(" · ")}</p>}
        </div>
      </header>
      {(linkedin || site || m.email || check || d.phone !== undefined) && (
        <ul className="ct-links">
          {linkedin && <li><a href={linkedin} {...out}><ExternalLink aria-hidden="true" />LinkedIn</a></li>}
          {site && <li><a href={web(site)} {...out}><Globe aria-hidden="true" />{bare(site)}</a></li>}
          {m.email && <li><a href={`mailto:${m.email}`}><Mail aria-hidden="true" />{m.email}</a></li>}
          {m.email && d.email_at !== undefined && <li><span className="check-mark">{WHOSE[d.email_at === "Their own business" ? "safe" : d.email_at === "Another company" ? "other" : "unproven"]}</span></li>}
          {d.phone !== undefined && <li><a href={`tel:${String(d.phone).replace(/[^+\d]/g, "")}`}><Phone aria-hidden="true" />{d.phone}</a></li>}
          {check && <li><span className="check-mark" data-check={check}>{check === "none" ? "No email" : check === "published" ? EMAIL_CHECK.published : `Email ${(EMAIL_CHECK[check] ?? check).toLowerCase()}`}</span></li>}
        </ul>
      )}

      <Email d={d} />

      {d.hold && <p className="ct-hold" data-tone="hold" role="note"><b>Hold:</b> {d.hold}</p>}

      {d.answer && (
        <section className="ct-answer" data-tone={d.owes === "us" ? "hold" : "go"} aria-label="Their answer">
          <h3>{d.owes === "us" ? "Waiting for your answer" : "They answered"}{d.answer_day && <time>{day(String(d.answer_day))}</time>}</h3>
          <blockquote>{d.answer}</blockquote>
          {(d.asks || owes) && (
            <dl>
              {d.asks && <div><dt>They ask</dt><dd>{d.asks}</dd></div>}
              {owes && <div><dt>Next</dt><dd>{owes}</dd></div>}
            </dl>
          )}
          {d.draft && <><h4>{d.hold ? "Reply written, on hold" : "Reply ready to send"}</h4><Draft text={String(d.draft)} copy={draftToCopy(d.draft, d.hold)} /></>}
        </section>
      )}

      {wrong && (
        <div className="ct-verdict ct-warn" data-tone="hold" role="note">
          <p><TriangleAlert aria-hidden="true" /><b>Their website says this is not a fit</b></p>
          {d.site_fit_why && <p>{d.site_fit_why}</p>}
        </div>
      )}

      <div className="ct-verdict" data-tone={tone}>
        <p><b>{verdict}</b>{d.fit !== undefined && !aside && <span>fit {d.fit} of 10</span>}{d.rank !== undefined && !aside && <span>rank {d.rank}</span>}{d.channel && !aside && <span>write by {d.channel === "linkedin" ? "LinkedIn" : d.channel}</span>}</p>
        {why && <p>{why}</p>}
      </div>

      {section(
        "Who they are",
        facts("who", [...(m.country ? [["Country", countryWords(m.country)] as [string, React.ReactNode]] : [])]),
        d.about && (
          <div key="about">
            <h4>Their About</h4>
            {String(d.about).length > 360 ? (
              <details className="ct-about">
                <summary><span className="ct-text">{d.about}</span><i /></summary>
              </details>
            ) : <p className="ct-text">{d.about}</p>}
          </div>
        ),
        (d.mindset || themes.length > 0 || talks.length > 0 || m.persona) && (
          <div key="think">
            {(d.mindset || themes.length > 0 || talks.length > 0) && <h4>How they think</h4>}
            {d.mindset && <p className="ct-text">{d.mindset}</p>}
            {themes.length > 0 && <ul className="ct-themes">{themes.map((t) => <li key={t}>{themeWords(t)}</li>)}</ul>}
            {talks.length > 0 && <><h4>They talk about</h4><ul className="ct-themes">{talks.map((t) => <li key={t}>{t}</li>)}</ul></>}
            {m.persona && (
              <a className="ct-persona" href={`/people/personas?id=${encodeURIComponent(m.persona)}`}>
                <span>{facetWords("persona", m.persona, open.names)}</span>
                <ChevronRight aria-hidden="true" />
              </a>
            )}
          </div>
        ),
      )}

      {section("Their business", facts("business"), websiteKeys(d).length > 0 && <Website key="site" d={d} day={day} />)}

      {section(
        "Their clients",
        facts("clients"),
        buyers.length > 0 && (
          <div key="buyers">
            <h4>People who could buy from them</h4>
            <ul className="ct-buyers">
              {buyers.map((b) => {
                const who = <><Avatar name={b.name} size={32} /><span><b>{b.name}</b><i>{[b.title, b.company].filter(Boolean).join(" · ")}</i></span></>;
                return <li key={`${b.name}:${b.link}`}>{b.link ? <a href={web(b.link)} {...out}>{who}<ExternalLink aria-hidden="true" /></a> : <div>{who}</div>}</li>;
              })}
            </ul>
          </div>
        ),
      )}

      {section(
        "Why now",
        facts("now"),
        d.signal_text && (
          <div key="signal">
            <h4>What they wrote</h4>
            <figure className="ct-quote">
              <blockquote>{d.signal_text}</blockquote>
              {d.signal_link && <figcaption><a className="link" href={web(String(d.signal_link))} {...out}>See where they wrote it</a></figcaption>}
            </figure>
          </div>
        ),
        m.triggers.length > 0 && (
          <ul key="triggers" className="ct-triggers">
            {m.triggers.map((t) => (
              <li key={`${t.day}:${t.what}`}>
                {t.day && <time>{day(t.day)}</time>}
                <span>{t.what}{t.link && <> <a className="link" href={web(t.link)} {...out}>Source</a></>}</span>
              </li>
            ))}
          </ul>
        ),
        d.quote && (
          <div key="quote">
            <h4>In their own words{quoteKind && <span>{quoteKind}</span>}</h4>
            <figure className="ct-quote">
              <blockquote>{d.quote}</blockquote>
              {(d.quote_day || d.quote_link) && (
                <figcaption>
                  {d.quote_day && <time>{day(String(d.quote_day))}</time>}
                  {d.quote_link && <a className="link" href={web(String(d.quote_link))} {...out}>See where they said it</a>}
                </figcaption>
              )}
            </figure>
          </div>
        ),
        d.doubt && <div key="doubt"><h4>What could go wrong</h4><p className="ct-text">{d.doubt}</p></div>,
        (audit || d.audit_reason) && (
          <div key="audit">
            <h4>Second reader</h4>
            {audit && <p><span className="verdict" data-tone={audit === "RIGHT" ? "go" : "hold"}>{AUDIT_WORDS[audit] ?? audit}</span></p>}
            {d.audit_reason && <p className="ct-text ct-after">{d.audit_reason}</p>}
          </div>
        ),
      )}

      {section(
        "How to reach them",
        facts("reach"),
        messages.length > 0 && messages.map(([title, text]) => (
          <div key={title} className="ct-message">
            <h4>{title}</h4>
            <Draft text={String(text)} />
          </div>
        )),
      )}

      {section(
        "What is missing",
        incomplete,
        lacking.length > 0 && <p key="lacking" className="ct-text ct-after">Nothing known for: {lacking.join(", ").toLowerCase().replace("linkedin", "LinkedIn")}.</p>,
      )}

      {(sheet.on.length > 0 || m.person) && (
        <Part title="What happened">
          <ul className="ct-on">
            {sheet.on.map((l) => (
              <li key={l.id}>
                <a className="link" href={`/people/lists?list=${encodeURIComponent(l.id)}`}>{l.name}</a>
                <span>{[l.campaign ? "Campaign" : "List", l.state, l.steps !== null && l.step ? `${l.step} of ${l.steps} emails sent` : null, l.at && `last email ${day(l.at)}`, l.mailbox && `from ${l.mailbox}`].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
          {m.person && <OpenLink href={listsHref(q, { p: m.person })} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")}>Open their full history</OpenLink>}
        </Part>
      )}

      {section("Sources and notes", facts("other"))}

      {section("Our estimates", d.estimated && <p key="estimated" className="ct-text">Estimated by us, not confirmed: {d.estimated}.</p>)}
    </article>
  );
}
