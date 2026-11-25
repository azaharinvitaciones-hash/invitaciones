import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/privacidad", "/terminos"], disallow: ["/i/", "/panel", "/admin", "/checkin", "/album", "/api", "/vista-previa", "/muestra", "/dev", "/login"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
