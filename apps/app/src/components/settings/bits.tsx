import { cn } from "@/lib/utils";

// THE SETTINGS PAGE'S PARTS: a section under a hairline (title, a state pill on the right, one line
// about it), lists in a white card, the small print in ink-2.
export const list = "divide-y divide-line rounded-xl border border-line bg-surface";
export const fine = "text-[14px] leading-[22px] text-ink-2";
export const fieldLabel = "grid min-w-0 gap-1.5 text-[14px] font-medium text-ink";
export const field = "h-11 rounded-lg bg-surface";

export function StatePill({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex min-h-6 max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium", on ? "bg-wash text-ink" : "bg-wash text-ink-2")}>
      {on && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ink-3" />}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

export function Section({ id, title, about, state, children }: { id: string; title: string; about: React.ReactNode; state?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-16 border-t border-line py-[var(--s-6)]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <h2 id={`${id}-title`} className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {state}
      </div>
      <p className="mt-1 max-w-[72ch] text-[14px] leading-[21px] text-ink-2">{about}</p>
      {children && <div className="mt-[var(--s-4)] space-y-[var(--s-4)]">{children}</div>}
    </section>
  );
}

/** A sub-heading inside a section, with its one line. */
export function Part({ title, children, about }: { title: string; about?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {about && <p className={cn(fine, "mt-0.5")}>{about}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

/**
 * An instant said for the team, in the workspace's time zone: "just now", "12 min ago", "today 21:45", "Dec 2, 09:10".
 * Said on the server, so the page and the browser never disagree.
 */
export function when(iso: string | null, tz: string, now: Date): string {
  if (!iso) return "never";
  const at = new Date(iso);
  const mins = Math.round((now.getTime() - at.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });
  const time = at.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  if (day(at) === day(now)) return `today ${time}`;
  const sameYear = day(at).slice(0, 4) === day(now).slice(0, 4);
  return `${at.toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric", year: sameYear ? undefined : "numeric" })}, ${time}`;
}
