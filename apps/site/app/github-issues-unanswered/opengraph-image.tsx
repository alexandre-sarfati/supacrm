import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { UNANSWERED_PAGE as page } from "@/lib/unanswered";

// The article's share card (components/landing/share-card.tsx), its words from lib/unanswered.ts.
export const alt = page.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(page);
}
