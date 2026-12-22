import Link from "next/link";
import { ArrowDown, ArrowUp, Download, Search, Users } from "lucide-react";
import { BOOK_PAGE, bookHref } from "@gtmsync/core/view/book";
import type { BookQuery, BookRow, BookSort, BookView } from "@gtmsync/core/view/book";
import { count, n } from "@gtmsync/core/view/words";
import { agoShort, dueWords, safeHref, whoseFilter } from "@gtmsync/core/web/page";
import { act } from "@/app/people/actions";
import { tidyLine, tidySub } from "@/lib/tidy";
import { OpenLink } from "./open";
import { AllCheck, BulkBar, RowCheck, SavedViews, SelectProvider } from "./people-select";
import { Mark, Tile, lineMark } from "../marks";
import { Empty, FirstRun } from "../shell";
import { Avatar } from "../ui/avatar";
import { Segment, Segments } from "../ui/segment";
import { FindInput } from "./find";
import { QuickMove } from "./move";
import { MOVE_CHOICES, nextMove } from "@/lib/moves";

/** The ways a row shows as marks; the rest are counted. */
const WAYS_SHOWN = 3;

type Ctx = { now: Date; tz: string; cur: string | null; open: (key: string) => string };

/** One person: who they are, where they are, what is planned, the last thing that happened, whose they are. */
function Row({ r, c }: { r: BookRow; c: Ctx }) {
  const mark = r.last ? lineMark(r.last.tool, r.last.channel) : null;
  // What somebody wrote, word for word; anything else reads as the act ("You called Grace", "Maya filled your form").
  const quote = (r.last?.quoted && r.last.quote) || null;
  const due = r.next ? dueWords(new Date(r.next.at), c.now, c.tz) : null;
  return (
    <li role="row" className="ppl-item" data-current={c.cur === r.key ? "" : undefined} data-next={nextMove(r.column)} data-find={`${r.name} ${r.company ?? ""} ${r.email ?? ""}`.toLowerCase()}>
      <span role="cell" className="ppl-check"><RowCheck k={r.key} name={r.name} /></span>
      <span role="rowheader" className="ppl-who">
        <Avatar name={r.name} size={24} src={r.avatar && safeHref(r.avatar)} />
        <span className="min-w-0">
          <OpenLink href={c.open(r.key)} current={c.cur === r.key} className="ppl-row">{r.name}</OpenLink>
          {tidySub(r.sub) && <span className="ppl-sub">{tidySub(r.sub)}</span>}
        </span>
        <span className="ppl-ways" aria-hidden="true">
          {r.ways.slice(0, WAYS_SHOWN).map((w) => <Tile key={w} way={w} size={18} />)}
          {r.ways.length > WAYS_SHOWN && <i>+{r.ways.length - WAYS_SHOWN}</i>}
        </span>
      </span>
      <span role="cell" className="ppl-company">{r.company ? <><b>{r.company}</b>{r.role && <i>{r.role}</i>}</> : r.role ? <i>{r.role}</i> : <span className="ppl-none">—</span>}</span>
      <span role="cell" className="ppl-stage">{r.stage ? <span className="chip">{r.stage}</span> : <span className="ppl-none">—</span>}</span>
      <span role="cell" className="ppl-next" data-tone={due?.tone}>
        {r.next && due ? <><b>{due.text}</b><span>{r.next.first ?? r.next.channelWords}</span></> : <span className="ppl-none">No reminder</span>}
      </span>
      <span role="cell" className="ppl-last">
        {r.last && mark ? <><Mark way={mark} /><span data-theirs={r.last.theirs ? "" : undefined}>{quote ? <q>{tidyLine(quote)}</q> : tidyLine(r.last.act)}</span></> : <span className="ppl-none">Nothing said yet</span>}
      </span>
      <span role="cell" className="ppl-owner">{r.owner && <Avatar name={r.owner.name} src={r.owner.avatar && safeHref(r.owner.avatar)} size={20} labelled />}</span>
      <time role="cell" className="ppl-when" dateTime={r.last?.at}>{r.last ? agoShort(new Date(r.last.at), c.now, c.tz) : ""}</time>
    </li>
  );
}

/** A column's head: a press orders the list by it, a second turns the order round. */
function Head({ q, sort, className, name, children }: { q: BookQuery; sort: BookSort; className: string; /** What it orders by, where the head is more than a word. */ name?: string; children: React.ReactNode }) {
  const on = q.sort === sort;
  const Arrow = q.flip ? ArrowUp : ArrowDown;
  return (
    <span className={className} role="columnheader" aria-sort={on ? (q.flip ? "descending" : "ascending") : undefined}>
      <Link href={bookHref(q, { sort, flip: on ? !q.flip : false })} scroll={false} title={on ? "Turn the order round" : `Order by ${name ?? String(children).toLowerCase()}`}>{children}{on && <Arrow aria-hidden="true" />}</Link>
    </span>
  );
}

/**
 * THE LIST OF EVERYONE, as a table: one row a person, every column orders it, the stage, whose and the reminder
 * narrow it, a filter is kept under a name, rows are selected to change several people at once, and the list leaves
 * as a file. A person opens beside it.
 */
export function People({ book, c, me, setup = "" }: { book: BookView; c: Ctx; /** The member looking; null on a read key. */ me: string | null; /** The line to paste, for a workspace with nobody in it. */ setup?: string }) {
  if (book.total === 0) return <FirstRun icon={Users} title="Everyone you talk to, one row each" setup={setup}>Each person gets one row with every email, number and profile of theirs, and what was said last. Your AI and your channels fill it: it starts with one paste.</FirstRun>;
  const q = book.query;
  const whose = book.owners.find((o) => o.key === q.owner)?.key ?? null;
  const filtered = Boolean(q.q || q.stage || q.owner || q.next || q.way);
  const here = bookHref(q);
  const csv = here.replace(/^\/people/, "/view/people.csv");
  const k = book.counts;
  return (
    <SelectProvider keys={book.rows.map((r) => r.key)}>
      <div className="pb-[var(--s-9)]">
        <div className="toolbar wraps">
          <Segments label="Stage">
            <Segment href={bookHref(q, { stage: null })} on={!q.stage} count={book.stages.reduce((sum, s) => sum + s.count, 0)}>Everybody</Segment>
            {book.stages.map((s) => <Segment key={s.id} href={bookHref(q, { stage: q.stage === s.id ? null : s.id })} on={q.stage === s.id} count={s.count}>{s.title}</Segment>)}
          </Segments>
          {book.owners.length > 1 && (
            <Segments label="Whose">
              {whoseFilter(book.owners, me).map((o) => <Segment key={o.key ?? "all"} href={bookHref(q, { owner: book.owners.find((x) => x.key === o.key)?.handle ?? o.key })} on={whose === o.key}>{o.label}</Segment>)}
            </Segments>
          )}
          <nav aria-label="Reminders" className="flex items-center gap-0.5">
            {(k.late > 0 || q.next === "late") && <Segment href={bookHref(q, { next: q.next === "late" ? null : "late" })} on={q.next === "late"} count={k.late} warn>Late</Segment>}
            {(k.today > 0 || q.next === "today") && <Segment href={bookHref(q, { next: q.next === "today" ? null : "today" })} on={q.next === "today"} count={k.today}>Today</Segment>}
            <Segment href={bookHref(q, { next: q.next === "missing" ? null : "missing" })} on={q.next === "missing"} count={k.missing}>No reminder</Segment>
          </nav>
          <form method="get" action="/people" role="search" className="find">
            <Search aria-hidden="true" />
            {q.stage && <input type="hidden" name="stage" value={q.stage} />}
            {q.owner && <input type="hidden" name="owner" value={q.owner} />}
            {q.next && <input type="hidden" name="next" value={q.next} />}
            {q.sort !== "last" && <input type="hidden" name="sort" value={q.sort} />}
            {q.flip && <input type="hidden" name="dir" value="flip" />}
            <FindInput defaultValue={q.q} />
          </form>
          <a href={csv} download className="tool-btn" title="Everybody this list holds, as a file a spreadsheet opens"><Download aria-hidden="true" /><span>Export</span></a>
        </div>
        <SavedViews here={here} filtered={filtered || q.sort !== "last" || q.flip} />
        {filtered && (
          <p className="flex flex-wrap items-center gap-x-3 px-[var(--page-x)] pb-2 text-sm text-ink-2">
            <span>{count(book.found, "person", "people")}{q.q ? ` for “${q.q}”` : ""}</span>
            <Link className="link" href={bookHref({ ...q, q: "", stage: null, owner: null, next: null, way: null })} scroll={false}>Show everybody</Link>
          </p>
        )}
        {book.rows.length ? (
          <div className="ppl" role="table" aria-label="Your people">
            <div className="ppl-head" role="row">
              <span role="columnheader" className="ppl-check"><AllCheck /></span>
              <Head q={q} sort="name" className="ppl-who">Name</Head>
              <Head q={q} sort="company" className="ppl-company">Company</Head>
              <Head q={q} sort="stage" className="ppl-stage">Stage</Head>
              <Head q={q} sort="due" className="ppl-next">Reminder</Head>
              <span className="ppl-last" role="columnheader">Last line</span>
              <Head q={q} sort="owner" className="ppl-owner" name="owner"><span className="sr-only">Owner</span><span aria-hidden="true">By</span></Head>
              <Head q={q} sort="last" className="ppl-when">Last</Head>
            </div>
            <ol role="rowgroup">{book.rows.map((r) => <Row key={r.key} r={r} c={c} />)}</ol>
          </div>
        ) : (
          <Empty icon={Users} title={q.q ? `Nobody answers to “${q.q}”` : "Nobody here."}>
            {q.q ? "Try a first name, a company or an email. Or say it to your AI: it adds people as you talk about them." : <Link className="link" href="/people" scroll={false}>Show everybody</Link>}
          </Empty>
        )}
        {book.found > book.rows.length && (
          <p className="mt-[var(--s-3)] flex flex-wrap items-baseline gap-x-3 gap-y-1 px-[var(--page-x)] text-sm text-ink-3">
            <Link className="link font-medium text-ink" href={bookHref(q, { shown: book.rows.length + BOOK_PAGE })} scroll={false}>Show {n(Math.min(BOOK_PAGE, book.found - book.rows.length))} more</Link>
            <span>{n(book.found - book.rows.length)} not shown. <a className="link" href={csv} download>The file holds everybody.</a></span>
          </p>
        )}
      </div>
      {me && <QuickMove act={act} moves={MOVE_CHOICES} root=".ppl" />}
      <BulkBar act={act} me={me} csv={csv} members={book.members.map((m) => ({ key: m.key, name: m.name }))} moves={MOVE_CHOICES} />
    </SelectProvider>
  );
}
