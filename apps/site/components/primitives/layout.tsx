import type { ReactNode } from "react";

// ONE gutter and one left edge for the bar, every section and the footer: one 1200px column, 32px gutters, 16px on a
// phone, so the lockup and the headings line up. The column's left edge is on a whole pixel (`col`, app/globals.css).
const GUTTER = "col px-4 md:px-8";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`${GUTTER} ${className}`}>{children}</div>;
}

// The section types the persuasion density lint budgets; tagged
// on every section so the lint judges each screen against its own budget.
type SectionType = "how" | "feature" | "proof" | "faq" | "close";

// THE PAGE'S RHYTHM: 64px of air above and below a section (48px on a phone), so two sections
// stand 128px apart (96px on a phone), every pair of them; a heading's
// sentence 12px under it; a section's content 40px under its heading (32px on a phone).
const SECTION_Y = "py-12 md:py-16";

export function Section({ id, type, className = "", children }: { id?: string; type: SectionType; className?: string; children: ReactNode }) {
  return (
    <section id={id} data-section={type} className={`${SECTION_Y} ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}
