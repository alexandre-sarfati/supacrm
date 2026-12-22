import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { clarityScript } from "@gtmsync/core/http/measure";
import { PRODUCT } from "@gtmsync/rules/product";
import { PageViews } from "@/components/page-views";
import "./globals.css";

// The fonts are in the repo (public/fonts, shared with the sign-in pages: Google's latin files, Hanken cut to 400-600
// like the site's), so the build needs no network. The tokens are in tokens.css. Every other page (sign in, consent,
// the API) is answered by the route beside the pages: this layout wraps the app's own pages only.
const hanken = localFont({ src: "../../public/fonts/HankenGrotesk-latin-400-600.woff2", weight: "400 600", variable: "--font-hanken", display: "swap" });
const dmMono = localFont({ src: "../../public/fonts/DMMono-latin-400.woff2", weight: "400", variable: "--font-dm-mono", display: "swap", adjustFontFallback: false, fallback: ["ui-monospace", "monospace"] });

export const metadata: Metadata = { title: PRODUCT.title, description: PRODUCT.promise, robots: { index: false, follow: false }, icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfaf7" }, { media: "(prefers-color-scheme: dark)", color: "#111110" }] };

// Measuring, only when the host turns it on (docs/analytics.md): page views in Vercel Web Analytics, and the session
// recording masked whole, so it shows where people press and never a word of anybody's book.
const RECORDING = clarityScript();
const PAGE_VIEWS = process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1";

// Light or dark before the first paint: the choice kept in this browser, else the system's.
const THEME = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hanken.variable} ${dmMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="min-h-dvh" data-clarity-mask={RECORDING ? "true" : undefined}>
        {children}
        {RECORDING ? <Script id="session-recording" strategy="afterInteractive">{RECORDING}</Script> : null}
        {PAGE_VIEWS && <PageViews />}
      </body>
    </html>
  );
}
