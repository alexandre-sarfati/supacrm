import type { ReactNode } from "react";

// ONE gutter and one left edge for the bar, every section and the footer: one 1200px column, 32px gutters, 16px on a
// phone, so the lockup and the headings line up. The column's left edge is on a whole pixel (`col`, app/globals.css).
const GUTTER = "col px-4 md:px-8";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${GUTTER} ${className}`}>{children}</div>;
}
