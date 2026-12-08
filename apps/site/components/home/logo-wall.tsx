import type { ReactNode } from "react";
import { channelPath } from "@/lib/channel-pages";
import { CHANNELS_PAGE } from "@/lib/pages";
import type { Logo } from "@/lib/channel-wall";
import { WALL_ROWS, WallChip } from "./wall-chip";
import { WallCopy } from "./wall-copy";
import { WallMarks } from "./wall-marks";

// THE WALL (app/page.tsx #channels): every tool a seller works in, drifting in three rows towards the person in the
// middle. Anything with an MCP or a webhook plugs in, so the wall names the stack, not a list of integrations. The marks
// live in one sprite (public/logos.svg: simple-icons and our own channel marks); a tool with no mark there is its name
// alone (`word`), the list in lib/channel-wall.ts. A tool with its own guide opens it; every other one opens the channels
// page. Ink at rest, its own colour under a mouse. The rows drift only without `prefers-reduced-motion`; the second copy
// of a row exists only to loop it, hidden from readers and the keyboard, and is drawn by the browser (wall-copy.tsx).
// A keyboard on a chip stands the wall still (app/globals.css), so the chip it is on is never behind the edge. The
// marks load as the wall nears (wall-marks.tsx).

function hrefOf(l: Logo) {
  return l.page ? channelPath(l.page) : CHANNELS_PAGE.path;
}

export function LogoWall({ me }: { me: ReactNode }) {
  return (
    <WallMarks>
      <div className="wall-rows">
        {WALL_ROWS.map((row, r) => (
          <div key={r} className="wall-row" data-dir={r % 2 ? "right" : "left"}>
            <ul className="wall-track">
              {row.map((l) => <WallChip key={l.id} l={l} href={hrefOf(l)} />)}
              <WallCopy row={r} hrefs={row.map(hrefOf)} />
            </ul>
          </div>
        ))}
      </div>
      <div className="wall-me">{me}</div>
    </WallMarks>
  );
}

