import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { PRIVACY_PAGE, pageMetadata } from "@/lib/pages";

// The words live in lib/pages.ts (PRIVACY_PAGE), flagged there for the owner's reading.
export const metadata: Metadata = pageMetadata(PRIVACY_PAGE.page);

export default function Page() {
  return <LegalPage page={PRIVACY_PAGE.page} w={PRIVACY_PAGE.words} />;
}
