import type { MetadataRoute } from "next";
import { PAGES, pageUrl, shareImageUrl } from "@/lib/pages";

// Every indexed page (lib/pages.ts), each with the day its words last changed (a lastmod that moves
// with the content, never with a deploy, never in the future) and its share image. The 404 is left out.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PAGES.map((p) => {
    const updated = new Date(p.updated);
    return { url: pageUrl(p), lastModified: updated > now ? now : updated, changeFrequency: p.changeFrequency, priority: p.priority, images: [shareImageUrl(p)] };
  });
}
