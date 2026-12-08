import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 lift rounded-md text-[15px] font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-action text-action-content hover:bg-action-hover hover:shadow-[0_8px_20px_-6px_rgb(20_19_17/35%)]",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        outline: "border border-input bg-surface text-ink hover:bg-wash",
        ghost: "hover:bg-wash hover:text-ink",
      },
      size: {
        default: "h-11 px-5 py-2 has-[>svg]:px-4",
        xs: "h-7 gap-1 px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        md: "h-8 gap-1.5 rounded-[7px] px-3 text-[13px] font-medium has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 gap-1.5 px-3.5 text-[14px] has-[>svg]:px-3",
        lg: "h-11 px-6 has-[>svg]:px-5",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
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
