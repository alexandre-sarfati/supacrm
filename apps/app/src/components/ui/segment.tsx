import Link from "next/link";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

/** A filter as a link, in a row of pills (the tabs of a list): compact, 28px. */
const segmentVariants = cva("inline-flex h-7 pointer-coarse:h-9 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap transition-colors", {
  variants: {
    on: { true: "bg-surface text-ink shadow-raise", false: "text-ink-2 hover:bg-hover hover:text-ink" },
    warn: { true: "", false: "" },
  },
  compoundVariants: [{ on: false, warn: true, className: "text-rule-ink" }],
  defaultVariants: { on: false, warn: false },
});

export function Segment({ href, on, warn, count, children }: { href: string; on: boolean; warn?: boolean; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} aria-current={on ? "page" : undefined} className={segmentVariants({ on, warn: Boolean(warn && count) })}>
      {children}
      {count !== undefined && <span className="font-mono text-xs text-ink-3 tabular-nums">{count.toLocaleString("en-GB")}</span>}
    </Link>
  );
}

export function Segments({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <nav aria-label={label} className={cn("flex shrink-0 items-center gap-0.5 rounded-md bg-hover p-0.5", className)}>
      {children}
    </nav>
  );
}
