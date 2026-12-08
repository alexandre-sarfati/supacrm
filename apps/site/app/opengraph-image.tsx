import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { HOME } from "@/lib/pages";

// The page's share card (components/landing/share-card.tsx), its words from lib/pages.ts.
export const alt = HOME.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(HOME);
}
