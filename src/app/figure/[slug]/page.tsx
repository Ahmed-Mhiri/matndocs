import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { FigureReaderClient } from "@/components/FigureReaderClient";
import { SiteFooter } from "@/components/SiteFooter";
import {
  getPublicFigureBySlug,
  getSiteSettings,
  listPublishedSlugs,
} from "@/lib/db";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  try {
    return listPublishedSlugs().map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

// Deduplicate SQLite + compiled HTML lookup between generateMetadata() and FigurePage()
const getCachedPublishedFigure = cache((slug: string) =>
  getPublicFigureBySlug(slug, false)
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const figure = getCachedPublishedFigure(decoded);
  if (!figure) return { title: "غير موجود" };

  const description = figure.summary || figure.subtitle;
  const ogImage = figure.coverImage || "/brand/youtube-avatar-800.jpg";

  return {
    title: figure.title,
    description,
    openGraph: {
      type: "article",
      title: figure.title,
      description,
      images: [{ url: ogImage, alt: figure.displayName }],
    },
    twitter: {
      card: "summary_large_image",
      title: figure.title,
      description,
      images: [ogImage],
    },
  };
}

export default async function FigurePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);

  // Pure static/ISR path — never calls cookies(), enabling full Next.js + CDN caching and instant prefetch
  const figure = getCachedPublishedFigure(decoded);
  if (!figure) notFound();

  const settings = getSiteSettings();
  const socialLinks = {
    youtube: settings.youtubeChannelUrl,
    instagram: settings.instagramUrl,
    tiktok: settings.tiktokUrl,
    facebook: settings.facebookUrl,
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <Navbar
        siteTitle={settings.siteTitle}
        brandTagline={settings.brandTagline}
        socialLinks={socialLinks}
        activeSection={figure.section}
        compact
      />

      <div className="flex-1">
        <FigureReaderClient figure={figure} socialChannels={socialLinks} />
      </div>

      <SiteFooter settings={settings} />
    </div>
  );
}
