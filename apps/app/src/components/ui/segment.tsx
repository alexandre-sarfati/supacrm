import Link from "next/link";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** A filter as a link, in a row of pills (the tabs of a list). */
const segmentVariants = cva("inline-flex h-7 pointer-coarse:h-9 shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors", {
  variants: {
    on: { true: "bg-surface text-ink shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(20_19_17/8%)]", false: "text-ink-2 hover:bg-ink/5 hover:text-ink" },
    warn: { true: "", false: "" },
  },
  compoundVariants: [{ on: false, warn: true, className: "text-rule-ink" }],
  defaultVariants: { on: false, warn: false },
});

export function Segment({ href, on, warn, count, children }: { href: string; on: boolean; warn?: boolean; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={on ? "page" : undefined} className={segmentVariants({ on, warn: Boolean(warn && count) })}>
      {children}
      {count !== undefined && <span className={cn("font-mono text-[11px] tabular-nums", "text-ink-3")}>{count.toLocaleString("en-GB")}</span>}
    </Link>
  );
}

export function Segments({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <nav aria-label={label} className={cn("flex shrink-0 items-center gap-0.5 rounded-lg bg-ink/[0.045] p-0.5", className)}>
      {children}
    </nav>
  );
}
