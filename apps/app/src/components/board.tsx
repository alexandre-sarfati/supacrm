import { act } from "@/app/people/actions";
import { SamePerson } from "./people-select";
import { ArrowRight, ChevronDown, Search, Users } from "lucide-react";
import type { BoardView, CardView, EndLineView, LineView } from "@gtmsync/core/view/board";
import type { BookRow } from "@gtmsync/core/view/book";
import { agoShort, dueWords, headOf, href, REST_LISTED, safeHref, whoseFilter, type PageQuery } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { cn } from "@/lib/utils";
import { Avatar } from "./ui/avatar";
import { Badge } from "./ui/badge";
import { Segment, Segments } from "./ui/segment";
import { ChannelIcon } from "./channel";
import { Mark, lineMark, markOf } from "./marks";
import { cardAmount, shortAmount, tidyLine, tidySub } from "@/lib/tidy";
import { OpenLink } from "./open";
import { Empty, FirstRun } from "./shell";

const TONE = { late: "is-late", today: "is-today", soon: "" } as const;
/** A stage's dot: grey until somebody answered, then the stage's own colour; the won green, the lost grey. */
export const STAGE_DOT: Record<string, string> = { to_contact: "#a8a29a", contacted: "#8a8478", talking: "#2f6fd6", meeting: "#6a4fe0", trial: "#d4470f", won: "#178a55", lost: "#8a8478" };

/** `rows`: what the list knows of each person, by key (their ways and last line): a card wears them. */
type Ctx = { now: Date; tz: string; cur: string | null; open: (key: string) => string; rows: Record<string, BookRow>; product: boolean; /** The first column's title: coming from it is arriving, not moving. */ first: string };
const WAYS_SHOWN = 4;

const owner = (o: { name: string; avatar: string | null } | null) => o && <Avatar name={o.name} src={o.avatar && safeHref(o.avatar)} size={20} labelled />;

function Due({ at, c }: { at: string; c: Ctx }) {
  const d = dueWords(new Date(at), c.now, c.tz);
  return <span className="deal-due">{d.text}</span>;
}

/**
 * A card answers, in this order: who and what is on the table, what was said last,
 * by whom and through which tool, the reminder, then where they stand. Everything longer is in the panel.
 */
function PersonCard({ x, c }: { x: CardView; c: Ctx }) {
  const r = c.rows[x.key];
  const ways = r?.ways ?? [];
  const said = r?.last ?? null;
  const mark = said ? lineMark(said.tool, said.channel) : null;
  const tone = x.next ? TONE[dueWords(new Date(x.next.at), c.now, c.tz).tone] : "";
  return (
    <OpenLink href={c.open(x.key)} current={c.cur === x.key} className="deal">
      <span className="deal-head">
        <Avatar name={x.name} size={30} src={x.avatar && safeHref(x.avatar)} />
        <span className="min-w-0 flex-1">
          <b className="deal-name">{x.name}</b>
          <span className="deal-subline">
            <span className="deal-sub">{tidySub(x.sub) ?? "\u00a0"}</span>
            {x.amount && <span className={cn("deal-amount", x.proposal && "is-open")}>{x.proposal && <span className="sr-only">Open proposal: </span>}{cardAmount(x.amount)}</span>}
          </span>
        </span>
        {owner(x.owner)}
      </span>
      {said && mark ? (
        <span className="deal-said" data-theirs={said.theirs ? "" : undefined}>
          <span className="deal-by">
            <Mark way={mark} />
            <span className="truncate">{said.theirs ? x.name.split(" ")[0] : "You"} · {markOf(mark).name} · {agoShort(new Date(said.at), c.now, c.tz)}</span>
            {said.theirs && <span className="sr-only">, they spoke last</span>}
          </span>
          <span className="deal-words">{tidyLine((said.quoted ? said.quote : null) ?? said.act)}</span>
        </span>
      ) : (
        !x.next && <span className="deal-why">{x.why}</span>
      )}
      {x.next && (
        <span className={cn("deal-next", tone)}>
          <i aria-hidden="true" /><span className="sr-only">Reminder: </span>
          <ChannelIcon channel={x.next.channel} words={x.next.channelWords} />
          <span className="min-w-0 flex-1 truncate">{x.next.first ? tidyLine(x.next.first) : x.next.channelWords}</span>
          <Due at={x.next.at} c={c} />
        </span>
      )}
      <span className="deal-foot">
        {x.churnRisk ? <span className="shrink-0">Churn risk</span> : x.stage && <span className="truncate">{x.stage}</span>}
        {x.moved && x.movedFrom !== c.first && <span className="inline-flex min-w-0 items-center gap-1"><ArrowRight aria-hidden="true" className="size-3 shrink-0" /><span className="truncate">{x.movedFrom ? `from ${x.movedFrom}` : "Moved this week"}</span></span>}
        {x.last ? !said && <span className="min-w-0 truncate">{agoShort(new Date(x.last.at), c.now, c.tz)}, {x.last.theirs ? "they wrote" : "we wrote"}</span> : !x.next && <span>No reminder</span>}
        <span className="ml-auto flex items-center gap-1" aria-hidden="true">
          {ways.slice(0, WAYS_SHOWN).map((w) => <Mark key={w} way={w} className="size-3.5" />)}
          {ways.length > WAYS_SHOWN && <span className="tabular-nums">+{ways.length - WAYS_SHOWN}</span>}
        </span>
      </span>
    </OpenLink>
  );
}

function Line({ k, name, detail, right, c, children }: { k: string; name: string; detail?: string; right?: string; c: Ctx; children?: React.ReactNode }) {
  const r = c.rows[k];
  return (
    <OpenLink href={c.open(k)} current={c.cur === k} className="lane-row">
      {r && <Avatar name={name} size={20} src={r.avatar && safeHref(r.avatar)} />}
      <span className={cn("truncate font-medium text-ink", detail ? "max-w-[45%] shrink-0" : "min-w-0 flex-1")}>{name}</span>
      {detail && <span className="min-w-0 flex-1 truncate text-ink-3">{detail}</span>}
      {children}
      {right && <span className="shrink-0 font-mono text-[12px] text-ink-3 tabular-nums">{right}</span>}
    </OpenLink>
  );
}

function Folded({ rest, waiting = [], c }: { rest: LineView[]; waiting?: LineView[]; c: Ctx }) {
  const all = [...rest, ...waiting];
  if (!all.length) return null;
  const words = `${n(all.length)} more`;
  return (
    <details className="fold">
      <summary>{words}<ChevronDown aria-hidden="true" className="chev" /></summary>
      {all.slice(0, REST_LISTED).map((l) => <Line key={l.key} k={l.key} name={l.name} c={c} />)}
      {all.length > REST_LISTED && <p className="px-2 py-1.5 text-[12px] text-ink-3">and {n(all.length - REST_LISTED)} more: use the search box.</p>}
    </details>
  );
}

function StageHead({ id, title, count, sum, rule }: { id: string; title: string; count: number; sum: string | null; rule?: string }) {
  return (
    <header className="stage-head" data-tip={[rule, sum && `On these cards: ${sum}`].filter(Boolean).join(". ") || undefined} style={{ "--dot": STAGE_DOT[id] } as React.CSSProperties}>
      <h2><i aria-hidden="true" /><span>{title}</span><span className="stage-count">{n(count)}</span></h2>
      {sum && <span className="stage-sum">{sum}</span>}
      {rule && <span className="sr-only">{rule}</span>}
    </header>
  );
}

function Column({ col, rule, waiting, c }: { col: BoardView["columns"][number]; rule: string; waiting: LineView[]; c: Ctx }) {
  const [today, later] = headOf(col.shown);
  const nobody = col.count + waiting.length === 0;
  return (
    <section id={col.id} aria-label={col.title} className="stage">
      <StageHead id={col.id} title={col.title} count={col.count} sum={col.sum} rule={rule} />
      <div className="stage-body thin-scroll">
        {nobody ? (
          <p className="stage-none">Nobody here yet<span>{rule}</span></p>
        ) : (
          <>
            {today.map((x) => <PersonCard key={x.key} x={x} c={c} />)}
            {later.length > 0 && (
              <details className="fold">
                <summary>{n(later.length)} with {later.length === 1 ? "a later reminder" : "later reminders"}<ChevronDown aria-hidden="true" className="chev" /></summary>
                {later.map((x) => (
                  <Line key={x.key} k={x.key} name={x.name} c={c}>
                    {x.next && <><ChannelIcon channel={x.next.channel} words={x.next.channelWords} /><Due at={x.next.at} c={c} /></>}
                    {owner(x.owner)}
                  </Line>
                ))}
              </details>
            )}
            <Folded rest={col.rest} waiting={waiting} c={c} />
          </>
        )}
      </div>
    </section>
  );
}

const endDetail = (l: EndLineView, c: Ctx) => [l.stage, l.last && `${l.last.words}, ${agoShort(new Date(l.last.at), c.now, c.tz)}`].filter(Boolean).join(" · ");

function EndLines({ e, c }: { e: BoardView["lost"]; c: Ctx }) {
  return (
    <>
      {e.shown.map((l) => (
        <OpenLink key={l.key} href={c.open(l.key)} current={c.cur === l.key} className="end-row">
          <Avatar name={l.name} size={22} src={c.rows[l.key]?.avatar && safeHref(c.rows[l.key]!.avatar!)} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2"><b className="min-w-0 flex-1 truncate font-medium text-ink">{l.name}</b>{l.amount && <span className="shrink-0 text-[12px] text-ink-2 tabular-nums">{shortAmount(l.amount)}</span>}</span>
            {endDetail(l, c) && <span className="block truncate text-[12px] text-ink-3">{endDetail(l, c)}</span>}
          </span>
        </OpenLink>
      ))}
      <Folded rest={e.rest} c={c} />
    </>
  );
}

/** Won: a column of its own at the board's right, one line a person, with what they pay added up. */
function Won({ e, c }: { e: BoardView["won"]; c: Ctx }) {
  return (
    <section id="won" aria-label={e.title} className="stage stage-end">
      <StageHead id="won" title={e.title} count={e.count} sum={e.sum} />
      <div className="stage-body thin-scroll">{e.count ? <EndLines e={e} c={c} /> : <p className="stage-none">Nobody here yet<span>They pay and stay</span></p>}</div>
    </section>
  );
}

/** Lost: folded to a rail at the far right; a press opens it. */
function Lost({ e, c }: { e: BoardView["lost"]; c: Ctx }) {
  if (!e.count) return null;
  const open = e.shown.some((l) => l.key === c.cur);
  return (
    <details id="lost" className="stage-rail" open={open || undefined}>
      <summary aria-label={`${e.title}, ${n(e.count)}`} style={{ "--dot": STAGE_DOT.lost } as React.CSSProperties}><i aria-hidden="true" /><b>{e.title}</b><span className="stage-count">{n(e.count)}</span></summary>
      <div className="stage-body thin-scroll"><EndLines e={e} c={c} /></div>
    </details>
  );
}

/** A new workspace's board, drawn empty under the first screen: the columns by name with what brings somebody into each. */
function FirstBoard({ board, setup }: { board: BoardView; setup: string }) {
  return (
    <div className="overflow-y-auto">
      <FirstRun icon={Users} title="Your pipeline fills itself from what you say" setup={setup}>Everyone you talk to lands on the board, in the stage the conversation says. Nothing to type: it starts with one paste.</FirstRun>
      <div className="px-[var(--page-x)] pb-[var(--s-8)]">
        <p className="label-mono">Your pipeline, once they are in</p>
        <ol aria-label="The board's columns" className="thin-scroll mt-3 flex items-stretch gap-2.5 overflow-x-auto pb-2">
          {board.columns.map((col, i) => (
            <li key={col.id} className="w-[200px] shrink-0 rounded-lg border border-dashed border-row p-3">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-ink"><i aria-hidden="true" className="size-2 rounded-full" style={{ background: STAGE_DOT[col.id] }} />{col.title}<span className="ml-auto font-mono text-[12px] font-normal text-ink-3 tabular-nums">{String(i + 1).padStart(2, "0")}</span></p>
              <p className="mt-1.5 text-[12.5px] leading-[18px] text-ink-2">{board.strip.find((x) => x.column === col.id)?.rule ?? ""}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** The Pipeline tab: one bar of filters, then the stages left to right with Won beside them and Lost folded at the end. */
export function Board({ board, q, me, c, setup = "" }: { board: BoardView; q: PageQuery; me: string | null; c: Ctx; /** The line to paste, for a workspace with nobody in it. */ setup?: string }) {
  const k = board.counts;
  const whose = board.owners.find((o) => o.key === q.owner || o.handle === q.owner)?.key ?? null;
  const filtered = Boolean(q.e || q.owner || q.next || q.moved || q.risk);
  const empty = board.columns.every((col) => col.count === 0) && !board.queue.length && !board.won.count && !board.lost.count;
  // Nobody at all (not a filter's nobody): no filter to show, the first board instead.
  if (k.everybody === 0 && empty && !filtered && !q.q && !q.repair) return <FirstBoard board={board} setup={setup} />;
  return (
    <>
      <div className="toolbar">
        <Segments label="Who">
          <Segment href={href(q, { e: null, risk: null })} on={!q.e && !q.risk} count={k.everybody}>Everybody</Segment>
          {/* A way in that holds everybody says nothing more than "Everybody". */}
          {board.entrances.filter((e) => (e.count > 0 && e.count < k.everybody) || q.e === e.id).map((e) => <Segment key={e.id} href={href(q, { e: e.id, risk: null })} on={q.e === e.id && !q.risk} count={e.count}>{e.title}</Segment>)}
          {(k.churnRisk > 0 || q.risk === "churn") && <Segment href={href(q, { risk: q.risk ? null : "churn", e: null })} on={q.risk === "churn"} count={k.churnRisk} warn>Churn risk</Segment>}
        </Segments>
        {board.owners.length > 1 && (
          <Segments label="Whose">
            {whoseFilter(board.owners, me).map((o) => <Segment key={o.key ?? "all"} href={href(q, { owner: board.owners.find((x) => x.key === o.key)?.handle ?? o.key })} on={whose === o.key}>{o.label}</Segment>)}
          </Segments>
        )}
        <nav aria-label="More filters" className="flex items-center gap-0.5">
          <Segment href={href(q, { next: q.next === "missing" ? null : "missing" })} on={q.next === "missing"} count={k.noNext}>No reminder</Segment>
          <Segment href={href(q, { moved: !q.moved })} on={q.moved} count={k.moved}>Moved this week</Segment>
          {(k.toRepair > 0 || q.repair) && <span data-tip="Things the book cannot place on its own, counted one by one (a person can have several): a reminder with no owner, somebody twice, a line with no person. Each says what to fix."><Segment href={href(q, { repair: !q.repair })} on={q.repair} count={k.toRepair}>To repair</Segment></span>}
        </nav>
        <form method="get" action="/pipeline" role="search" className="find">
          <Search aria-hidden="true" />
          <input name="q" type="search" defaultValue={q.q} placeholder="Find anybody" aria-label="Find anybody by name, company or email" />
          <kbd aria-hidden="true">/</kbd>
        </form>
      </div>

      {(board.found || board.broken) && (
        <div className="thin-scroll mx-[var(--page-x)] mb-2 max-h-[38vh] shrink-0 overflow-y-auto rounded-lg border border-line bg-surface p-1 md:max-w-2xl">
          {board.found && (
            <>
              {!board.found.length && <p className="px-2 py-1.5 text-[13px] text-ink-3">Nobody matches &ldquo;{q.q}&rdquo;.</p>}
              {board.found.map((f) => <Line key={f.key} k={f.key} name={f.name} detail={f.detail} c={c} />)}
              <a className="block px-2 py-1.5 text-[13px] text-ink-2 underline-offset-2 hover:text-ink hover:underline" href={href(q, { q: "" })}>Clear the search</a>
            </>
          )}
          {board.broken && (
            <>
              {!board.broken.length && <p className="px-2 py-1.5 text-[13px] text-ink-3">Nothing to repair.</p>}
              {board.broken.map((b, i) => (
                <div key={`${b.key}-${i}`} className="flex items-center gap-1">
                  <div className="min-w-0 flex-1"><Line k={b.key} name={b.who} detail={`${b.title}: ${b.detail}`} c={c} /></div>
                  {b.invariant === "maybe_same" && b.other && <SamePerson act={act} k={b.key} other={b.other} locked={!me} />}
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {empty ? (
        filtered ? (
          <Empty icon={Users} title="Nobody matches these filters"><a className="link" href="/pipeline">Show everybody</a></Empty>
        ) : (
          <Empty icon={Users} title="Nobody in play">Everyone is in support, won or lost right now.</Empty>
        )
      ) : (
        <>
          <nav aria-label="Stages" className="stage-pills">
            {board.columns.map((col) => <a key={col.id} href={`#${col.id}`}><i aria-hidden="true" style={{ background: STAGE_DOT[col.id] }} />{col.title}<span>{n(col.count)}</span></a>)}
            <a href="#won"><i aria-hidden="true" style={{ background: STAGE_DOT.won }} />{board.won.title}<span>{n(board.won.count)}</span></a>
            {board.lost.count > 0 && <a href="#lost"><i aria-hidden="true" style={{ background: STAGE_DOT.lost }} />{board.lost.title}<span>{n(board.lost.count)}</span></a>}
          </nav>
          <div className="board thin-scroll" style={{ "--cols": board.columns.length } as React.CSSProperties}>
            {board.columns.map((col) => <Column key={col.id} col={col} rule={board.strip.find((s) => s.column === col.id)?.rule ?? ""} waiting={col.id === "to_contact" ? board.queue : []} c={c} />)}
            <Won e={board.won} c={c} />
            <Lost e={board.lost} c={c} />
          </div>
        </>
      )}
    </>
  );
}
