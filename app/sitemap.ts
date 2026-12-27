import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  // Omit lastmod until the publishing pipeline can supply real per-page dates.
  return ["/", "/pricing", "/how-to-auto-apply-to-jobs", "/job-application-agent", "/privacy"]
    .map(path => ({ url: new URL(path, site.url).href }));
}
