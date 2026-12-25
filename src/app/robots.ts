import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

// Crawlers that only cost server time: SEO scrapers and AI training bots.
const UNWANTED = [
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "PetalBot",
  "Bytespider",
  "BLEXBot",
  "DataForSeoBot",
  "GPTBot",
  "CCBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Amazonbot",
  "meta-externalagent",
  "PerplexityBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: UNWANTED, disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        // Private pages, plus search results (endless query URLs with nothing to index).
        disallow: [
          "/api/",
          "/me",
          "/settings",
          "/practice",
          "/search",
          "/signin",
          "/contribute",
          "/moderation",
          "/leaderboard",
        ],
        crawlDelay: 5,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
