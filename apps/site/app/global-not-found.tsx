import type { Metadata } from "next";
import { Container } from "@/components/primitives/layout";
import { Ringed } from "@/components/brand/ring";
import { BAR_CTA, SiteBar } from "@/components/landing/site-bar";
import { SiteFooter } from "@/components/landing/site-footer";
import { CAST, ringOf } from "@/lib/channel-cast";
import { CHANNELS_PAGE, DOCS_PAGE } from "@/lib/pages";
import { PRODUCT_NAME } from "@/lib/site";
import "@/app/pages.css";
import { Shell } from "./shell";
import { metadata as root, viewport } from "./layout";

// A PAGE THAT DOES NOT EXIST: said plainly on the site's own shell (the bar home, the footer's links), a person in
// her ring on an empty orbit, the way back and the three places people look for, never Next's bare "404 This page could
// not be found." with no link out. Drawn by Next for any address no page answers, in the site's own document
// (app/shell.tsx) but outside the root layout, so the pages never carry it. Out of the index, with no canonical.
export { viewport };
export const metadata: Metadata = {
  ...root,
  title: `Page not found · ${PRODUCT_NAME}`,
  description: "Nobody lives at this address: the page moved, or the link has a typo.",
  robots: { index: false },
};

const WAYS = [
  { href: "/", b: "The home", span: "What supacrm does, in one scroll." },
  { href: CHANNELS_PAGE.path, b: "Every channel", span: "Gmail, WhatsApp, Stripe and the rest, step by step." },
  { href: DOCS_PAGE.path, b: "The docs", span: "Add supacrm to your assistant in one line." },
] as const;

export default function GlobalNotFound() {
  return (
    <Shell lang="en">
      <SiteBar />
      <main id="main">
        <Container>
          <div className="lost-stage">
            <div>
              <div className="lost-ring mx-auto">
                <Ringed who={CAST.lena.who} size={132} channels={ringOf(CAST.lena)} />
              </div>
              <p className="m-0 mt-8 font-mono t-small text-rule-ink">404</p>
              <h1 className="headline hero-title pg-h1 mx-auto max-w-[44rem]">
                Nobody lives <em>at this address.</em>
              </h1>
              <p className="pg-lead mx-auto max-w-[34rem]">The page moved, or the link has a typo. Your AI still remembers everyone else.</p>
              <p className="m-0 mt-8">
                <a href="/" className={`${BAR_CTA} h-12 px-5`}>Take me home</a>
              </p>
              <ul className="lost-ways">
                {WAYS.map((w) => (
                  <li key={w.href}>
                    <a href={w.href} className="pg-card h-full">
                      <b>{w.b}</b>
                      <span>{w.span}</span>
                      <span className="pg-card-go">Go →</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </Shell>
  );
}
