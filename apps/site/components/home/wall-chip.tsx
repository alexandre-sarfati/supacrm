import type { CSSProperties } from "react";
import { LOGOS, type Logo } from "@/lib/channel-wall";

// A CHIP OF THE WALL (logo-wall.tsx), the same whether the server draws it or the browser draws a row's second copy
// (wall-copy.tsx), which is hidden from readers and the keyboard.
const ROWS = 3;
export const WALL_ROWS = Array.from({ length: ROWS }, (_, r) => LOGOS.filter((_, i) => i % ROWS === r));

export function WallChip({ l, href, copy }: { l: Logo; href: string; copy?: boolean }) {
  return (
    <li aria-hidden={copy || undefined}>
      <a href={href} className="wall-chip" style={{ "--c": l.c } as CSSProperties} tabIndex={copy ? -1 : undefined}>
        {l.word ? null : (
          <svg aria-hidden="true">
            <use data-href={`/logos.svg#${l.id}`} />
          </svg>
        )}
        {l.name}
      </a>
    </li>
  );
}
