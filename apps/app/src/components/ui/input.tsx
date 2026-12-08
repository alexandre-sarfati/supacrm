import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A field: 36px, the interface's reading size, its edge turns to the accent with the focus ring. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn("h-9 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-base placeholder:text-ink-3 disabled:opacity-50 aria-invalid:border-destructive", className)}
    />
  );
}
