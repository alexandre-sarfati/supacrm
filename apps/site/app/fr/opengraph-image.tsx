import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { FR_HOME } from "@/lib/fr";

// The French front page's share card (components/landing/share-card.tsx), its words from lib/fr.ts.
export const alt = FR_HOME.card.alt;
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(FR_HOME);
}
