import { LifeBuoy } from "lucide-react";
import type { SupportLineView, SupportView } from "@gtmsync/core/view/support";
import { plannedWords, safeHref } from "@gtmsync/core/web/page";
import { n } from "@gtmsync/core/view/words";
import { cn } from "@/lib/utils";
import { Avatar } from "./ui/avatar";
import { Badge } from "./ui/badge";
import { Card, Label } from "./ui/card";
import { ChannelIcon } from "./channel";
import { OpenLink } from "./open";
import { Empty } from "./shell";

const GRID = "md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_56px_128px_minmax(0,1fr)_28px] md:items-center md:gap-4";

function Row({ l, now, tz, cur, open }: { l: SupportLineView; now: Date; tz: string; cur: string | null; open: (key: string) => string }) {
  const on = cur === l.key;
  return (
    <OpenLink href={open(l.key)} current={on} className={cn("block border-t border-line px-4 py-3 text-[13px] transition-colors first:border-t-0 hover:bg-wash/60", GRID, on && "bg-wash")}>
      <span className="flex min-w-0 flex-col">
        <b className="truncate font-medium text-ink">{l.name}</b>
        <span className="truncate text-[13px] text-ink-2">{l.company ?? "\u00a0"}</span>
      </span>
      <span className="mt-1.5 flex min-w-0 items-start gap-2 md:mt-0">
        <ChannelIcon channel={l.channel} words={l.channelWords} className="mt-0.5" />
        <span className="min-w-0">
          <span className="line-clamp-1 text-ink">{l.asked}</span>
          {l.next && <span className="line-clamp-1 text-[13px] text-ink-3">{plannedWords(l.next, l.asked, now, tz)}</span>}
        </span>
      </span>
      <span className="mt-2 inline-flex gap-3 md:mt-0 md:contents">
        <span className={l.waitingOn === "us" ? "font-medium text-ink" : "text-ink-3"}><span className="md:hidden text-ink-3">On </span>{l.waitingOn === "us" ? "Us" : "Them"}</span>
        <span className={cn("text-[13px] whitespace-nowrap tabular-nums", l.waitingOn === "them" ? "text-ink-3" : l.late ? "font-medium text-rule-ink" : "text-ink-2")} title={l.waitingOn === "us" ? `Waiting on us ${l.waited}, working hours` : "We answered"}>{l.waitingOn === "us" ? l.waited : "answered"}</span>
      </span>
      <span className="mt-2 flex flex-wrap gap-1 md:mt-0">
        {l.churnRisk && <Badge title={l.churnRisk.join("; ")}>Churn risk</Badge>}
        <Badge tone={l.severity === "blocked" ? "amber" : "neutral"}>{l.severity}</Badge>
        {l.kind && <Badge tone={l.decide ? "amber" : "neutral"} title={l.decision ? `${l.decision.verdict} by ${l.decision.by?.name ?? "a member"}: ${l.decision.what}` : l.decide ? "A member decides before anything is planned or sent" : undefined}>{l.kind.replace("_", " ")}</Badge>}
        {l.missing.length > 0 && <Badge tone="outline" title={l.missing.join("; ")}>unverified</Badge>}
      </span>
      <span className="hidden md:block">{l.owner && <Avatar name={l.owner.name} src={l.owner.avatar && safeHref(l.owner.avatar)} />}</span>
    </OpenLink>
  );
}

/** The Support tab: whoever waits on an answer, who it waits on and for how long; a line opens the same panel. */
export function Support({ support: s, cur, open }: { support: SupportView; cur: string | null; open: (key: string) => string }) {
  const now = new Date(s.at);
  const row = (l: SupportLineView) => <Row key={l.key} l={l} now={now} tz={s.timezone} cur={cur} open={open} />;
  if (!s.decide.length && !s.list.length && !s.unverified.length) return <Empty icon={LifeBuoy} title="Nobody is waiting on you.">Every request has its answer.</Empty>;
  return (
    <div className="space-y-8 px-4 pb-12 sm:px-8">
      {s.decide.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-medium text-ink">
            Needs your decision <span className="font-normal text-ink-3"> · {n(s.decide.length)} case{s.decide.length > 1 ? "s" : ""} a member decides; nothing is planned or sent before</span>
          </h2>
          <Card className="overflow-hidden">{s.decide.map(row)}</Card>
        </section>
      )}
      {s.list.length > 0 && (
        <Card className="overflow-hidden">
          <div className={cn("hidden border-b border-line bg-wash/50 px-4 py-2", GRID)}>
            {["Who", "Request", "On", "Waited", "Tags", ""].map((h) => <Label key={h}>{h}</Label>)}
          </div>
          {s.list.map(row)}
        </Card>
      )}
      {s.unverified.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-medium text-ink">
            Customer unverified <span className="font-normal text-ink-3"> · {n(s.unverified.length)} with an open request and a proof missing; not on the board either</span>
          </h2>
          <Card className="overflow-hidden">{s.unverified.map(row)}</Card>
        </section>
      )}
    </div>
  );
}
