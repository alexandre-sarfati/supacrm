import type { CSSProperties } from "react";
import { Ringed, Tile, markOf, segmentAngle } from "@/components/brand/ring";
import { Agent } from "@/components/brand/agent";
import { HERO_CAST, ringOf } from "@/lib/channel-cast";

// ONE PERSON OF THE HERO (components/home/pictures.tsx): the first is drawn by the server, the others by the browser
// once the page has painted (halo-rest.tsx), stacked in the same place and unseen until their turn.
export const BIG = 340;

export function HaloPerson({ p, pi }: { p: (typeof HERO_CAST)[number]; pi: number }) {
  const ring = ringOf(p);
  const n = ring.length;
  return (
            <div key={p.who} className="halo-person" data-person="" data-on={pi === 0 ? "" : undefined} aria-hidden="true" style={{ "--n": n, "--glow": markOf(ring[0]!).color } as CSSProperties}>
              <span className="halo-glow" />
              <i className="halo-fetch" />
              <span className="halo-side halo-agent" style={{ "--cx": 90, "--cy0": 552, "--sz": 100, "--k": 3 } as CSSProperties}>
                <Agent size={88} reads={ring} />
                <b>Your AI</b>
              </span>
              <Ringed who={p.who} size={BIG} channels={ring} className="halo-big" priority={pi === 0} />
              {p.ring.map(([id, said], i) => {
                const a = (segmentAngle(i, n) * Math.PI) / 180;
                const r = BIG / 2 - 11;
                const at = { "--x": Math.round(r * Math.cos(a)), "--y": Math.round(r * Math.sin(a)), "--i": i, color: markOf(id).color } as CSSProperties;
                return (
                  <span key={id}>
                    <i className="halo-dot" style={at} />
                    <Tile id={id} size={50} className="halo-tile" style={at} />
                    <span className="halo-tag" data-first={i === 0 ? "" : undefined} style={at}>
                      <i />
                      <b>{markOf(id).name}</b>
                      <span>{said}</span>
                    </span>
                  </span>
                );
              })}
              <p className="halo-name m-0">
                <b>{p.name}</b>
                <span>{p.role} · {p.org}</span>
                <i className="halo-pager">{HERO_CAST.map((q, qi) => <i key={q.who} data-on={qi === pi ? "" : undefined} />)}</i>
              </p>
            </div>
  );
}
