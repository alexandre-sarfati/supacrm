import { Ringed, Tile, markOf } from "@/components/brand/ring";
import { BoardMotion } from "@/components/home/board-motion";
import { CAST, CORNERS, ringOf, type CastId } from "@/lib/channel-cast";
import { PEOPLE, type PersonId } from "@/lib/people";

// THE PIPELINE BOARD, as the app draws it (apps/app, the Pipeline page): the same stages in the same order, and a
// person's tile with the same parts: who and their company, the deal's amount at the top right, the last line (who
// wrote, on which tool, when, then the words), a reminder as one quiet row, and where they came from when they moved.
// Here each person keeps the ring they wear everywhere on this site. A stage is a fact (they answered, a call is
// booked, a proposal is out, they paid): the app works it out from what came in, nobody sets it by hand
// (packages/rules/src/board.ts). So from a tablet up the picture moves three people by itself, each after the event
// that moves them (board-motion.tsx). A phone has no room for six columns: it reads the three moves, still, one card
// each (BoardPhone). Invented people, invented deals.
type Who = { who: PersonId; name: string; org: string; ring: readonly string[] };
const cast = (id: CastId): Who => ({ who: CAST[id].who, name: CAST[id].name, org: CAST[id].org.split(",")[0]!, ring: ringOf(CAST[id]) });
const other = (id: PersonId, ring: readonly string[] = CORNERS.find(([c]) => c === id)![1]): Who => ({ who: id, name: PEOPLE[id].name, org: PEOPLE[id].org, ring });

type Tile_ = {
  p: Who;
  /** the last line: who wrote, on which tool, when, and the words */
  last?: { by: "you" | "they"; ch: string; when: string; said: string };
  eur?: number;
  remind?: { what: string; due: string; late?: boolean };
  /** the stage they just left */
  from?: string;
  m?: number;
  at?: "from" | "to";
};

const MAYA = cast("maya"), TOMAS = cast("tomas"), LENA = cast("lena");

// What came in, and whom it moved: each event is one a channel sends by itself.
const EVENTS = [
  { ch: "instagram", text: "Maya replied on Instagram", to: "In conversation" },
  { ch: "calcom", text: "Tomás booked Friday, 10am", to: "Meeting" },
  { ch: "stripe", text: "Lena paid on Stripe", to: "Won" },
] as const;

// The app's stages, in its order (Lost is its folded rail, at the right).
const COLUMNS: readonly { id: string; title: string; tiles: readonly Tile_[] }[] = [
  {
    id: "new",
    title: "New",
    tiles: [
      { p: other("piet", ["linkedin", "whatsapp"]), remind: { what: "Write to Piet about his post", due: "Today" } },
      { p: other("nilo", ["call", "gmail", "linkedin"]), remind: { what: "Call Nilo, met at the fair", due: "Tomorrow" } },
    ],
  },
  {
    id: "contacted",
    title: "Contacted",
    tiles: [
      { p: MAYA, last: { by: "you", ch: "gmail", when: "1d ago", said: "Sent Maya the spring price list" }, m: 0, at: "from" },
      { p: cast("aiko"), last: { by: "you", ch: "gmail", when: "3d ago", said: "Sent Aiko the trial link" }, remind: { what: "Write to Aiko again", due: "Late 1d", late: true } },
    ],
  },
  {
    id: "talking",
    title: "In conversation",
    tiles: [
      { p: MAYA, last: { by: "they", ch: "instagram", when: "now", said: "Can you do 40 more mugs by March?" }, eur: 1280, from: "Contacted", m: 0, at: "to" },
      { p: TOMAS, last: { by: "they", ch: "telegram", when: "1d ago", said: "Send the data room and I bring it to Monday." }, m: 1, at: "from" },
      { p: cast("jon"), last: { by: "they", ch: "discord", when: "today", said: "Loom me the spec, I never take calls." }, eur: 4800 },
    ],
  },
  {
    id: "meeting",
    title: "Meeting",
    tiles: [
      { p: TOMAS, last: { by: "they", ch: "calcom", when: "now", said: "Booked a call, Friday 10am" }, from: "In conversation", m: 1, at: "to" },
      { p: cast("ines"), last: { by: "they", ch: "gcal", when: "2d ago", said: "Screening call set for Thursday" }, eur: 6000 },
    ],
  },
  {
    id: "proposal",
    title: "Proposal",
    tiles: [
      { p: LENA, last: { by: "you", ch: "gmail", when: "2d ago", said: "Sent Lena the 48-seat proposal" }, eur: 5760, m: 2, at: "from" },
      { p: other("rosa"), last: { by: "they", ch: "gmail", when: "1d ago", said: "Is there an annual price?" }, eur: 2400, remind: { what: "Answer Rosa", due: "Today" } },
      { p: other("sam"), last: { by: "they", ch: "discord", when: "4d ago", said: "Legal reads it this week." }, eur: 12000 },
    ],
  },
  {
    id: "won",
    title: "Won",
    tiles: [
      { p: LENA, last: { by: "they", ch: "stripe", when: "now", said: "Paid the first invoice" }, eur: 5760, from: "Proposal", m: 2, at: "to" },
      { p: other("dayo"), last: { by: "they", ch: "whatsapp", when: "5d ago", said: "Signed. Send the invoice." }, eur: 3100 },
    ],
  },
];

// Under a column's tiles, the rest of it as one line each (who, where they last wrote, when), then how many more.
const REST: Record<string, { lines: readonly (readonly [string, string, string])[]; more: number; eur: number }> = {
  new: { lines: [["Noor Haddad", "gmail", "Thu"], ["Eli Brandt", "linkedin", "Fri"], ["Mira Castell", "whatsapp", "Mon"], ["Jude Amari", "gmail", "Mon"], ["Tess Varga", "call", "Tue"], ["Ola Lind", "gmail", "Wed"]], more: 0, eur: 0 },
  contacted: { lines: [["Hana Kim", "gmail", "2d"], ["Bram Aalto", "linkedin", "4d"], ["Zoe Ferrant", "whatsapp", "6d"], ["Kofi Asare", "gmail", "7d"], ["Lia Roth", "linkedin", "9d"], ["Emil Storm", "gmail", "12d"]], more: 2, eur: 0 },
  talking: { lines: [["Hugo Lenz", "slack", "1d"], ["Priya Nair", "gmail", "2d"], ["Otto Weiss", "telegram", "5d"], ["Ivy Chen", "discord", "6d"], ["Sol Reyes", "whatsapp", "8d"]], more: 3, eur: 7400 },
  meeting: { lines: [["Cleo Marsh", "calcom", "Mon"], ["Ravi Anand", "zoom", "Tue"], ["June Okoye", "meet", "Wed"], ["Finn Dahl", "calcom", "Thu"], ["Mai Tran", "zoom", "Fri"], ["Abel Cruz", "meet", "Fri"]], more: 0, eur: 9200 },
  proposal: { lines: [["Theo Lang", "gmail", "3d"], ["Sena Aydin", "notion", "5d"], ["Mark Bell", "gmail", "8d"], ["Yara Saleh", "gmail", "9d"], ["Per Holm", "notion", "11d"]], more: 0, eur: 16800 },
  won: { lines: [["Ada Flores", "stripe", "9d"], ["Luc Morel", "stripe", "12d"], ["Bea Sato", "shopify", "15d"], ["Cy Barrow", "stripe", "18d"], ["Nia Obi", "stripe", "21d"], ["Kai Sund", "shopify", "24d"]], more: 4, eur: 21500 },
};
const LOST = 3;
const extra = (id: string) => REST[id]!.lines.length + REST[id]!.more;
const eur = (n: number) => `€${n.toLocaleString("en-US")}`;
const here = (tiles: readonly Tile_[]) => tiles.filter((t) => t.at !== "from");
const sumOf = (id: string, tiles: readonly Tile_[]) => {
  const n = tiles.reduce((a, t) => a + (t.eur ?? 0), REST[id]!.eur);
  return n ? eur(n) : "";
};
const PEOPLE_ON = COLUMNS.reduce((n, c) => n + here(c.tiles).length + extra(c.id), LOST);

function Glyph({ id }: { id: string }) {
  return <svg viewBox="0 0 24 24" style={{ color: markOf(id).color }}><use href={`/channels.svg#${id}`} /></svg>;
}

function PersonTile({ t }: { t: Tile_ }) {
  return (
    <li className="kb-card" data-m={t.m} data-at={t.at} data-eur={t.eur} hidden={t.at === "from"}>
      <span className="kb-who">
        <Ringed who={t.p.who} size={36} channels={t.p.ring} />
        <span>
          <b>{t.p.name}</b>
          <span>
            <span>{t.p.org}</span>
            {t.eur ? <strong>{eur(t.eur)}</strong> : null}
          </span>
        </span>
      </span>
      {t.last && (
        <span className="kb-said">
          <span className="kb-meta">
            <Glyph id={t.last.ch} />
            {t.last.by === "you" ? "You" : t.p.name.split(" ")[0]} · {markOf(t.last.ch).name} · <time>{t.last.when}</time>
          </span>
          <span className="kb-words">{t.last.said}</span>
        </span>
      )}
      {t.remind && (
        <span className="kb-remind" data-late={t.remind.late ? "" : undefined}>
          <i />
          <span>{t.remind.what}</span>
          <b>{t.remind.due}</b>
        </span>
      )}
      {t.from && <span className="kb-from">→ from {t.from}</span>}
    </li>
  );
}

const LABEL = `The pipeline in supacrm: ${COLUMNS.map((c) => `${c.title}: ${here(c.tiles).map((t) => t.p.name).join(", ")}`).join(". ")}. ${EVENTS.map((e) => `${e.text}, and moved to ${e.to} without anyone moving them`).join("; ")}.`;

/** ON A PHONE the board lies on its side, still: a stage a row, the people in it as faces, and each of the three who just moved with what moved them. */
function BoardPhone() {
  return (
    <ol className="kbp" role="img" aria-label={LABEL}>
      {COLUMNS.map((c) => {
        const moved = c.tiles.find((t) => t.at === "to");
        return (
          <li key={c.id} aria-hidden="true">
            <p className="kbp-head">
              <b>{c.title}</b>
              <span>{here(c.tiles).length + extra(c.id)}</span>
              <span className="kbp-faces">
                {here(c.tiles).filter((t) => t !== moved).map((t) => <Ringed key={t.p.who} who={t.p.who} size={30} channels={t.p.ring} />)}
                <i>+{extra(c.id)}</i>
              </span>
            </p>
            {moved && (
              <p className="kbp-in">
                <Ringed who={moved.p.who} size={44} channels={moved.p.ring} />
                <span>
                  <b>{moved.p.name}</b>
                  <span>
                    <Glyph id={EVENTS[moved.m!]!.ch} />
                    {EVENTS[moved.m!]!.text}
                  </span>
                </span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** A view of the app's pipeline: its six stages, the people in each, and three of them moved by what just came in. */
export function Board() {
  return (
    <>
    <BoardPhone />
    <BoardMotion steps={EVENTS.length} className="kb">
      <div role="img" aria-label={LABEL}>
        <div className="kb-bar" aria-hidden="true">
          <b>Pipeline<span>{PEOPLE_ON} people</span></b>
          <span className="kb-side">
          <span className="kb-events">
            {EVENTS.map((e, i) => (
              <span key={e.ch} data-event={i} data-on={i === EVENTS.length - 1 ? "" : undefined}>
                <Tile id={e.ch} size={24} />
                <span>{e.text}</span>
                <em>→ {e.to}</em>
              </span>
            ))}
          </span>
          <span className="kb-live">Live</span>
          </span>
        </div>
        <div className="kb-cols" aria-hidden="true">
          {COLUMNS.map((c) => (
            <div key={c.id} className="kb-col" data-col={c.id} data-extra={extra(c.id)} data-extra-eur={REST[c.id]!.eur}>
              <p className="kb-head">
                {c.title} <span data-count="">{here(c.tiles).length + extra(c.id)}</span>
                <output data-sum="">{sumOf(c.id, here(c.tiles))}</output>
              </p>
              <ul className="kb-tiles">{c.tiles.map((t) => <PersonTile key={`${t.p.who}${t.at ?? ""}`} t={t} />)}</ul>
              <ul className="kb-more">
                {REST[c.id]!.lines.map(([name, ch, when]) => (
                  <li key={name}>
                    <b>{name}</b>
                    <Glyph id={ch} />
                    <time>{when}</time>
                  </li>
                ))}
              </ul>
              <p className="kb-rest">{REST[c.id]!.more > 0 ? `${REST[c.id]!.more} more` : "\u00a0"}</p>
            </div>
          ))}
          <p className="kb-lost"><span>Lost</span> {LOST}</p>
        </div>
      </div>
    </BoardMotion>
    </>
  );
}
