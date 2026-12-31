import type { MetadataRoute } from "next";
import { getSiteSettings, listFigures } from "@/lib/db";
import { SECTIONS } from "@/lib/sections";

export const dynamic = "force-dynamic";

function getBaseUrl(): string {
  const settings = getSiteSettings();
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || settings.siteDomain || "").trim();
  if (!raw) return "http://localhost:3000";
  return raw.startsWith("http") ? raw.replace(/\/+$/, "") : `https://${raw.replace(/\/+$/, "")}`;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getBaseUrl();
  const figures = listFigures({ includeDrafts: false });

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...SECTIONS.map((sec) => ({
      url: `${baseUrl}/section/${sec.key}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...figures.map((fig) => ({
      url: `${baseUrl}/figure/${encodeURIComponent(fig.slug)}`,
      lastModified: new Date(fig.updatedAt || fig.createdAt),
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
  ];

  return entries;
}
