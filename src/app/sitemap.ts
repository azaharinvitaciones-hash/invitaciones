import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/privacidad", "/terminos"].map((path) => ({ url: `${siteUrl}${path}`, changeFrequency: "weekly", priority: path ? 0.3 : 1 }));
}
