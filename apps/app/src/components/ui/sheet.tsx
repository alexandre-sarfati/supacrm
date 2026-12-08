import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A panel from the right, over the page: the whole screen on a phone, 480px from a laptop up, under the top bar. */
const SHEET_WIDTH = "lg:w-[480px]";
export const besideSheet = "lg:pr-[480px]";

export function Sheet({ className, ...props }: ComponentProps<"aside">) {
  return <aside {...props} className={cn("thin-scroll fixed inset-y-0 right-0 z-40 lg:top-12 lg:z-20 w-full overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] border-l border-line bg-paper shadow-[-12px_0_32px_-20px_rgb(20_19_17/30%)]", SHEET_WIDTH, className)} />;
}
