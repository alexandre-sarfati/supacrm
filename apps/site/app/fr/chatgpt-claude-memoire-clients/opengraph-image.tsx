import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { FR_GUIDE } from "@/lib/fr";
import { guideSitePage } from "@/lib/guides";

// The French guide's share card (components/landing/share-card.tsx), its words from lib/fr.ts.
const page = guideSitePage(FR_GUIDE);
export const alt = page.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(page);
}
