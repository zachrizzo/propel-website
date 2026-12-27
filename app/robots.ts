import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Keep the public pages accessible to search and answer engines. Authentication
  // protects private data. Crawlers can read the noindex on signed-out pages.
  const access = { allow: "/", disallow: ["/auth/"] };
  return {
    rules: [
      { userAgent: "*", ...access },
      { userAgent: ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Bingbot", "Googlebot"], ...access },
    ],
    sitemap: site.url + "/sitemap.xml",
  };
}
