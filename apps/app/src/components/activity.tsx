import Link from "next/link";
import { Activity as Pulse, Search } from "lucide-react";
import { ACTIVITY_PAGE } from "@gtmsync/core/view/activity";
import type { ActivityLine, ActivityQuery, ActivityView } from "@gtmsync/core/view/activity";
import { count, dayWords, n } from "@gtmsync/core/view/words";
import { safeHref } from "@gtmsync/core/web/page";
import { Avatar } from "./ui/avatar";
import { Segment, Segments } from "./ui/segment";
import { Mark, lineMark, markOf } from "./marks";
import { OpenLink } from "./book/open";
import { tidyLine, tidySub } from "@/lib/tidy";
import { Empty, FirstRun } from "./shell";

/** The tools drawn as chips before "more": the busiest. */
const WAYS_SHOWN = 6;

function Row({ l, time, cur, open }: { l: ActivityLine; time: string; cur: string | null; open: (key: string) => string }) {
  const mark = lineMark(l.tool, l.channel);
  const said = l.quoted ? l.quote : null;
  return (
    <li>
      <OpenLink href={open(l.key)} current={cur === l.key} className="act-row">
        <time dateTime={l.at}>{time}</time>
        <span className="act-who"><Avatar name={l.name} size={22} src={l.avatar && safeHref(l.avatar)} /><b className="truncate">{l.name}</b></span>
        <span className="act-line">
          <Mark way={mark} />
          <span className="truncate"><span data-theirs={l.theirs ? "" : undefined}>{tidyLine(l.act)}</span>{(said ?? l.quote) && <span className="text-ink-2"> · {said ? <q>{tidyLine(said)}</q> : tidyLine(l.quote ?? "")}</span>}</span>
        </span>
        <span className="act-sub truncate">{tidySub(l.sub)}</span>
        {l.owner ? <Avatar name={l.owner.name} src={l.owner.avatar && safeHref(l.owner.avatar)} size={20} labelled /> : <span />}
      </OpenLink>
    </li>
  );
}

/** One line per thing that happened, grouped by day; a filter per tool, "They said", and a search by person. */
export function ActivityList({ a, cur, open, filter, setup = "" }: { a: ActivityView; cur: string | null; open: (key: string) => string; filter: (patch: Partial<ActivityQuery>) => string; /** The line to paste, for a workspace where nothing has landed. */ setup?: string }) {
  const now = new Date(a.at);
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: a.timezone });
  const days: { day: string; lines: ActivityLine[] }[] = [];
  for (const l of a.lines) {
    const day = dayWords(new Date(l.at), now, a.timezone);
    if (days.at(-1)?.day === day) days.at(-1)!.lines.push(l);
    else days.push({ day, lines: [l] });
  }
  if (!a.total) return <FirstRun icon={Pulse} title="Nothing has happened yet" setup={setup} held={a.people}>Every call, email and message becomes one dated line here, the moment your assistant or a channel logs it.</FirstRun>;
  const shown = a.ways.slice(0, WAYS_SHOWN);
  const picked = a.q.way && !shown.some((w) => w.way === a.q.way) ? a.ways.filter((w) => w.way === a.q.way) : [];
  return (
    <div className="pb-[var(--s-8)]">
      <div className="toolbar wraps">
        <nav aria-label="Through which tool" className="flex min-w-0 flex-wrap items-center gap-0.5">
          <Segment href={filter({ way: null, theirs: false })} on={!a.q.way && !a.q.theirs} count={a.total}>Everything</Segment>
          <Segment href={filter({ theirs: !a.q.theirs })} on={a.q.theirs} count={a.theirs}>They said</Segment>
          {[...shown, ...picked].map((w) => (
            <Segment key={w.way} href={filter({ way: a.q.way === w.way ? null : w.way })} on={a.q.way === w.way} count={w.count}><Mark way={w.way} className="size-3.5" />{markOf(w.way).name}</Segment>
          ))}
          {a.ways.length > shown.length + picked.length && <span className="px-2 text-xs text-ink-3" title={a.ways.slice(WAYS_SHOWN).map((w) => `${markOf(w.way).name} ${w.count}`).join(", ")}>+{count(a.ways.length - shown.length - picked.length, "tool", "tools")}</span>}
        </nav>
        {(a.members.length > 1 || a.q.by) && (
          <Segments label="By which member">
            <Segment href={filter({ by: null })} on={!a.q.by}>Everyone</Segment>
            {a.members.map((m) => (
              <Segment key={m.key} href={filter({ by: a.q.by === m.key ? null : m.key })} on={a.q.by === m.key} count={m.count}><Avatar name={m.name} src={m.avatar && safeHref(m.avatar)} size={16} labelled />{m.name.split(/\s+/)[0]}</Segment>
            ))}
          </Segments>
        )}
        <form method="get" action="/activity" role="search" className="find">
          <Search aria-hidden="true" />
          {a.q.way && <input type="hidden" name="way" value={a.q.way} />}
          {a.q.by && <input type="hidden" name="by" value={a.q.by} />}
          {a.q.theirs && <input type="hidden" name="theirs" value="1" />}
          <input name="q" type="search" defaultValue={a.q.q} placeholder="Filter by person" aria-label="Filter by a person’s name, company or email" />
          <kbd aria-hidden="true">/</kbd>
        </form>
      </div>
      {!a.lines.length ? (
        <Empty icon={Pulse} title="Nothing matches these filters" action={<p><Link className="link" href="/activity">Show everything</Link></p>} />
      ) : (
        <div className="act">
          {days.map((d) => (
            <section key={d.day} aria-label={d.day}>
              <h2>{d.day}<span>{n(d.lines.length)}</span></h2>
              <ol>{d.lines.map((l, i) => <Row key={`${l.key}-${l.at}-${i}`} l={l} time={clock.format(new Date(l.at))} cur={cur} open={open} />)}</ol>
            </section>
          ))}
          {a.found > a.lines.length && (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-3 text-sm text-ink-3">
              <Link className="link font-medium text-ink" href={filter({ shown: a.lines.length + ACTIVITY_PAGE })} scroll={false}>Show {n(Math.min(ACTIVITY_PAGE, a.found - a.lines.length))} older</Link>
              <span>{n(a.found - a.lines.length)} not shown.</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
