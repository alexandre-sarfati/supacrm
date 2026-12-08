"use client";

import { useEffect, useState } from "react";
import { WALL_ROWS, WallChip } from "./wall-chip";

/** A ROW'S SECOND COPY, there only to loop the drift: drawn once the page is up, its marks shown by wall-marks.tsx. */
export function WallCopy({ row, hrefs }: { row: number; hrefs: readonly string[] }) {
  const [up, setUp] = useState(false);
  useEffect(() => setUp(true), []);
  return up ? WALL_ROWS[row]!.map((l, i) => <WallChip key={`${l.id}-copy`} l={l} href={hrefs[i]!} copy />) : null;
}
