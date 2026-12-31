import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { HomeLibraryClient } from "@/components/HomeLibraryClient";
import { SiteFooter } from "@/components/SiteFooter";
import { getSiteSettings, listFigures } from "@/lib/db";
import { SECTION_MAP, SECTIONS, type SectionKey } from "@/lib/sections";

export const revalidate = 300;

export function generateStaticParams() {
  return SECTIONS.map((s) => ({ section: s.key }));
}

function isValidSection(s: string): s is SectionKey {
  return s in SECTION_MAP;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!isValidSection(section)) return { title: "قسم غير موجود" };
  const meta = SECTION_MAP[section];
  return {
    title: meta.title,
    description: meta.description,
  };
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isValidSection(section)) notFound();

  const settings = getSiteSettings();
  const figures = listFigures({ includeDrafts: false });

  return (
    <div className="min-h-dvh flex flex-col">
      <Navbar
        siteTitle={settings.siteTitle}
        brandTagline={settings.brandTagline}
        socialLinks={{
          youtube: settings.youtubeChannelUrl,
          instagram: settings.instagramUrl,
          tiktok: settings.tiktokUrl,
          facebook: settings.facebookUrl,
        }}
        activeSection={section}
      />
      <div className="flex-1">
        <HomeLibraryClient
          figures={figures}
          settings={settings}
          lockSection={section}
        />
      </div>
      <SiteFooter settings={settings} />
    </div>
  );
}
