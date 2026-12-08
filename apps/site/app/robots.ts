import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Open to every crawler: the site is the launch. The assistants' crawlers are named so that nobody has to guess whether
// "*" was meant for them: the ones that fetch a page to answer a question, and the ones that read for training. The
// app (apps/app) refuses every crawler itself.
const ASSISTANTS = ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User", "ClaudeBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Bingbot", "Applebot-Extended", "CCBot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: ASSISTANTS, allow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
