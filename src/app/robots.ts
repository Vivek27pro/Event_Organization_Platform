import { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/templates", "/templates/*", "/explore", "/e/*", "/privacy", "/terms"],
        disallow: [
          "/dashboard",
          "/dashboard/*",
          "/admin",
          "/admin/*",
          "/api",
          "/api/*",
          "/orders",
          "/orders/*",
          "/t",
          "/t/*",
          "/my-tickets",
          "/my-tickets/*",
          "/invite",
          "/invite/*",
          "/rsvp",
          "/rsvp/*",
          "/join",
          "/join/*",
          "/f",
          "/f/*",
          "/storage",
          "/storage/*",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
