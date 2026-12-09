import type { CSSProperties, ReactNode } from "react";
import { channelPath } from "@/lib/channel-pages";
import { CHANNELS_PAGE } from "@/lib/pages";
import { LOGOS, type Logo } from "@/lib/channel-wall";
import { WallMarks } from "./wall-marks";

// THE WALL (app/page.tsx #channels): every tool a seller works in, in three still rows around the person in the middle.
// Anything with an MCP or a webhook plugs in, so the wall names the stack, not a list of integrations. The marks live in
// one sprite (public/logos.svg: simple-icons and our own channel marks); a tool with no mark there is its name alone
// (`word`), the list in lib/channel-wall.ts. A tool with its own guide opens it; every other one opens the channels
// page. Ink at rest, its own colour under a mouse. A keyboard on a chip opens the rows into one wrapped wall
// (app/globals.css), so the chip it is on is never behind the edge. The marks load as the wall nears (wall-marks.tsx).
const ROWS = 3;
const WALL_ROWS = Array.from({ length: ROWS }, (_, r) => LOGOS.filter((_, i) => i % ROWS === r));

function hrefOf(l: Logo) {
  return l.page ? channelPath(l.page) : CHANNELS_PAGE.path;
}

export function LogoWall({ me }: { me: ReactNode }) {
  return (
    <WallMarks>
      <div className="wall-rows">
        {WALL_ROWS.map((row, r) => (
          <ul key={r} className="wall-row">
            {row.map((l) => (
              <li key={l.id}>
                <a href={hrefOf(l)} className="wall-chip" style={{ "--c": l.c } as CSSProperties}>
                  {l.word ? null : (
                    <svg aria-hidden="true">
                      <use data-href={`/logos.svg#${l.id}`} />
                    </svg>
                  )}
                  {l.name}
                </a>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="wall-me">{me}</div>
    </WallMarks>
  );
}
