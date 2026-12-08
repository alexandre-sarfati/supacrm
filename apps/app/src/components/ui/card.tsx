import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const cardClass = "rounded-xl border border-line bg-surface";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn(cardClass, className)} />;
}

/** The small uppercase label above a block ("TRANSCRIPT"). */
export function Label({ className, ...props }: ComponentProps<"h3">) {
  return <h3 {...props} className={cn("label-mono", className)} />;
}
