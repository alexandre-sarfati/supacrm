import type { Metadata, Viewport } from "next";
import { DM_Mono, Fraunces, Hanken_Grotesk } from "next/font/google";
import Script from "next/script";
import { clarityScript } from "@gtmsync/core/http/measure";
import { PRODUCT } from "@gtmsync/rules/product";
import { PageViews } from "@/components/page-views";
import "./globals.css";

// The fonts and the tokens are in globals.css. Every other page (sign in, consent, the API) is answered by
// the route beside the pages: this layout wraps the two tabs only.
const hanken = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-hanken", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], style: "normal", axes: ["opsz"], variable: "--font-fraunces", display: "swap", adjustFontFallback: false, fallback: ["Fraunces Fallback"] });
const dmMono = DM_Mono({ subsets: ["latin"], weight: "400", variable: "--font-dm-mono", display: "swap" });

export const metadata: Metadata = { title: PRODUCT.title, description: PRODUCT.promise, robots: { index: false, follow: false }, icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f5f2ec" };

// Measuring, only when the host turns it on (docs/analytics.md): page views in Vercel Web Analytics, and the session
// recording masked whole, so it shows where people press and never a word of anybody's book.
const RECORDING = clarityScript();
const VERCEL = process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1";

// Light or dark before the first paint: the choice kept in this browser, else the system's.
const THEME = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hanken.variable} ${fraunces.variable} ${dmMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body className="min-h-dvh" data-clarity-mask={RECORDING ? "true" : undefined}>
        {children}
        {RECORDING ? <Script id="session-recording" strategy="afterInteractive">{RECORDING}</Script> : null}
        {VERCEL ? <PageViews /> : null}
      </body>
    </html>
  );
}
