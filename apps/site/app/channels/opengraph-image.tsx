import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { CHANNELS_PAGE } from "@/lib/pages";

// The page's share card (components/landing/share-card.tsx), its words from lib/pages.ts.
export const alt = CHANNELS_PAGE.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(CHANNELS_PAGE);
}
