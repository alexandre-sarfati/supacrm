import { cn } from "@/lib/utils";

/** A member's photo, else their initial in a soft circle. */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const box = cn("inline-grid size-6 shrink-0 place-items-center overflow-hidden rounded-full bg-ink/[0.06] text-[10px] font-semibold text-ink-2", className);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={name} title={name} className={cn(box, "object-cover")} /> : <span title={name} aria-label={name} className={box}>{name.slice(0, 1).toUpperCase()}</span>;
}
