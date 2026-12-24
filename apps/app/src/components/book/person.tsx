import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Globe, Sparkles, X } from "lucide-react";
import Link from "next/link";
import type { ContactView, PersonView, TimelineLine } from "@gtmsync/core/view/person";
import { agoShort, safeHref, STORY_VISIBLE, waitingWords } from "@gtmsync/core/web/page";
import { amountWords, dayWords, deadlineWords, firstSentence } from "@gtmsync/core/view/words";
import { act } from "@/app/people/actions";
import { MOVE_CHOICES, nextMove } from "@/lib/moves";
import { cn } from "@/lib/utils";
import { Avatar } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { buttonVariants } from "../ui/button";
import { Sheet } from "../ui/sheet";
import { Mark, Tile, lineMark, markOf } from "../marks";
import { CopyButton } from "../copy";
import { BesideSheet, BookKeys, OpenLink, OpenProvider, PanelKeys, SheetSkeleton, SheetSlot } from "./open";
import { StoryFilter } from "./story-filter";
import { PersonMenu } from "./person-menu";
import { draftToCopy } from "@gtmsync/core/view/lists";
import { Draft } from "./contact";
import { MovePerson } from "./move";
import { NowActions } from "./now";

const more = "text-sm text-ink-2 hover:text-ink [&[open]>summary]:mb-3";

/** Where a way to reach them was seen: what a member or their assistant wrote is stored under `founder`, said "added by hand". */
const sourceWords = (source: string) => (source === "founder" ? "added by hand" : source);

function Block({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="label-mono">{label}</h3>
        {note && <span className="text-sm text-ink-3">{note}</span>}
      </div>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-row overflow-hidden rounded-lg border border-row bg-surface">
      {rows.map(([k, v], i) => (
        <div key={`${k}-${i}`} className="flex items-baseline justify-between gap-4 px-3 py-1.5 text-sm">
          <dt className="shrink-0 text-ink-2">{k.slice(0, 1).toUpperCase() + k.slice(1)}</dt>
          <dd className="min-w-0 text-right text-ink [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const muted = (text: string) => <p className="text-sm text-ink-3">{text}</p>;

/** The mark a line wears: its tool when known, else its channel, else what kind of line it is. */
const markOfLine = (l: TimelineLine) => lineMark(l.tool, l.channel ?? (l.kind === "touch" ? "chat" : l.kind === "brief" ? "brief" : l.kind === "signal" ? "signal" : "product"));

/** Whether a line has more than its head shows: a note longer than its first sentence, or a recorded call. */
const hasMore = (l: TimelineLine) => Boolean(l.evidence || (l.note && firstSentence(l.note) !== l.note.trim()));

/** A line's head: who did what (bold when they did), the tool it went through, and what was said in italic on one line. */
function Head({ l }: { l: TimelineLine }) {
  const tool = l.tool ? markOf(lineMark(l.tool, l.channel)).name : null;
  // The tool, unless the act already names it ("Maya wrote on WhatsApp"); a line that is not a conversation keeps its grey words.
  const via = tool ? ((l.act ?? l.title).includes(tool) ? null : tool) : l.kind === "touch" ? null : l.detail;
  // A call's note, a proposal or a tool's record is a fact ("USD 38,400"), not somebody's words: no quote marks.
  const fact = !l.quoted;
  return (
    <span className="block min-w-0">
      <span className="block">
        <span className={cn("text-ink", l.from === "them" && "font-semibold")}>{l.act ?? l.title}</span>
        {via && <span className="text-ink-3"> · {via}</span>}
      </span>
      {l.quote && (fact ? <span className="story-quote story-fact">{amountWords(l.quote.slice(0, 1).toUpperCase() + l.quote.slice(1))}</span> : <q className="story-quote">{l.quote}</q>)}
    </span>
  );
}

/** One thing that happened per line: its tool's tile with an arrow for who it came from, the line in the page's voice, the day; a click on the row opens the whole note. */
function Story({ rows, day }: { rows: Row[]; day: (iso: string) => string }) {
  return (
    <ol className="story">
      {rows.map((l, i) => {
        if ("group" in l) return <Talk key={`${l.group[0]!.at}-${i}`} lines={l.group} day={day} />;
        const Dir = l.from === "them" ? ArrowDownLeft : l.from === "us" && l.kind === "touch" ? ArrowUpRight : null;
        return (
          <li key={`${l.at}-${i}`} data-way={markOfLine(l)} data-from={l.from} data-said={l.said ? "" : undefined}>
            <span className="story-tile">
              <Tile way={markOfLine(l)} size={24} />
              {Dir && <span className="story-dir" title={l.from === "them" ? "From them" : "From your side"}><Dir aria-hidden="true" /></span>}
            </span>
            {hasMore(l) ? (
              <details className="story-line">
                <summary>
                  <Head l={l} />
                  <ChevronDown aria-hidden="true" className="story-chev" />
                </summary>
                {l.note && <p className="mt-2 rounded-lg bg-wash px-4 py-3 text-sm whitespace-pre-wrap text-ink-2">{l.note}</p>}
                {l.evidence?.recording && (
                  <a href={l.evidence.recording} target="_blank" rel="noreferrer" className="link mt-2 inline-flex min-h-8 pointer-coarse:min-h-11 items-center text-sm">
                    Recording
                  </a>
                )}
                {l.evidence?.transcript && (
                  <details className="mt-2">
                    <summary className="inline-flex min-h-8 pointer-coarse:min-h-11 cursor-pointer items-center text-sm text-ink-3 hover:text-ink">Transcript</summary>
                    <p className="mt-2 max-h-80 overflow-y-auto rounded-lg bg-wash px-4 py-3 text-sm whitespace-pre-wrap text-ink-2">{l.evidence.transcript}</p>
                  </details>
                )}
              </details>
            ) : (
              <div className="story-line">
                <Head l={l} />
              </div>
            )}
            <time dateTime={l.at}>{day(l.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}

/** Channels where one talk is many short lines: a day of them reads as one row. */
const CHATTY = new Set(["whatsapp", "linkedin", "chat"]);
type Row = TimelineLine | { group: TimelineLine[] };

/** The story as rows: consecutive messages of one day on one chatty channel are one row, opened on demand; everything else is its own. */
function rowsOf(lines: TimelineLine[], day: (iso: string) => string): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < lines.length; ) {
    const l = lines[i]!;
    let j = i + 1;
    if (l.kind === "touch" && l.quoted && l.channel && CHATTY.has(l.channel)) while (j < lines.length && lines[j]!.kind === "touch" && lines[j]!.quoted && lines[j]!.channel === l.channel && markOfLine(lines[j]!) === markOfLine(l) && day(lines[j]!.at) === day(l.at)) j++;
    rows.push(j - i > 1 ? { group: lines.slice(i, j) } : l);
    i = j;
  }
  return rows;
}

/** A day's messages on one channel as one row: how many, the fullest thing said (their words first), and every line behind it. */
function Talk({ lines, day }: { lines: TimelineLine[]; day: (iso: string) => string }) {
  const first = lines[0]!;
  const way = markOfLine(first);
  // What the day was about: the fullest thing they said, else the fullest thing we did ("ok" says nothing of a day).
  const fullest = (of: TimelineLine[]) => of.reduce<TimelineLine | undefined>((best, l) => (l.quote && l.quote.length > (best?.quote?.length ?? 0) ? l : best), undefined);
  const gist = fullest(lines.filter((l) => l.from === "them")) ?? fullest(lines);
  const theirs = lines.some((l) => l.from === "them");
  return (
    <li data-way={way} data-from={theirs ? "them" : "us"} data-said={lines.some((l) => l.said) ? "" : undefined}>
      <span className="story-tile"><Tile way={way} size={24} /></span>
      <details className="story-line">
        <summary>
          <span className="block min-w-0">
            <span className={cn("block text-ink", theirs && "font-semibold")}>{lines.length} messages on {markOf(way).name}</span>
            {gist?.quote && <q className="story-quote">{gist.quote}</q>}
          </span>
          <ChevronDown aria-hidden="true" className="story-chev" />
        </summary>
        <Story rows={lines} day={day} />
      </details>
      <time dateTime={first.at}>{day(first.at)}</time>
    </li>
  );
}

function Stories({ lines, day }: { lines: TimelineLine[]; day: (iso: string) => string }) {
  const rows = rowsOf(lines, day);
  return (
    <>
      <Story rows={rows.slice(0, STORY_VISIBLE)} day={day} />
      {rows.length > STORY_VISIBLE && (
        <details data-rest className={cn(more, "mt-2")}>
          <summary className="inline-flex min-h-8 cursor-pointer items-center">Show all {lines.length}</summary>
          <Story rows={rows.slice(STORY_VISIBLE)} day={day} />
        </details>
      )}
    </>
  );
}

const KIND_WAY = { phone: "call", email: "email", linkedin: "linkedin", site: "site", whatsapp: "whatsapp" } as const;

/**
 * THE ROW'S IDS: every way to reach them as one chip each (the site's sheet: its mark, the id in mono). The one used
 * first of a kind is lit; one the founder has not said yes to is dashed; who saw it, when and how sure, on hover.
 */
function Ids({ points, day, suggested = false }: { points: ContactView[]; day: (iso: string) => string; suggested?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {points.map((c) => {
        const lit = !suggested && c.best && points.some((o) => o !== c && o.kind === c.kind);
        const from = c.seen.map((x) => `${sourceWords(x.source)} ${day(x.at)}${x.confidence === "sure" ? "" : `, ${x.confidence}`}`).join(" · ");
        const all = [lit ? "Used first" : "", ...c.seen.map((x) => `${sourceWords(x.source)} ${day(x.at)}, ${x.confidence}${x.detail ? ` (${x.detail})` : ""}`), c.heldBy.length ? `Also on ${c.heldBy.length === 1 ? "another person" : `${c.heldBy.length} others`}` : ""].filter(Boolean).join("\n");
        const body = (
          <>
            <Mark way={c.whatsapp && c.kind === "phone" ? "whatsapp" : KIND_WAY[c.kind]} />
            <span className="min-w-0">
              <span className="block truncate">{c.href ? c.value.replace(/^https?:\/\/(www\.)?/, "") : `WhatsApp id ${c.value}`}{c.whatsapp && c.kind !== "whatsapp" ? " · WhatsApp" : ""}</span>
              {(from || lit || c.heldBy.length > 0) && <span className="block truncate font-sans text-sm leading-4 opacity-70">{[lit ? "used first" : "", from, c.heldBy.length > 0 ? `also on ${c.heldBy.length === 1 ? "another person" : `${c.heldBy.length} others`}` : ""].filter(Boolean).join(" · ")}</span>}
            </span>
          </>
        );
        const cls = cn("id-chip", suggested && "border-dashed !border-row bg-transparent", c.heldBy.length > 0 && "!border-rule/50");
        return (
          <li key={`${c.kind}-${c.value}`} className="max-w-full min-w-0" title={all || undefined}>
            {c.href ? <a className={cls} data-best={lit ? "" : undefined} href={safeHref(c.href)} target={c.kind === "phone" || c.kind === "email" ? undefined : "_blank"} rel="noreferrer">{body}</a> : <span className={cls} data-best={lit ? "" : undefined}>{body}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function Panel({ p, me }: { p: PersonView; me: string | null }) {
  const now = new Date(p.at);
  const tz = p.timezone;
  const day = (iso: string) => dayWords(new Date(iso), now, tz);
  const h = p.header;
  const s = p.support;
  const r = s?.request;
  const about = h.about.slice(1);
  const due = p.next && deadlineWords(new Date(p.next.at), now, tz);
  const deadline = p.score.deadline && deadlineWords(new Date(p.score.deadline.at), now, tz);
  // Every id the book holds; what the header alone knows (a record's own email, phone or profile no source has dated) is an id too.
  const has = (kind: ContactView["kind"]) => p.contact.points.some((c) => c.kind === kind);
  const bare = (kind: ContactView["kind"], value: string | null, href: string): ContactView[] => (value && !has(kind) ? [{ kind, value, href, best: true, whatsapp: false, seen: [], heldBy: [] }] : []);
  const ids = [...p.contact.points, ...bare("email", h.email, `mailto:${h.email}`), ...bare("phone", h.phone, `tel:${(h.phone ?? "").replace(/[^+\d]/g, "")}`), ...bare("linkedin", h.linkedinUrl ? "LinkedIn" : null, h.linkedinUrl ?? "")];
  // WhatsApp's internal id of their chat is for a tool, not a person: with a phone number beside it, it is folded.
  const fold = (c: ContactView) => c.kind === "whatsapp" && ids.some((o) => o.kind === "phone");
  const [shownIds, foldedIds] = [ids.filter((c) => !fold(c)), ids.filter(fold)];
  const last = p.timeline.find((l) => l.kind === "touch");
  const ask = `Brief me on ${h.name}: what did ${h.name.split(" ")[0]} say last, and what should I do next?`;
  // The story by tool: each way they were talked to, with how many lines came through it.
  const byWay = new Map<string, number>();
  for (const l of p.timeline) byWay.set(markOfLine(l), (byWay.get(markOfLine(l)) ?? 0) + 1);
  const storyWays = [...byWay].map(([way, count]) => ({ way, name: markOf(way).name, count })).sort((a, b) => b.count - a.count);
  // A fact the book holds; none at all, and the panel shows no empty frame.
  const facts: [string, React.ReactNode][] = [
    ...(about.length ? [["about", about.join(" · ")] as [string, React.ReactNode]] : []),
    ...(p.readsProduct ? [["priority", <span key="s"><b className="font-mono">{p.score.total}</b><span className="text-ink-3"> of {p.score.max}</span></span>] as [string, React.ReactNode]] : []),
    ...(p.readsProduct ? p.score.parts : []).map((x): [string, React.ReactNode] => [x.label, <span key={x.label} className="font-mono">{x.points > 0 ? `+${x.points}` : String(x.points)}</span>]),
    ...(s ? s.proofs.map((x): [string, React.ReactNode] => { const [k, ...v] = x.split(": "); return [`${k} proof`, v.join(": ")]; }) : []),
  ];
  const tone = p.next && (p.next.late ? "late" : due!.short === "today" ? "today" : undefined);
  // A step nobody's words and no reminder name (a trial to help, a proposal to ask about): said as on Today.
  const step = !p.turn && !p.next ? p.act?.what : undefined;
  const nextRow = Boolean(p.next) || !me || !(p.act || p.draft);
  // The ranking's reason may say the opposite of the step (hold before a first charge): the step stands alone.
  // Once you wrote last, the ranking's reason speaks of the message you have answered.
  // No turn says their words when they are old: the list's copy of them stands over the draft that answers it.
  const theirWords = p.draft && !p.turn ? p.answer : null;
  const told = Boolean(p.turn || theirWords);
  const whyRow = !step && (Boolean(deadline) || (!told && last?.from !== "us"));
  return (
    <>
      <div className="px-5 pt-1 pb-3">
        <div className="flex items-center gap-3">
          <Avatar name={h.name} size={44} src={h.avatar && safeHref(h.avatar)} />
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-[-0.01em] text-ink [overflow-wrap:anywhere]">{h.name}</h2>
            {h.sub && <p className="text-sm text-ink-2">{h.sub}</p>}
          </div>
        </div>
        {(p.stage || h.about[0] || s || p.personal) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {p.stage && <Badge tone="outline">{p.stage.title}</Badge>}
            {h.about[0] && <Badge>{h.about[0]}</Badge>}
            {s?.churnRisk && <Badge title={s.churnRisk.join("; ")}>Churn risk</Badge>}
            {s && (s.inLane ? <Badge>In support</Badge> : !s.verified ? <Badge title={s.proofs.join("; ")}>Customer unverified</Badge> : null)}
            {p.personal && <Badge title="Nothing is read, written or planned from it. Take it back from the menu.">{p.personal.whole ? "Personal" : `${p.personal.channels.join(", ")}: personal`}</Badge>}
          </div>
        )}
        {p.personal && <p className="mt-2 text-xs text-ink-3">{p.personal.whole ? "Personal, not business" : `${p.personal.channels.join(", ")} with them is personal`}: said by {p.personal.by?.name.split(/\s+/)[0] ?? "a member"} {day(p.personal.at)}. Off {p.personal.whole ? "the board and the to-do" : "their story"}; nothing is read from it.</p>}
      </div>

      {/* WHERE YOU ARE, in one look: the last thing said, the reminder, why now. */}
      {p.hold && <p className="ct-hold mx-5 mt-3" data-tone="hold" role="note"><b>Hold:</b> {p.hold}</p>}
      {p.turn && (
        <div className="today-turn">
          <b>{p.turn.step}</b>
          <span>{p.turn.why}</span>
          {p.turn.said.words && <p>{p.header.name.split(" ")[0]} wrote: <q>{p.turn.said.words}</q></p>}
          {p.turn.ours?.words && <p>{p.turn.ours.who} answered: <q>{p.turn.ours.words}</q></p>}
        </div>
      )}
      {step && <div className="today-turn"><b>{step}</b></div>}
      {theirWords && <div className="today-turn"><p>{p.header.name.split(" ")[0]} wrote: <q>{theirWords}</q></p></div>}
      {p.draft && <div className="today-draft"><h3>{p.hold ? "Draft on hold, not sent" : "Draft ready, not sent"}</h3><Draft text={p.draft} copy={draftToCopy(p.draft, p.hold)} /></div>}
      {me && <NowActions key={p.key} act={act} on={Boolean(p.act || p.draft)} k={p.key} channel={p.act?.channel ?? "email"} today={p.day} what={p.act?.what ?? "Follow up"} />}
      {p.persona && (
        <p className="today-persona"><b>{p.persona.name}</b>{p.persona.line && <span> · {p.persona.line}</span>}{p.persona.asks && <span className="today-asks">Open with: {p.persona.asks}</span>}</p>
      )}
      {/* The box above says the last words both ways and why it is your turn; its buttons set a reminder. */}
      {(!told || nextRow || whyRow) && (
        <dl className="now">
          {!told && <div>
            <dt>Last</dt>
            <dd>{last ? <><Tile way={markOfLine(last)} size={20} /><Head l={last} /><time dateTime={last.at}>{agoShort(new Date(last.at), now, tz)}</time></> : <span className="text-ink-3">Nothing yet. Every call, email and message becomes one dated line in their story.</span>}</dd>
          </div>}
          {nextRow && <div data-tone={tone}>
            <dt>Next</dt>
            <dd>
              {p.next ? (
                <>
                  <Tile way={p.next.channel} size={20} />
                  <span className="block min-w-0">
                    <span className="block"><b className="now-due">{due!.text.replace(/^./, (ch) => ch.toUpperCase())}</b><span className="text-ink-3"> · {p.next.channelWords}</span></span>
                    {p.next.note && <span className="block whitespace-pre-wrap text-ink">{p.next.note}</span>}
                  </span>
                  {p.next.owner ? <Avatar name={p.next.owner.name} src={p.next.owner.avatar && safeHref(p.next.owner.avatar)} size={20} labelled /> : <span />}
                </>
              ) : <span className="text-ink-3">No reminder. Tell your assistant what to remind you of.</span>}
            </dd>
          </div>}
          {whyRow && <div>
            <dt>Why</dt>
            <dd><span>{p.score.why}{deadline && <span className={deadline.late ? "text-rule-ink" : "text-ink-3"}> · {deadline.text}</span>}</span></dd>
          </div>}
        </dl>
      )}

      <div className="px-5 pt-4 pb-4">
        <div>
          {ids.length > 0 ? <Ids points={shownIds} day={day} /> : muted("No email, number or profile yet. Your assistant adds each one the moment it sees it.")}
          {foldedIds.length > 0 && (
            <details className={cn(more, "mt-2")}>
              <summary className="inline-flex min-h-8 pointer-coarse:min-h-11 cursor-pointer items-center text-sm">{foldedIds.length === 1 ? "1 more id" : `${foldedIds.length} more ids`}, for your tools</summary>
              <Ids points={foldedIds} day={day} />
            </details>
          )}
          {p.contact.suggestions.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm text-ink-2">Suggested, not used until you say yes:</p>
              <Ids points={p.contact.suggestions} day={day} suggested />
            </div>
          )}
          {(h.site || p.links.length > 0) && (
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {h.site && !ids.some((c) => c.kind === "site") && <a className="link inline-flex min-h-8 pointer-coarse:min-h-11 items-center gap-1.5" href={`https://${h.site}`} target="_blank" rel="noreferrer"><Globe aria-hidden="true" className="size-3.5" />{h.site}</a>}
              {p.links.map((l) => <a key={l.href} className="link inline-flex min-h-8 pointer-coarse:min-h-11 items-center gap-1.5" href={safeHref(l.href)}><ExternalLink aria-hidden="true" className="size-3.5" />{l.label}</a>)}
            </p>
          )}
        </div>
        <p className="ask-line">
          <Sparkles aria-hidden="true" />
          {p.unconnected ? (
            <span className="min-w-0 flex-1"><Link className="link" href="/welcome#connect">Connect your assistant</Link><span className="text-ink-3">, then ask it about {h.name.split(" ")[0]}.</span></span>
          ) : (
            <>
              <span className="min-w-0 flex-1 truncate"><span className="text-ink-3">Ask your AI:</span> &ldquo;{ask}&rdquo;</span>
              <CopyButton text={ask} />
            </>
          )}
        </p>
      </div>

      {(p.proposal || p.money.length > 0 || p.usage.length > 0) && (
        <Block label="Their account">
          <Facts
            rows={[
              ...(p.proposal ? [["proposal", <span key="p"><b>{amountWords(p.proposal.amount)}</b><span className="text-ink-3"> · sent {day(p.proposal.sentAt)}{p.proposal.reference ? ` · ${p.proposal.reference}` : ""}</span><br /><span className="text-ink-3">{p.proposal.scope}</span></span>] as [string, React.ReactNode]] : []),
              ...[...p.money, ...p.usage].map((f): [string, React.ReactNode] => [f.label, f.value]),
            ]}
          />
        </Block>
      )}

      {/* No story yet: the Last line above says so, and no empty frame is drawn. */}
      {(p.timeline.length > 0 || p.product === "unread" || p.product === "kept") && (
        <Block label="The story" note={p.timeline.length === 1 ? "1 line" : `${p.timeline.length} lines`}>
          {p.timeline.length > 0 && <StoryFilter ways={storyWays} theirs={p.timeline.filter((l) => l.said).length} />}
          {p.timeline.length > 0 && <Stories lines={p.timeline} day={day} />}
          {p.product === "unread" && <p className="mt-3 rounded-lg bg-wash px-3 py-2 text-sm text-ink-2">The product’s own emails and steps could not be read just now: they are missing here, not absent. <a className="underline" href="">Read again</a></p>}
          {p.product === "kept" && <p className="mt-3 text-sm text-ink-3">The product’s own lines are the last ones read: its feed is slow to answer.</p>}
        </Block>
      )}

      {p.lists.length > 0 && (
        <Block label="Emails and lists">
          <ul className="space-y-3">
            {p.lists.map((l) => (
              <li key={l.id} className="text-sm text-ink-2">
                <a className="link font-medium text-ink" href={`/people/lists?list=${encodeURIComponent(l.id)}`}>{l.name}</a>
                <p>{[l.state, l.steps !== null && l.step ? `${l.step} of ${l.steps} emails sent` : null, l.at && `last ${day(l.at)}`, l.mailbox && `from ${l.mailbox}`].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {s && (r || s.churnRisk || s.lines.length > 0) && (
        <Block label="Support request">
          {r ? (
            <>
              <p className="text-sm font-semibold text-ink">{r.asked}</p>
              <p className="mt-1 text-sm text-ink-2">
                <span className={r.late ? "font-medium text-rule-ink" : undefined}>{waitingWords(r)}</span> · {r.severity}{r.kind ? ` · ${r.kind.replace("_", " ")}` : ""} · {r.channelWords} · since {day(r.since)}
              </p>
              {r.decide && <p className="mt-2 text-sm font-medium text-rule-ink">Needs your decision: nothing is planned or sent before a member decides.</p>}
              {r.decision && <p className="mt-2 text-sm text-ink-2">Decided ({r.decision.verdict}) by {r.decision.by?.name ?? "a member"} on {day(r.decision.at)}: {r.decision.what}</p>}
            </>
          ) : muted("No open request.")}
          {s.churnRisk && s.churnRisk.length > 0 && <p className="mt-2 text-sm text-ink-2">Churn risk: {s.churnRisk.join("; ")}</p>}
          {s.lines.length > 0 && (
            <details className={cn(more, "mt-3")}>
              <summary className="inline-flex min-h-8 pointer-coarse:min-h-11 cursor-pointer items-center">{s.lines.length === 1 ? "1 line" : `${s.lines.length} lines`} of this request</summary>
              <Story rows={s.lines} day={day} />
            </details>
          )}
        </Block>
      )}

      <Block label="What your AI knows" note={p.brief ? `${p.brief.by}, ${agoShort(new Date(p.brief.writtenAt), now, tz)}` : undefined}>
        {p.brief ? (
          <div className="space-y-4">
            {p.brief.say.map((b) => (
              <div key={b.id} className="rounded-lg border border-row bg-surface">
                <div className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-ink">
                  <span className="flex-1">{b.title}</span>
                  <CopyButton text={b.text} />
                </div>
                <p className="border-t border-row px-4 py-3 text-sm whitespace-pre-wrap text-ink">{b.text}</p>
              </div>
            ))}
            {p.brief.rest.map((b) => (
              <div key={b.id}>
                <h4 className="text-sm font-semibold text-ink">{b.title}</h4>
                <p className="mt-1 text-sm whitespace-pre-wrap text-ink-2">{b.text}</p>
              </div>
            ))}
          </div>
        ) : muted(p.unconnected ? "Nothing yet. What your assistant knows shows up here once it is connected." : `Ask your AI about ${p.header.name.split(" ")[0]}. What it knows shows up here.`)}
      </Block>

      {facts.length > 0 && (
        <Block label="Facts">
          <Facts rows={facts} />
        </Block>
      )}
    </>
  );
}

type Asked = { p: string | null; person: PersonView | null; order: string[]; to: (key: string | null) => string; /** The member looking, who may move them; null on a read key. */ me: string | null };

/**
 * A tab's page with the person's panel beside it: the page keeps room for the panel and has the list's keys. `p` is the
 * key asked for (any key the person ever had), `order` the people of the tab top to bottom, left to right: the panel's
 * previous and next; `to(key)` the tab's address with that person open.
 */
export function WithPerson({ className, sheet, children, ...asked }: Asked & { className?: string; /** A sheet of the page's own (a row of a list), shown while no person is open. */ sheet?: React.ReactNode; children: React.ReactNode }) {
  const own = !asked.p && Boolean(sheet);
  return (
    <OpenProvider>
      <BesideSheet open={Boolean(asked.p) || own} wide={own} className={className}>
        <BookKeys open={Boolean(asked.p) || own} />
        {children}
      </BesideSheet>
      {own ? sheet : <PersonSheet {...asked} />}
    </OpenProvider>
  );
}

function PersonSheet({ p, person, order, to, me }: Asked) {
  const cur = person?.key ?? p;
  const at = cur ? order.indexOf(cur) : -1;
  const prev = at > 0 ? to(order[at - 1]!) : null;
  // Somebody who just left the list (done, put off) leads on to its first.
  const next = at < order.length - 1 && order[at + 1] ? to(order[at + 1]!) : null;
  const close = to(null);
  const icon = buttonVariants({ variant: "ghost", size: "icon-sm" });
  const step = (href: string | null, label: string, Icon: typeof ChevronLeft, keys: string) =>
    href ? <OpenLink href={href} className={icon} label={label}><Icon aria-hidden="true" /><span className="sr-only">{keys}</span></OpenLink> : <span aria-hidden="true" className={cn(icon, "opacity-30")}><Icon /></span>;
  return (
    <SheetSlot open={Boolean(p)} skeleton={<SheetSkeleton />}>
      <Sheet aria-label={person?.header.name ?? "Nobody"} className="animate-slide">
        <PanelKeys close={close} prev={prev} next={next} />
        <div className="sticky top-0 z-10 flex h-11 items-center gap-0.5 bg-paper/95 px-3 backdrop-blur">
          {order.length > (at >= 0 ? 1 : 0) && (
            <>
              {step(prev, "Previous (←)", ChevronLeft, "←")}
              {step(next, "Next (→)", ChevronRight, "→")}
              {at >= 0 && <span className="ml-1 font-mono text-sm text-ink-3 tabular-nums">{at + 1} / {order.length}</span>}
            </>
          )}
          <span className="ml-auto" />
          {person && me && <MovePerson act={act} k={person.key} first={person.header.name.split(" ")[0]!} moves={MOVE_CHOICES} to={nextMove(person.stage?.column)} />}
          {person ? <PersonMenu person={person.key} name={person.header.name} close={close} personal={person.personal ? (person.personal.whole ? "all" : person.personal.ids[0]!) : null} /> : null}
          <OpenLink href={close} className={icon} label="Close (Esc)"><X aria-hidden="true" /></OpenLink>
        </div>
        {person ? <Panel p={person} me={me} /> : <div className="px-5 py-4"><h2 className="text-xl font-semibold text-ink">Nobody here</h2><p className="mt-1 text-sm text-ink-2">This link points to nobody now. They were probably merged into another row: find them with the search.</p></div>}
      </Sheet>
    </SheetSlot>
  );
}
