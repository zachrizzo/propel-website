import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Sign-in callbacks are not pages. Account pages stay crawlable so their noindex is seen.
    // AI crawlers are named explicitly so there is no doubt they are welcome;
    // they get the same rules as everyone else.
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/auth/"] },
      {
        userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "CCBot"],
        allow: "/",
        disallow: ["/auth/"],
      },
    ],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
