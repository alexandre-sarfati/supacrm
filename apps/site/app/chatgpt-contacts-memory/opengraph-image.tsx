import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { guideOf, guideSitePage } from "@/lib/guides";

// The guide's share card (components/landing/share-card.tsx), its words from lib/guides.ts.
const page = guideSitePage(guideOf("chatgpt-contacts-memory"));
export const alt = page.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(page);
}
