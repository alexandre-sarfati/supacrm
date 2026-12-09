import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * THE BUTTON: the ink for the one action of a place (default), an edge for the others (outline), nothing until
 * pointed at (ghost), the error's red for what cannot be undone (destructive). Heights on the scale: xs 28, md 32,
 * sm 36, default 40; 44 under a finger whatever the size.
 */
export const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 lift rounded-md text-base font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-action text-action-content hover:bg-action-hover",
        destructive: "bg-destructive text-destructive-content hover:bg-destructive/90",
        outline: "border border-input bg-surface text-ink hover:bg-wash",
        ghost: "text-ink-2 hover:bg-hover hover:text-ink",
      },
      size: {
        default: "h-10 px-4 has-[>svg]:px-3",
        sm: "h-9 gap-1.5 px-3 has-[>svg]:px-2.5",
        md: "h-8 gap-1.5 px-3 text-sm font-medium has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        xs: "h-7 gap-1 px-2 text-xs font-medium has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({ className, variant, size, loading, disabled, children, type = "button", ...props }:
  ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { loading?: boolean }
) {
  return (
    <button
      {...props}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || props["aria-busy"]}
    >
      {loading && <LoaderCircle aria-hidden="true" className="absolute size-4 motion-safe:animate-spin" />}
      {loading ? <span className="inline-flex items-center gap-2 opacity-0">{children}</span> : children}
    </button>
  );
}
