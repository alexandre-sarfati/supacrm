import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { TERMS_PAGE, pageMetadata } from "@/lib/pages";

// The words live in lib/pages.ts (TERMS_PAGE), flagged there for the owner's reading.
export const metadata: Metadata = pageMetadata(TERMS_PAGE.page);

export default function Page() {
  return <LegalPage page={TERMS_PAGE.page} w={TERMS_PAGE.words} />;
}
