import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { COMPARE_PAGE } from "@/lib/pages";
import { RIVALS, rivalOf, rivalSitePage } from "@/lib/rivals";

// Each rival page's share image (components/landing/share-card.tsx), served at <page>/opengraph-image/card: the address
// lib/rivals.ts `rivalSitePage` names for the structured data.
export const contentType = "image/png";
export const generateStaticParams = () => RIVALS.map((r) => ({ rival: r.slug }));

export function generateImageMetadata({ params }: { params: { rival: string } }) {
  const r = rivalOf(params.rival);
  return [{ id: "card", alt: (r ? rivalSitePage(r) : COMPARE_PAGE.page).card.alt, size: SHARE_SIZE, contentType }];
}

export default async function Image({ params }: { params: Promise<{ rival: string }> }) {
  const r = rivalOf((await params).rival);
  return shareCard(r ? rivalSitePage(r) : COMPARE_PAGE.page);
}
