import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A panel from the right, over the page: the whole screen on a phone, 480px from a laptop up, under the top bar. */
const SHEET_WIDTH = "lg:w-[480px]";
export const besideSheet = "lg:pr-[480px]";
/** A sheet that is read at length (a row of a list): wider, and the page beside it keeps that room. */
export const wideSheet = "lg:w-[560px]";
export const besideWideSheet = "lg:pr-[560px]";

export function Sheet({ className, ...props }: ComponentProps<"aside">) {
  return <aside {...props} className={cn("thin-scroll fixed inset-y-0 right-0 z-40 lg:top-12 lg:z-20 w-full overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] border-l border-line bg-paper shadow-pop", SHEET_WIDTH, className)} />;
}

/** A sheet on its way: the shape of a name, its facts and two blocks. */
export function SheetSkeleton({ className }: { className?: string }) {
  const bar = "rounded-md bg-wash motion-safe:animate-pulse";
  return (
    <Sheet aria-busy="true" className={cn("animate-slide", className)}>
      <div className="h-14" />
      <div aria-hidden="true" className="space-y-3 px-6 pt-2">
        <div className={cn(bar, "h-8 w-3/5 rounded-lg")} />
        <div className={cn(bar, "h-4 w-2/5")} />
        <div className="flex gap-2 pt-2"><div className={cn(bar, "h-8 w-28 rounded-full")} /><div className={cn(bar, "h-8 w-24 rounded-full")} /></div>
        <div className={cn(bar, "mt-6 h-20 w-full rounded-lg")} />
        <div className={cn(bar, "h-40 w-full rounded-lg")} />
      </div>
      <span className="sr-only">Loading…</span>
    </Sheet>
  );
}
