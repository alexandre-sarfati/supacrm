import { ChevronDown, Sunrise } from "lucide-react";
import type { TodayItem, TodayView } from "@gtmsync/core/view/today";
import { agoShort, safeHref } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { Avatar } from "./ui/avatar";
import { OpenLink } from "./book/open";
import { Empty, FirstRun } from "./shell";

/** Rows shown of a group before the rest is folded. */
const SHOWN = 5;

type Ctx = { now: Date; tz: string; cur: string | null; open: (key: string) => string };

/** One person: who, what was said last by each side, and the one step with the fact it rests on. */
function Row({ x, c }: { x: TodayItem; c: Ctx }) {
  const when = (at: string) => agoShort(new Date(at), c.now, c.tz);
  return (
    <OpenLink href={x.href ?? c.open(x.key)} current={c.cur === x.key} className="today-row" find={`${x.name} ${x.sub ?? ""}`}>
      <Avatar name={x.name} size={28} src={x.avatar && safeHref(x.avatar)} />
      <span className="today-main">
        <span className="today-head">
          <b>{x.name}</b>
          {x.sub && <span className="today-sub">{x.sub}</span>}
          {x.amount && !x.ours?.words.includes(x.amount) && <span className="chip">{x.amount}</span>}
          {x.draft && <span className="verdict" data-tone="go">Reply written</span>}
        </span>
        {x.hold && <span className="today-hold" data-tone="hold"><b>Hold:</b> {x.hold}</span>}
        {x.their?.words && <span className="today-said" data-theirs={x.their.quoted ? "" : undefined}>{x.their.quoted ? `“${x.their.words}”` : x.their.words}<span className="today-when">{x.their.quoted ? `${x.name.split(" ")[0]} · ` : ""}{x.their.channel} · {when(x.their.at)}</span></span>}
        {x.ours?.words && <span className="today-said">{x.ours.words}<span className="today-when">{x.ours.who} · {x.ours.channel} · {when(x.ours.at)}</span></span>}
        <span className="today-step"><b>{x.step}</b>{x.why && <span>{x.why}</span>}</span>
      </span>
      {x.owner && <Avatar name={x.owner.name} src={x.owner.avatar && safeHref(x.owner.avatar)} size={20} labelled />}
    </OpenLink>
  );
}

export function Today({ today, cur, open, setup }: { today: TodayView; cur: string | null; open: (key: string) => string; setup: string }) {
  const c: Ctx = { now: new Date(today.at), tz: today.timezone, cur, open };
  if (today.nobody) return <FirstRun icon={Sunrise} title="Your day appears here" setup={setup}>Who wrote and waits for you, who went quiet after your answer, what you promised for today.</FirstRun>;
  const shown = today.groups.filter((g) => g.items.length > 0 || g.said);
  if (!shown.length) return <Empty icon={Sunrise} title="Nothing waits on you">No reply to answer, nobody gone quiet after yours, no reminder due.</Empty>;
  return (
    <div className="today">
      {shown.map((g) => (
        <section key={g.id} aria-labelledby={`today-${g.id}`}>
          <h2 id={`today-${g.id}`}>{g.title}<span>{n(g.count)}</span></h2>
          {g.note && <p>{g.note}</p>}
          {g.items.slice(0, g.id === "ready" ? g.items.length : SHOWN).map((x) => <Row key={x.key} x={x} c={c} />)}
          {g.more.length > 0 && <p>{g.more.map((m) => <a key={m.href} className="link mr-3" href={m.href}>{m.label}</a>)}</p>}
          {g.id !== "ready" && g.items.length > SHOWN && (
            <details className="fold">
              <summary>{n(g.items.length - SHOWN)} more<ChevronDown aria-hidden="true" className="chev" /></summary>
              {g.items.slice(SHOWN).map((x) => <Row key={x.key} x={x} c={c} />)}
              {g.count > g.items.length && <p>{n(g.count - g.items.length)} others: find them on <a className="link" href="/people">People</a>.</p>}
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
