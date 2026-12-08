import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { PRIVACY_PAGE } from "@/lib/pages";

// The page's share card (components/landing/share-card.tsx), its words from lib/pages.ts.
export const alt = PRIVACY_PAGE.page.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(PRIVACY_PAGE.page);
}
