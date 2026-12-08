import { SHARE_SIZE, shareCard } from "@/components/landing/share-card";
import { CHANNEL_PAGES, channelPage } from "@/lib/channel-pages";
import { CHANNELS_PAGE, channelSitePage } from "@/lib/pages";

// Each channel page has its own share image (components/landing/share-card.tsx): its H1, and the channel's tile on the
// ring of the person who wears it. One image per page, with its own alt (generateImageMetadata), served at
// <page>/opengraph-image/card: the address lib/pages.ts `channelSitePage` names for the structured data.
export const contentType = "image/png";
export const generateStaticParams = () => CHANNEL_PAGES.map((c) => ({ channel: c.slug }));

export function generateImageMetadata({ params }: { params: { channel: string } }) {
  const c = channelPage(params.channel);
  return [{ id: "card", alt: (c ? channelSitePage(c) : CHANNELS_PAGE).card.alt, size: SHARE_SIZE, contentType }];
}

export default async function Image({ params }: { params: Promise<{ channel: string }> }) {
  const c = channelPage((await params).channel);
  return shareCard(c ? channelSitePage(c) : CHANNELS_PAGE);
}
