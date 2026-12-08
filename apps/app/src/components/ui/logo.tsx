import { PRODUCT } from "@gtmsync/rules/product";

/** The mark (the site's: apps/site/public/brand/mark.svg, the same drawing as public/icon.svg) and the name in the
 *  interface's semibold, tight; `compact`: the mark alone, the name for screen readers. On a dark page its ink is
 *  the page's (globals.css). */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 32 32" fill="none" className="logo-mark block shrink-0">
        <path d="M27.39 14.4A11.5 11.5 0 1 1 14.4 4.61" stroke="#141311" strokeWidth="4.2" strokeLinecap="round" />
        <rect x="20.23" y="3.97" width="7.8" height="7.8" rx="2.5" fill="#141311" />
        <circle cx="16" cy="16" r="4.8" fill="#D4470F" />
      </svg>
      <span className={compact ? "sr-only" : "logo-name text-lg font-semibold tracking-[-0.02em]"}>{PRODUCT.logo}</span>
    </span>
  );
}
