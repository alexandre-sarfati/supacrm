import { DM_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { Analytics } from "@/components/landing/analytics";
import { SetupDoor } from "@/components/home/setup";

// The brand's three families: Fraunces for headlines (400, its italic for the red phrase), Hanken Grotesk for the
// interface, DM Mono for labels and code. Fraunces is Google's latin file cut to weight 400 and Latin-1
// (assets/fonts), preloaded, drawn by Georgia sized to it until it lands (globals.css, "FRAUNCES' FALLBACK"); its
// italic, which only draws English phrases, keeps ASCII and the typographer's punctuation (quotes, dashes, ellipsis,
// arrow): an accented letter in an italic phrase would come from Georgia.
// Hanken Grotesk is Google's latin file with its weight axis kept to the 400 to 600 the site draws.
const fraunces = localFont({
  src: "../assets/fonts/Fraunces-latin-400.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-fraunces",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
});
const frauncesItalic = localFont({
  src: "../assets/fonts/Fraunces-latin-400-italic.woff2",
  weight: "400",
  style: "italic",
  variable: "--font-fraunces-italic",
  display: "swap",
  adjustFontFallback: false,
  fallback: [],
});
const hanken = localFont({
  src: "../assets/fonts/HankenGrotesk-latin-400-600.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-hanken",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["Hanken Fallback Neue", "Hanken Fallback Arial"],
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});
// DM Mono's every glyph is 0.6em wide, like Courier New's and a phone's monospace: drawn by them until it lands, a line
// of code wraps exactly where DM Mono will wrap it, so nothing moves when it swaps in (next/font's Arial stand-in did).
const dmMono = DM_Mono({ subsets: ["latin"], weight: "400", variable: "--font-dm-mono", display: "swap", adjustFontFallback: false, fallback: ["Courier New", "monospace"] });

// THE DOCUMENT every page is drawn in: the root layout's, and the 404's (app/global-not-found.tsx), which Next draws
// without the layout so that no page carries the 404 in its own payload.
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-frame="persuasion" className={`${fraunces.variable} ${frauncesItalic.variable} ${hanken.variable} ${dmMono.variable}`}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        {children}
        <Analytics />
        <SetupDoor />
      </body>
    </html>
  );
}
