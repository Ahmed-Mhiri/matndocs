import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const settings = getSiteSettings();
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || settings.siteDomain || "").trim();
  const baseUrl = raw
    ? raw.startsWith("http")
      ? raw.replace(/\/+$/, "")
      : `https://${raw.replace(/\/+$/, "")}`
    : undefined;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/admin"],
      },
    ],
    sitemap: baseUrl ? `${baseUrl}/sitemap.xml` : undefined,
  };
}
