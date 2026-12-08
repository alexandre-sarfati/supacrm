import type { Metadata } from "next";
import { GuidePage } from "@/components/pages/guide-page";
import { guideOf, guideSitePage } from "@/lib/guides";
import { pageMetadata } from "@/lib/pages";

// The guide's words: lib/guides.ts.
const g = guideOf("chatgpt-contacts-memory");
export const metadata: Metadata = pageMetadata(guideSitePage(g));

export default function Page() {
  return <GuidePage g={g} />;
}
