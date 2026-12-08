import Link from "next/link";
import { ArrowRight, Search, Users } from "lucide-react";
import type { BookRow, BookView } from "@gtmsync/core/view/book";
import { agoShort, type PageQuery, href, safeHref } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { PRODUCT } from "@gtmsync/rules/product";
import { CopyLine } from "@/components/settings/copy-line";
import { buttonVariants } from "./ui/button";
import { tidyLine, tidySub } from "@/lib/tidy";
import { OpenLink } from "./open";
import { Empty } from "./shell";
import { Mark, Ringed, Tile, lineMark, markOf } from "./ring";

/** The ways a row shows as logos; the rest are counted. */
const WAYS_SHOWN = 4;

type Ctx = { now: Date; tz: string; cur: string | null; open: (key: string) => string };

/** One person: their ring, who they are, the ways you talk, the last thing that happened. */
function Row({ r, c }: { r: BookRow; c: Ctx }) {
  const mark = r.last ? lineMark(r.last.tool, r.last.channel) : null;
  // What somebody wrote, word for word; anything else reads as the act ("You called Grace", "Maya filled your form").
  const quote = r.last?.quoted ? r.last.quote : null;
  return (
    <li>
      <OpenLink href={c.open(r.key)} current={c.cur === r.key} className="book-row">
        <Ringed name={r.name} ways={r.ways} size={28} src={r.avatar && safeHref(r.avatar)} />
        <span className="book-who">
          <b>{r.name}</b>
          {tidySub(r.sub) && <span>{tidySub(r.sub)}</span>}
        </span>
        <span className="book-ways" aria-hidden="true">
          {r.ways.slice(0, WAYS_SHOWN).map((w) => <Tile key={w} way={w} size={20} />)}
          {r.ways.length > WAYS_SHOWN && <span className="book-more">+{r.ways.length - WAYS_SHOWN}</span>}
        </span>
        <span className="book-last">
          {r.last && mark ? (
            <>
              <Mark way={mark} />
              <span data-theirs={r.last.theirs ? "" : undefined} data-quote={quote ? "" : undefined}>
                {tidyLine(quote ?? r.last.act)}
              </span>
              <time dateTime={r.last.at}>{agoShort(new Date(r.last.at), c.now, c.tz)}</time>
            </>
          ) : (
            <span className="text-ink-3">Nothing said yet</span>
          )}
        </span>
      </OpenLink>
    </li>
  );
}

// The book an empty workspace is shown: three of the site's painted cast, the way theirs will look in a week.
const GHOSTS = [
  { name: "Maya Lindqvist", sub: "Head of Ops · Harbor Studio", src: "/brand/people/maya-320.webp", ways: ["whatsapp", "gmail", "linkedin", "calcom"], last: "Can you ship 40 more by March?", way: "whatsapp", ago: "today" },
  { name: "Tomás Rivera", sub: "Founder · Norte Labs", src: "/brand/people/tomas-320.webp", ways: ["gmail", "whatsapp", "call"], last: "Booked Friday, 10am", way: "gmail", ago: "yesterday" },
  { name: "Lena Okafor", sub: "COO · Brightside", src: "/brand/people/lena-320.webp", ways: ["gmail", "calcom", "linkedin"], last: "Sent the pilot plan", way: "calcom", ago: "3d ago" },
] as const;

const AIS = [
  { id: "claude", name: "Claude" },
  { id: "chatgpt", name: "ChatGPT" },
  { id: "cursor", name: "Cursor" },
  { id: "codex", name: "Codex" },
] as const;

/** Nobody yet: the setup line is the whole page, and the book they get is drawn beside it. */
export function FirstBook({ setup }: { setup: string }) {
  return (
    <div className="grid max-w-[1180px] items-start gap-[var(--s-6)] px-[var(--page-x)] pt-[var(--s-4)] pb-[var(--s-8)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-[var(--s-7)]">
      <section aria-labelledby="first" className="rounded-[28px] bg-ink p-[var(--s-5)] text-paper shadow-studio-stage sm:p-[var(--s-6)]">
        <p className="font-mono text-[13px] tracking-[0.04em] text-paper/60 uppercase">Start here · 2 minutes</p>
        <h2 id="first" className="headline mt-[var(--s-3)] text-[32px] leading-[36px] !text-paper sm:text-[40px] sm:leading-[44px]">Paste one line. <em className="!text-[#ff9b6b]">It fills itself.</em></h2>
        <p className="mt-[var(--s-3)] max-w-[46ch] text-[16px] leading-[24px] text-paper/75">In the AI you already use. It adds {PRODUCT.title}, you press Allow, and from then on it remembers everyone you talk to.</p>
        <CopyLine ink text={setup} label="The setup line" className="mt-[var(--s-5)]" />
        <ul aria-label="Works in" className="mt-[var(--s-5)] flex flex-wrap items-center gap-x-[var(--s-4)] gap-y-[var(--s-2)] text-[14px] text-paper/70">
          {AIS.map((a) => (
            <li key={a.id} className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/agents/${a.id}.svg`} alt="" width={20} height={20} className="size-5 rounded-[5px] bg-paper p-[2px]" />
              {a.name}
            </li>
          ))}
        </ul>
        <p className="mt-[var(--s-5)] border-t border-paper/15 pt-[var(--s-4)] font-editorial text-[19px] leading-[27px] text-paper italic">Then say: “I just talked to Jane Doe from Example Ltd. She wants a price by Friday.”</p>
      </section>
      <section aria-labelledby="soon">
        <p id="soon" className="label-mono">Your people, a week from now</p>
        <ol className="book mt-[var(--s-3)]" aria-hidden="true">
          {GHOSTS.map((g, i) => (
            <li key={g.name} data-arrive style={{ "--n": i + 2 } as React.CSSProperties}>
              <div className="book-row lg:!grid-cols-[auto_minmax(0,1fr)]">
                <Ringed name={g.name} ways={g.ways} size={52} src={g.src} ring className="draw" />
                <span className="book-who"><b>{g.name}</b><span>{g.sub}</span></span>
                <span className="book-last !col-start-2">
                  <Mark way={g.way} />
                  <span data-quote="">{g.last}</span>
                  <time>{g.ago}</time>
                </span>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-[var(--s-6)] rounded-[20px] border border-line bg-surface p-[var(--s-5)]">
          <p className="headline text-[24px] leading-[30px]">Or bring them <em>yourself.</em></p>
          <p className="mt-[var(--s-2)] text-[15px] leading-[23px] text-ink-2">Drop an export from HubSpot, Pipedrive, Salesforce, Attio or Apollo as it comes. For one person, an email or a LinkedIn profile is enough. Nobody gets a message.</p>
          <p className="mt-[var(--s-4)] flex flex-wrap items-center gap-[var(--s-3)]">
            <Link href="/welcome#add" className={buttonVariants({ variant: "outline" })}>Bring my people <ArrowRight aria-hidden="true" /></Link>
            <Link href="/welcome#connect" className="link inline-flex min-h-11 items-center text-[15px] text-ink-2">Other ways to connect</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

/** THE BOOK: everyone, one row each, newest conversation first; a search; the person opens beside it. */
export function Book({ book, q, c, setup = "" }: { book: BookView; q: PageQuery; c: Ctx; /** The line to paste, for a workspace with nobody in it. */ setup?: string }) {
  if (book.total === 0) return <FirstBook setup={setup} />;
  return (
    <div className="pb-[var(--s-8)]">
      <div className="toolbar">
        <form method="get" action="/people" role="search" className="find !ml-0 sm:!w-80">
          <Search aria-hidden="true" />
          <input name="q" type="search" defaultValue={q.q} placeholder="Find anybody: a name, a company, an email" aria-label="Find anybody by name, company or email" />
          <kbd aria-hidden="true">/</kbd>
        </form>
      </div>
      {book.q && (
        <p className="flex flex-wrap items-center gap-x-3 px-[var(--page-x)] pb-2 text-[13px] text-ink-2">
          <span>{book.found === 1 ? "1 person" : `${n(book.found)} people`} for “{book.q}”</span>
          <Link className="link inline-flex min-h-11 items-center" href={href(q, { q: "" }, "/people")}>Show everybody</Link>
        </p>
      )}
      {book.rows.length ? (
        <ol className="book book-table" aria-label="Your people">
          {book.rows.map((r) => <Row key={r.key} r={r} c={c} />)}
        </ol>
      ) : (
        <Empty icon={Users} title={`Nobody answers to “${book.q}”`}>
          Try a first name, a company or an email. Or say it to your AI: it adds people as you talk about them.
        </Empty>
      )}
      {book.found > book.rows.length && <p className="mt-[var(--s-3)] px-[var(--page-x)] text-[13px] text-ink-3">{n(book.found - book.rows.length)} more: search to find them.</p>}
    </div>
  );
}

