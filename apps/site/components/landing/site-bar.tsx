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

// THE BAR'S ACTIONS, on every page: Docs, GitHub (a link once the repo is public; until then the word alone), and the
// dark button that opens the setup.
function BarActions() {
  return (
    <div className="flex items-center gap-1 t-body">
      <a href="/docs" className={`${BAR_LINK} max-sm:hidden`}>Docs</a>
      {REPO_PUBLIC ? (
        <a href={REPO_URL} className={`${BAR_LINK} max-sm:hidden`}>GitHub</a>
      ) : (
        <span className={`${BAR_LINK} cursor-default text-ink-3 max-sm:hidden`} title="The repo opens soon">GitHub</span>
      )}
      <InstallButton className="ml-1" />
    </div>
  );
}
