import type { MetadataRoute } from "next";
import { absoluteUrl, getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/rss-x.xml",
          "/news-sitemap.xml",
          "/favicon.ico",
          "/icon.png",
          "/icon-96.png",
          "/apple-touch-icon.png",
          "/logo-celiad.png",
          "/og-image.png",
          "/images/",
          "/_next/static/",
          "/_next/image",
        ],
        disallow: ["/admin", "/admin/", "/login", "/api/"],
      },
    ],
    sitemap: [
      absoluteUrl("/sitemap.xml"),
      absoluteUrl("/news-sitemap.xml"),
    ],
    host: getSiteUrl(),
  };
}
