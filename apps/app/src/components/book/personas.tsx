/** THE PERSONAS: the kinds compared a line each, and one of them laid out to be read before writing to such a person. */
import Link from "next/link";
import { ChevronLeft, ChevronRight, UsersRound } from "lucide-react";
import { listsHref, listsQuery } from "@gtmsync/core/view/lists";
import type { PersonaCard, PersonasView } from "@gtmsync/core/view/personas";
import { count, dayWords, n } from "@gtmsync/core/view/words";
import { safeHref } from "@gtmsync/core/web/page";
import { sizeWords, themeWords } from "@/lib/list-words";
import { CopyButton } from "../copy";
import { Empty } from "../shell";
import { Avatar } from "../ui/avatar";

const cardHref = (id: string) => `/people/personas?id=${encodeURIComponent(id)}`;
const blank = listsQuery(new URLSearchParams());

const VERDICT_WORDS = { write: "Write", test: "Test", avoid: "Avoid" };

function Verdict({ card }: { card: PersonaCard }) {
  const v = card.data.verdict;
  return v ? <span className="verdict" data-tone={v === "write" ? "go" : "hold"}>{VERDICT_WORDS[v]}</span> : null;
}

const pct = (share: number) => `${share > 0 && share < 1 ? "<1" : Math.round(share)}%`;
const rate = (yes: { n: number; of: number }) => (yes.of ? (100 * yes.n) / yes.of : 0);

/** A figure over its bar. `share`: how much of the bar is filled, 0 to 100. */
function Figure({ label, value, note, share, tone }: { label: string; value: string; note?: string; share: number; tone?: "go" }) {
  return (
    <div className="pz-fig" data-tone={tone}>
      <dt>{label}</dt>
      <dd>
        <b>{value}</b>
        {note && <i>{note}</i>}
        <span aria-hidden="true"><span style={{ width: `${Math.min(100, share)}%` }} /></span>
      </dd>
    </div>
  );
}

/** One kind of person to a line: how many to write to, how often they said yes, what sets them apart. */
function Rows({ cards, most, best }: { cards: PersonaCard[]; /** The most ready of any kind, and the best yes and paid shares: a full bar. */ most: number; best: { yes: number; paid: number } }) {
  return (
    <ol className="pz-rows">
      {cards.map((c) => (
        <li key={c.id}>
          <header>
            <h2><Link href={cardHref(c.id)}>{c.name}<ChevronRight aria-hidden="true" /></Link></h2>
            <p><Verdict card={c} />{c.data.priority !== undefined && <span>priority {c.data.priority}</span>}{!c.updated && <span>no card written yet</span>}</p>
          </header>
          <dl>
            <Figure label="Ready" value={n(c.ready)} share={(100 * c.ready) / most} tone="go" />
            <Figure label="Verified email" value={n(c.verified)} note={c.ready ? pct((100 * c.verified) / c.ready) : undefined} share={c.ready ? (100 * c.verified) / c.ready : 0} />
            <Figure label="Said yes" value={c.yes ? pct(rate(c.yes)) : "–"} note={c.yes ? `${n(c.yes.n)} of ${n(c.yes.of)}` : "nobody asked"} share={c.yes && best.yes ? (100 * rate(c.yes)) / best.yes : 0} />
            <Figure label="Paid" value={c.paid ? pct(rate(c.paid)) : "–"} note={c.paid ? `${n(c.paid.n)} of ${n(c.paid.of)}` : "no account"} share={c.paid && best.paid ? (100 * rate(c.paid)) / best.paid : 0} />
          </dl>
          <div className="pz-apart">
            {c.apart.length > 0
              ? <ul>{c.apart.map((a) => <li key={a.claim}><b data-up={a.share > a.all ? "" : undefined}>{pct(a.share)}</b><span>{a.claim} <i>all kinds {pct(a.all)}</i></span></li>)}</ul>
              : c.data.line && <p>{c.data.line}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The kinds compared, in the order they are to be written to; those with nobody ready are folded at the end. */
export function PersonaGrid({ v }: { v: PersonasView }) {
  if (!v.cards.length) return <Empty icon={UsersRound} title="No persona yet">Ask your AI to write a card for each kind of person your lists go to: how they think, what they want and fear, and how to open with them.</Empty>;
  const used = v.cards.filter((c) => c.ready > 0);
  const unused = v.cards.filter((c) => !c.ready);
  const most = Math.max(1, ...v.cards.map((c) => c.ready));
  const top = (of: "yes" | "paid") => Math.max(0, ...v.cards.map((c) => (c[of] ? rate(c[of]) : 0)));
  const best = { yes: top("yes"), paid: top("paid") };
  return (
    <div className="pz-kinds">
      {v.measured.length > 0 && (
        <dl className="pz-key">
          {v.measured.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <dd>{m.claim}{m.source && ` (${m.source})`}</dd>
            </div>
          ))}
        </dl>
      )}
      {used.length > 0 && <Rows cards={used} most={most} best={best} />}
      {unused.length > 0 && (
        <details className="pz-unused" open={!used.length || undefined}>
          <summary>Not used now ({unused.length})</summary>
          <Rows cards={unused} most={most} best={best} />
        </details>
      )}
    </div>
  );
}

function Points({ title, items, tone }: { title: string; items?: string[]; tone?: "go" | "hold" }) {
  if (!items?.length) return null;
  return (
    <section className="pz-block" data-tone={tone}>
      <h2>{title}</h2>
      <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </section>
  );
}

/** Who of a persona is still to write to, the first of them; the rest on each list. */
function Next({ card }: { card: NonNullable<PersonasView["open"]> }) {
  const lists = card.lists.filter((l) => l.ready > 0);
  if (!card.next.length) return null;
  return (
    <section className="pz-sec">
      <h2>Ready to write to</h2>
      <ul className="pz-next">
        {card.next.map(({ list, member: m }) => (
          <li key={`${list}:${m.id}`}>
            <Link href={listsHref(blank, { list, persona: card.id, show: "ready", row: m.id })}>
              <Avatar name={m.name ?? m.email ?? "No name"} size={32} />
              <span>
                <b>{m.name ?? m.email ?? "No name"}</b>
                <i>{[m.company, m.data.size !== undefined && sizeWords(m.data.size), m.data.group && `group ${m.data.group}`].filter(Boolean).join(" · ")}</i>
              </span>
              {m.data.why && <em>{m.data.why}</em>}
              <ChevronRight aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="pz-all">
        {lists.map((l) => (
          <Link key={l.id} className="link" href={listsHref(blank, { list: l.id, persona: card.id, show: "ready" })}>
            All {count(l.ready, "person", "people")} ready{lists.length > 1 ? ` on ${l.name}` : ""}
          </Link>
        ))}
      </p>
    </section>
  );
}

/** What the people of a persona write about, the most shared first. */
function Themes({ card }: { card: NonNullable<PersonasView["open"]> }) {
  if (!card.themes.length) return null;
  // One list holds them all: a theme opens its people there.
  const list = card.lists.length === 1 ? card.lists[0]!.id : null;
  return (
    <section className="pz-sec">
      <h2>What their people talk about</h2>
      <p className="pz-note">Themes in the words of {count(card.themed, "person", "people")}, those set aside left out.</p>
      <ul className="rp-bars">
        {card.themes.map((t) => {
          const share = `${Math.round((100 * t.n) / card.themed)}%`;
          const row = <><i style={{ width: share }} /><span>{themeWords(t.value)}</span><b>{n(t.n)}</b><em>{share}</em></>;
          return <li key={t.value}>{list ? <Link href={listsHref(blank, { list, persona: card.id, theme: t.value, show: "all" })}>{row}</Link> : <span>{row}</span>}</li>;
        })}
      </ul>
    </section>
  );
}

/** Words to say, and words not to. */
function Words({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <section className="pz-block">
      <h2>{title}</h2>
      <ul className="ct-themes">{items.map((w) => <li key={w}>{w}</li>)}</ul>
    </section>
  );
}

/** The facts beside what to write: how they pay, their money, their words and where to reach them. */
function Buying({ d }: { d: PersonaCard["data"] }) {
  return (
    <>
      <Points title="How they decide to pay" items={d.buying} />
      <Points title="Money" items={d.money === undefined ? undefined : [d.money].flat()} />
      <Words title="Words to use" items={d.words_use} />
      <Words title="Words to avoid" items={d.words_avoid} />
      {d.channels?.length ? (
        <section className="pz-block">
          <h2>Where to reach them</h2>
          <ul>{d.channels.map((c) => <li key={c.channel}><b>{c.channel}</b>{c.note}</li>)}</ul>
        </section>
      ) : null}
    </>
  );
}

/** What is known of them, each claim over how many. */
function Proof({ proof }: { proof: NonNullable<PersonaCard["data"]["proof"]> }) {
  return (
    <section className="pz-sec">
      <h2>What we know of them</h2>
      <ul className="pz-proof">
        {proof.map((p) => {
          const share = p.of ? Math.min(100, Math.round((100 * p.n) / p.of)) : 0;
          return (
            <li key={p.claim}>
              <span>{p.claim}</span>
              <b>{n(p.n)} of {n(p.of)}</b>
              <i aria-hidden="true"><i style={{ width: `${share}%` }} /></i>
              {p.source && <em>{p.source}</em>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A day of theirs, hour by hour. */
function Day({ hours }: { hours: { at: string; what: string }[] }) {
  return (
    <section className="pz-sec">
      <h2>A day of theirs</h2>
      <ol className="pz-day">{hours.map((h) => <li key={`${h.at}:${h.what}`}><time>{h.at}</time><span>{h.what}</span></li>)}</ol>
    </section>
  );
}

/** What to send, and when, each to copy. */
function Sequence({ steps }: { steps: NonNullable<PersonaCard["data"]["sequence"]> }) {
  return (
    <section className="pz-sec">
      <h2>Message ideas, not sent</h2>
      <p className="pz-note">supaCRM does not send. Messages go out from your sending tool; what was sent and answered shows on each person.</p>
      <ol className="pz-sequence">
        {steps.map((s, i) => (
          <li key={i}>
            <p><b>{typeof s.day === "number" ? `Day ${s.day}` : s.day}</b><span>{s.channel}</span></p>
            <div className="ct-opening">
              <p>{s.text}</p>
              <CopyButton text={s.text} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PersonaPage({ card, now, timezone }: { card: NonNullable<PersonasView["open"]>; now: Date; timezone: string }) {
  const d = card.data;
  const about = ([["Who they are", d.who], ["Their situation", d.situation], ["A day of theirs", typeof d.day === "string" ? d.day : undefined], ["Where", d.countries]] as const).filter(([, v]) => v);
  const day = (iso: string) => {
    const at = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
    return Number.isNaN(at.getTime()) ? iso : dayWords(at, now, timezone);
  };
  // Sources that already give the day the card was written do not have it said twice.
  const written = card.updated && (d.sources?.includes(day(card.updated.at)) ? `Saved by ${card.updated.by}` : `Written ${day(card.updated.at)} by ${card.updated.by}`);
  return (
    <article className="pz">
      <Link href="/people/personas" className="pz-back"><ChevronLeft aria-hidden="true" />All personas</Link>
      <header className="pz-head">
        <h1>{card.name}</h1>
        {d.line && <p>{d.line}</p>}
        {d.verdict && <p className="pz-why"><Verdict card={card} />{d.verdict_why && <span>{d.verdict_why}</span>}</p>}
      </header>
      <div className="pz-cols">
        {d.numbers?.length ? (
          <dl className="pz-numbers">
            {d.numbers.map((x) => (
              <div key={x.label}>
                <dt>{x.label}</dt>
                <dd><b>{x.value}</b>{x.note && <i>{x.note}</i>}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="pz-main">
          {(d.mindset?.length || d.wants?.length || d.fears?.length || d.triggers?.length) ? (
            <div className="pz-four">
              <Points title="How they think" items={d.mindset} />
              <Points title="What they want" items={d.wants} tone="go" />
              <Points title="What they fear" items={d.fears} tone="hold" />
              <Points title="What makes them move" items={d.triggers} />
            </div>
          ) : null}
          {d.proof?.length ? <Proof proof={d.proof} /> : null}
          {(d.site_learned || d.site_counts) && (
            <section className="pz-sec">
              <h2>What their websites say</h2>
              {d.site_counts && <p className="pz-note">{d.site_counts}</p>}
              {d.site_learned && <ul className="pz-learned">{d.site_learned.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => <li key={l}>{l}</li>)}</ul>}
            </section>
          )}
          {Array.isArray(d.day) && d.day.length ? <Day hours={d.day} /> : null}
          {d.sequence?.length ? <Sequence steps={d.sequence} /> : null}
          <Next card={card} />
          <Themes card={card} />
          {d.words?.length ? (
            <section className="pz-sec">
              <h2>In their own words</h2>
              <div className="pz-words">
                {d.words.map((w) => (
                  <figure key={w.quote}>
                    <blockquote>{w.quote}</blockquote>
                    {(w.who || w.day || w.link) && (
                      <figcaption>
                        {w.who && <b>{w.who}</b>}
                        {w.day && <time>{day(w.day)}</time>}
                        {w.link && <a className="link" href={safeHref(w.link)} target="_blank" rel="noreferrer">Source</a>}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </section>
          ) : null}
          {d.objections?.length ? (
            <section className="pz-sec">
              <h2>What they will say, and what to answer</h2>
              <dl className="pz-objections">
                {d.objections.map((o) => <div key={o.says}><dt>{o.says}</dt>{o.answer && <dd>{o.answer}</dd>}</div>)}
              </dl>
            </section>
          ) : null}
          {about.length > 0 && (
            <section className="pz-sec">
              <h2>Their life</h2>
              <dl className="pz-about">{about.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            </section>
          )}
          {!card.updated && <p className="pz-none">No card written yet. Ask your AI to write it: it appears here.</p>}
        </div>
        <aside className="pz-side">
          {/* What to read before writing: on a phone it comes right under the header. */}
          <div className="pz-lead">
            {(d.angle || d.first_line) && (
              <section className="pz-block">
                <h2>How to open</h2>
                {d.angle && <p>{d.angle}</p>}
                {d.first_line && (
                  <div className="ct-opening">
                    <p>{d.first_line}</p>
                    <CopyButton text={d.first_line} />
                  </div>
                )}
              </section>
            )}
            <Points title="Not one of them if" items={d.wrong_if} tone="hold" />
          </div>
          <Buying d={d} />
          <Points title="Will never accept" items={d.never} tone="hold" />
          <Points title="Already tried" items={d.tried} />
          {card.lists.length > 0 && (
            <section className="pz-block">
              <h2>On your lists</h2>
              <ul className="pz-lists">
                {card.lists.map((l) => (
                  <li key={l.id}>
                    <Link href={listsHref(blank, { list: l.id, persona: card.id, show: "all" })}>
                      <span>{l.name}</span>
                      <i>{count(l.total, "person", "people")}{l.ready ? `, ${n(l.ready)} ready` : ""}</i>
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(d.sources || written) && (
            <p className="pz-source">{[d.sources, written].filter(Boolean).join(" · ")}</p>
          )}
        </aside>
      </div>
    </article>
  );
}
