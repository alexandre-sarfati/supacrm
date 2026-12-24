import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Container } from "@/components/primitives/layout";
import { BarSpy } from "@/components/landing/bar-spy";
import { BAR_CTA, BAR_LINK, GitHubMark } from "@/components/landing/site-bar";
import { Wordmark } from "@/components/landing/wordmark";
import { FR_GUIDE, FR_HOME, FR_WORDS } from "@/lib/fr";
import { BOOK_CALL_URL, FOUNDER, FOUNDER_URL, LICENSE, PRODUCT_NAME, REPO_PUBLIC, REPO_URL } from "@/lib/site";
import "./fr.css";

// THE FRENCH PAGES' FRAME: the bar, the page, the footer. The setup window is English, so these pages never open it:
// their button leads to the line and the steps on the page itself. The italic is Fraunces cut with the accented
// letters, which the English pages' italic (ASCII only) does not carry.
const frauncesFrItalic = localFont({
  src: "../../assets/fonts/Fraunces-fr-400-italic.woff2",
  weight: "400",
  style: "italic",
  variable: "--font-fraunces-italic-fr",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
});

const LINK = "inline-flex min-h-11 min-w-11 items-center text-ink-2 hover:text-rule-ink";

export function FrFrame({ en, install, children }: {
  /** the same page in English */
  en: string;
  /** where on the page the line to paste, or the steps, stand */
  install: string;
  children: ReactNode;
}) {
  const links = [
    [FR_HOME.path, "Accueil"],
    [FR_GUIDE.path, FR_GUIDE.name],
    ["/docs", "Documentation (en anglais)"],
    ...(REPO_PUBLIC ? [[REPO_URL, "GitHub"]] : []),
    ["/llms.txt", "llms.txt"],
    ["/privacy", "Confidentialité (en anglais)"],
    ["/terms", "Conditions (en anglais)"],
    [BOOK_CALL_URL, `Réserver un appel avec ${FOUNDER}`],
  ] as const;
  return (
    <div className={`${frauncesFrItalic.variable} fr`}>
      <header data-site-bar className="site-bar">
        <Container className="flex h-(--bar-h) items-center justify-between gap-2">
          <a href={FR_HOME.path} aria-label={`${PRODUCT_NAME}, accueil`} className="inline-flex min-h-11 items-center">
            <Wordmark />
          </a>
          <div className="flex items-center gap-1 t-body">
            {REPO_PUBLIC ? (
              <a href={REPO_URL} aria-label="Le code sur GitHub" className={`${BAR_LINK} gap-2 max-sm:px-2`}>
                <GitHubMark />
                <span className="max-sm:hidden">GitHub</span>
              </a>
            ) : null}
            <a href={en} hrefLang="en" lang="en" aria-label="EN: in English" className={`${BAR_LINK} max-sm:px-2`}>EN</a>
            <a href={install} className={`${BAR_CTA} ml-1`}>{FR_WORDS.install}</a>
          </div>
        </Container>
        <BarSpy />
      </header>
      <main id="main">{children}</main>
      <footer className="border-t border-line">
        <Container className="py-10">
          <Wordmark />
          <p className="m-0 mt-3 t-small text-ink-2">{FR_WORDS.tagline}</p>
          <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-6 p-0 t-small">
            {links.map(([href, text]) => (
              <li key={href}><a href={href} className={LINK}>{text}</a></li>
            ))}
          </ul>
          <p className="m-0 mt-4 border-t border-line pt-5 t-small text-ink-3">
            © 2026 {PRODUCT_NAME} · Open source sous {LICENSE} · Construit par{" "}
            <a href={FOUNDER_URL} className="-my-3 inline-block py-3 text-ink-2 underline underline-offset-4 hover:text-rule-ink">{FOUNDER}</a>
            <span className="mt-1 block">Les noms et les logos appartiennent à leurs propriétaires.</span>
          </p>
        </Container>
      </footer>
    </div>
  );
}
