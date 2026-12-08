import type { ReactNode } from "react";
import { Container } from "@/components/primitives/layout";
import { BarSpy } from "@/components/landing/bar-spy";
import { Wordmark } from "@/components/landing/wordmark";
import { PRODUCT_NAME, REPO_PUBLIC, REPO_URL } from "@/lib/site";

// THE BAR: the lockup home, then what the page puts beside it (the home: its places, from 1100px), then the bar's
// actions: Docs, GitHub, and the one dark button, Install the MCP: it copies the setup line and opens the setup window (components/home/setup.tsx); without script, a link to the home's panel. No "Sign in",
// no "Book". STICKY, on the page's column so the lockup and every heading share one left edge: clear over the hero, the
// paper and a hairline under it once the page has scrolled (`data-scrolled`, BarSpy). Its height is `--bar-h`
// (app/globals.css), never changed.
export function SiteBar({ children }: { children?: ReactNode }) {
  return (
    <header data-site-bar className="site-bar">
      <Container className="flex h-(--bar-h) items-center justify-between gap-2">
        <a href="/" aria-label={`${PRODUCT_NAME}, home`} className="inline-flex min-h-11 items-center">
          <Wordmark />
        </a>
        {children}
        <BarActions />
      </Container>
      <BarSpy />
    </header>
  );
}

// The bar's dark button (the button radius; 44px tall, a full tap target).
/** THE ONE BUTTON THAT HANDS OVER THE LINE, outside the setup panel: the bar's, and every page's hero (components/home/setup.tsx opens the window). */
export function InstallButton({ className = "" }: { className?: string }) {
  return <a href="/#install" data-setup="" className={`${BAR_CTA} ${className}`}>Install the MCP</a>;
}
export const BAR_CTA = "cta inline-flex h-11 items-center rounded-control bg-action px-4 t-body font-medium text-action-content";
export const BAR_LINK = "bar-link inline-flex h-11 items-center px-3 t-body";

// THE BAR'S ACTIONS, on every page: Docs, GitHub (a link once the repo is public, its mark alone on a phone; until then
// the word alone), and the
// dark button that opens the setup.
function BarActions() {
  return (
    <div className="flex items-center gap-1 t-body">
      <a href="/docs" className={`${BAR_LINK} max-sm:hidden`}>Docs</a>
      {REPO_PUBLIC ? (
        <a href={REPO_URL} aria-label="Star supacrm on GitHub" className={`${BAR_LINK} gap-2 max-sm:px-2`}>
          <GitHubMark />
          <span className="max-sm:hidden">Star on GitHub</span>
        </a>
      ) : (
        <span className={`${BAR_LINK} cursor-default text-ink-3 max-sm:hidden`} title="The repo opens soon">GitHub</span>
      )}
      <InstallButton className="ml-1" />
    </div>
  );
}

/** GitHub's mark, in the link's own colour. */
export function GitHubMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
