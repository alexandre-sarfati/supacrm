import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { CASE_PAGE as page } from "@/lib/pages";

// The game's share card (components/landing/share-card.tsx).
export const alt = page.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(page);
}
