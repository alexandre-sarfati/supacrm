import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={cn("h-11 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-[15px] placeholder:text-ink-3 disabled:opacity-50 aria-invalid:border-destructive", className)}
    />
  );
}
