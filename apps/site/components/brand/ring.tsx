import type { CSSProperties } from "react";
import { Avatar } from "@/components/brand/avatar";
import { CHANNEL } from "@/lib/channels";
import { LOGOS } from "@/lib/channel-wall";
import { PEOPLE, type PersonId } from "@/lib/people";

// THE RING: supacrm's one visual idea. A person is a painted portrait; the channels you reach them on are the segments of the
// ring they wear, each in its channel's colour. The same drawing at every size: the logo (components/landing/wordmark.tsx),
// a row of a list, the hero. Each segment carries its index (`--i`) so a stylesheet can draw them in turn.
const arc = (c: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
  return `M${p(a0)}A${r} ${r} 0 ${(a1 - a0) % 360 > 180 ? 1 : 0} 1 ${p(a1)}`;
};

const WALL = Object.fromEntries(LOGOS.map((l) => [l.id, l]));
/** A mark's name and colour: a channel of lib/channels.ts, else a tool of the wall (lib/channel-wall.ts). */
export const markOf = (id: string) => ({ name: CHANNEL[id]?.name ?? WALL[id]?.name ?? id, color: CHANNEL[id]?.color ?? WALL[id]?.c ?? "#141311" });

/** The centre angle of segment `i` of `n`, in degrees, 0 at three o'clock (the tiles of the hero sit on it). */
export const segmentAngle = (i: number, n: number) => -90 + ((i + 0.5) * 360) / n;

export function Ring({ channels, size, className = "" }: { channels: readonly string[]; size: number; className?: string }) {
  const sw = Math.max(2.5, size * 0.065);
  const r = size / 2 - sw / 2;
  const n = channels.length;
  const gap = n === 1 ? 50 : Math.max(9, 1100 / size);
  return (
    <svg className={`rg ${className}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" fill="none">
      {channels.map((id, i) => (
        <path key={id} pathLength={1} d={arc(size / 2, r, -90 + (i * 360) / n + gap / 2, -90 + ((i + 1) * 360) / n - gap / 2)} stroke={markOf(id).color} strokeWidth={sw} strokeLinecap="round" style={{ "--i": i } as CSSProperties} />
      ))}
    </svg>
  );
}

/** A person wearing their ring (`priority`: the hero's, loaded first). */
export function Ringed({ who, size, channels, className = "", style, priority }: { who: PersonId; size: number; channels?: readonly string[]; className?: string; style?: CSSProperties; priority?: boolean }) {
  return (
    <span className={`ringed ${className}`} style={{ width: size, height: size, ...style }}>
      <Ring channels={channels ?? PEOPLE[who].channels} size={size} />
      <Avatar who={who} size={Math.round(size * 0.76)} priority={priority} />
    </span>
  );
}

// The marks that are a word, not a glyph: drawn wider on the tile.
const WIDE = new Set(["calcom"]);

/** A channel's mark on a white tile, in the channel's colour (public/channels.svg). */
export function Tile({ id, size = 48, className = "", style }: { id: string; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={`tile ${className}`} data-wide={WIDE.has(id) ? "" : undefined} style={{ "--s": `${size}px`, color: markOf(id).color, ...style } as CSSProperties}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><use href={`/channels.svg#${id}`} /></svg>
    </span>
  );
}
