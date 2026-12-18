import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://dilwise.vercel.app"
  ).replace(/\/+$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/privacy"],
      disallow: ["/app", "/api", "/auth", "/login", "/signup"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
