import { LifeBuoy } from "lucide-react";
import type { SupportLineView, SupportView } from "@gtmsync/core/view/support";
import { agoShort, plannedWords, safeHref } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { Avatar } from "./ui/avatar";
import { Mark } from "./ring";
import { OpenLink } from "./open";
import { Empty, FirstRun } from "./shell";

/** One open request: who asks, what, whose turn it is and for how long, since when, what it is, whose it is. */
function Row({ l, now, tz, cur, open }: { l: SupportLineView; now: Date; tz: string; cur: string | null; open: (key: string) => string }) {
  const ours = l.waitingOn === "us";
  return (
    <li className="ppl-item sup-item" data-current={cur === l.key ? "" : undefined}>
      <span className="sup-who">
        <OpenLink href={open(l.key)} current={cur === l.key} className="ppl-row sup-row">{l.name}</OpenLink>
        {l.company && <span className="ppl-sub">{l.company}</span>}
      </span>
      <span className="sup-ask">
        <span title={l.channelWords}><Mark way={l.channel} /></span>
        <span className="min-w-0">
          <span className="sup-asked">{l.asked}</span>
          {l.next && <span className="ppl-sub">{plannedWords(l.next, l.asked, now, tz)}</span>}
        </span>
      </span>
      <span className="sup-on" data-ours={ours ? "" : undefined}><i>On </i>{ours ? "Us" : "Them"}</span>
      <span className="sup-wait" data-late={ours && l.late ? "" : undefined} data-quiet={ours ? undefined : ""} title={ours ? `Waiting on us ${l.waited}, working hours` : "We answered"}>{ours ? l.waited : "answered"}</span>
      <time className="sup-age" dateTime={l.since} title={`Open since ${new Date(l.since).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: tz })}`}><i>opened </i>{agoShort(new Date(l.since), now, tz)}</time>
      <span className="sup-tags">
        {l.churnRisk && <span className="chip" data-warn="" title={l.churnRisk.join("; ")}>Churn risk</span>}
        <span className="chip" data-warn={l.severity === "blocked" ? "" : undefined}>{l.severity}</span>
        {l.kind && <span className="chip" data-warn={l.decide ? "" : undefined} title={l.decision ? `${l.decision.verdict} by ${l.decision.by?.name ?? "a member"}: ${l.decision.what}` : l.decide ? "A member decides before anything is planned or sent" : undefined}>{l.kind.replace("_", " ")}</span>}
        {l.missing.length > 0 && <span className="chip" data-outline="" title={l.missing.join("; ")}>unverified</span>}
      </span>
      <span className="ppl-owner">{l.owner && <Avatar name={l.owner.name} src={l.owner.avatar && safeHref(l.owner.avatar)} className="size-5 text-[9px]" />}</span>
    </li>
  );
}

/** The Support tab: whoever waits on an answer, who it waits on and for how long; a line opens the same panel. */
export function Support({ support: s, cur, open, setup = "" }: { support: SupportView; cur: string | null; open: (key: string) => string; /** The line to paste, for a workspace with nobody in it. */ setup?: string }) {
  const now = new Date(s.at);
  const table = (lines: SupportLineView[], label: string) => (
    <div className="ppl sup" role="table" aria-label={label}>
      <div className="ppl-head sup-head" role="row">
        {["Who", "Request", "On", "Waited", "Opened", "Tags"].map((h) => <span key={h} role="columnheader">{h}</span>)}
        <span role="columnheader" className="ppl-owner">By</span>
      </div>
      <ol>{lines.map((l) => <Row key={l.key} l={l} now={now} tz={s.timezone} cur={cur} open={open} />)}</ol>
    </div>
  );
  if (s.nobody) return <FirstRun icon={LifeBuoy} title="Requests land here, with how long they have waited" setup={setup}>When a customer asks for help, your AI opens a request: who asks, whose turn it is, since when, and whose it is. It starts with your AI knowing your people.</FirstRun>;
  if (!s.decide.length && !s.list.length && !s.unverified.length) return <Empty icon={LifeBuoy} title="Nobody is waiting on you.">Every request has its answer. A new one lands here the moment somebody asks, with how long they have waited and whose it is.</Empty>;
  return (
    <div className="grid gap-[var(--s-6)] pb-[var(--s-9)]">
      {s.decide.length > 0 && (
        <section>
          <h2 className="sup-title">Needs your decision<span>{n(s.decide.length)} case{s.decide.length > 1 ? "s" : ""} a member decides; nothing is planned or sent before</span></h2>
          {table(s.decide, "Needs your decision")}
        </section>
      )}
      {s.list.length > 0 && (
        <section>
          {(s.decide.length > 0 || s.unverified.length > 0) && <h2 className="sup-title">Open requests<span>{n(s.list.length)}</span></h2>}
          {table(s.list, "Open requests")}
        </section>
      )}
      {s.unverified.length > 0 && (
        <section>
          <h2 className="sup-title">Customer unverified<span>{n(s.unverified.length)} with an open request and a proof missing; not on the board either</span></h2>
          {table(s.unverified, "Customer unverified")}
        </section>
      )}
    </div>
  );
}
