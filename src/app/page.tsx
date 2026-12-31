import { Navbar } from "@/components/Navbar";
import { HomeLibraryClient } from "@/components/HomeLibraryClient";
import { SiteFooter } from "@/components/SiteFooter";
import { getSiteSettings, listFigures } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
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
        activeSection="all"
      />
      <div className="flex-1">
        <HomeLibraryClient figures={figures} settings={settings} />
      </div>
      <SiteFooter settings={settings} />
    </div>
  );
}
