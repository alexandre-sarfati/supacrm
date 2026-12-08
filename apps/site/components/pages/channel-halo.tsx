import type { CSSProperties, ReactNode } from "react";
import { Ringed, Tile, markOf, segmentAngle } from "@/components/brand/ring";
import { Agent } from "@/components/brand/agent";
import type { CastPerson } from "@/lib/channel-cast";
import { PEOPLE, type PersonId } from "@/lib/people";
import type { ChannelScene } from "@/lib/channel-moments";

// THE PAGES' PICTURE: the home's halo for one page. An invented person wears a ring of her channels, each tile on its
// segment, the page's subject big beside her (a channel's tile on its own segment, or the assistant a guide is about),
// and two lines arriving beside her as they would land. Drawn in a 520-unit square that shrinks with its column (`--u`),
// so the tags stay inside it at 320px.
const R = 165; // the ring's radius, in units: the person is 330 wide
// two lines, above and below the ring, clear of it and of each other at every width
const TAGS = [
  { x: -255, y: -226, tx: "0%" },
  { x: 255, y: 228, tx: "-100%" },
] as const;

const at = (deg: number, r = R) => ({ x: Math.round(r * Math.cos((deg * Math.PI) / 180)), y: Math.round(r * Math.sin((deg * Math.PI) / 180)) });

type Tag = { who: string; says: string; color?: string };

function Halo({ who, ring, color, big, tags }: { who: PersonId; ring: readonly string[]; color: string; big?: ReactNode; tags: readonly Tag[] }) {
  const p = PEOPLE[who];
  return (
    <figure className="m-0 ch-halo-wrap">
      <div className="ch-halo" style={{ "--glow": color } as CSSProperties}>
        <span className="ch-glow" aria-hidden="true" />
        <span className="ch-orbit" aria-hidden="true" />
        <Ringed who={who} size={330} channels={ring} className="ch-person" priority />
        {ring.map((id, i) => {
          const { x, y } = at(segmentAngle(i, ring.length));
          return i === 0 && !big ? (
            <Tile key={id} id={id} size={96} className="ch-tool" style={{ "--x": x, "--y": y } as CSSProperties} />
          ) : (
            <Tile key={id} id={id} size={48} className="ch-small" style={{ "--x": x, "--y": y, "--k": i } as CSSProperties} />
          );
        })}
        {big}
        {tags.slice(0, TAGS.length).map((m, k) => (
          <span key={k} className="ch-tag" style={{ "--x": TAGS[k].x, "--y": TAGS[k].y, "--tx": TAGS[k].tx, "--c": m.color ?? color, "--k": k } as CSSProperties}>
            <i aria-hidden="true" />
            <span>
              <b className="font-semibold">{m.who}</b> {m.says}
            </span>
          </span>
        ))}
      </div>
      <figcaption className="ch-name">
        <b>{p.name}</b>
        <span>{p.role} · {p.org}</span>
      </figcaption>
    </figure>
  );
}

/** A channel page: the tool's tile big on the first segment, and two lines about the page's own person: their moment
 *  on this tool (the scene's first, lib/channel-moments.ts) and the other channels the same person is on. */
export function ChannelHalo({ channel, scene }: { channel: string; scene: ChannelScene }) {
  const ring = [channel, ...scene.ring.filter((c) => c !== channel)];
  const first = PEOPLE[scene.hero].name.split(" ")[0]!;
  const mine = scene.moments.find((m) => m.who === scene.hero) ?? scene.moments[0];
  const others = ring.slice(1, 3).map((c) => markOf(c).name).join(" and ");
  return (
    <Halo
      who={scene.hero}
      ring={ring}
      color={markOf(channel).color}
      tags={[{ who: first, says: mine.says.charAt(0).toLowerCase() + mine.says.slice(1) }, { who: first, says: `is the same person on ${others}` }]}
    />
  );
}

// where a guide's assistants sit: off every segment of a two- or three-channel ring and clear of both tags
const AI_SPOTS = [
  { deg: 135, size: 96 },
  { deg: 45, size: 72 },
] as const;

/** A guide page: the person the guide's exchange is about, the assistants it is about beside her ring, and the
 *  exchange itself as the two tags: what you ask, what the assistant answers. */
export function GuideHalo({ who, assistants, ask, answer }: {
  who: PersonId;
  assistants: readonly { name: string; logo: string }[];
  ask: string;
  answer: string;
}) {
  const ring = PEOPLE[who].channels;
  const first = assistants[0]!;
  return (
    <Halo
      who={who}
      ring={ring}
      color="var(--color-rule-ink)"
      big={assistants.slice(0, AI_SPOTS.length).map((a, i) => {
        const { x, y } = at(AI_SPOTS[i]!.deg, R + 12);
        return (
          <span key={a.name} className="tile ch-tool ch-ai" style={{ "--x": x, "--y": y, "--s": `${AI_SPOTS[i]!.size}px` } as CSSProperties}>
            <img src={a.logo} alt={a.name} width={56} height={56} />
          </span>
        );
      })}
      tags={[
        { who: "You", says: ask, color: "var(--color-ink)" },
        { who: first.name, says: answer },
      ]}
    />
  );
}

/** A compare page: a person of the cast on the ring her channels fill, two of them landing as they would, and your AI
 *  beside her, wearing her ring: it reads her. */
export function CastHalo({ person }: { person: CastPerson }) {
  const ring = person.ring.map(([id]) => id);
  const { x, y } = at(AI_SPOTS[0].deg, R + 60); // off the ring: a five-channel ring has a tile at every 72°
  return (
    <Halo
      who={person.who}
      ring={ring}
      color={markOf(ring[0]!).color}
      big={
        <span className="ch-agent" style={{ "--x": x, "--y": y } as CSSProperties}>
          <Agent size={96} reads={ring} />
          <b>Your AI</b>
        </span>
      }
      tags={person.ring.map(([id, said]) => ({ who: markOf(id).name, says: said, color: markOf(id).color }))}
    />
  );
}
