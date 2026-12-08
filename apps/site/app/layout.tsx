import type { Metadata, Viewport } from "next";
import { Shell } from "./shell";
import { HOME } from "@/lib/pages";
import { PRODUCT_NAME, SITE_URL } from "@/lib/site";

// The defaults every page starts from; each page sets its own title, description, canonical and share card
// (lib/pages.ts pageMetadata). No canonical here: the 404 must not claim the home's address.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: HOME.title,
  description: HOME.description,
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: { type: "website", siteName: PRODUCT_NAME, locale: "en_US" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fbfaf7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
