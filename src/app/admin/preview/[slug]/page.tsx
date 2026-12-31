import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { FigureReaderClient } from "@/components/FigureReaderClient";
import { SiteFooter } from "@/components/SiteFooter";
import { isAdminAuthenticated } from "@/lib/auth";
import { getPublicFigureBySlug, getSiteSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPreviewFigurePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const isAdmin = await isAdminAuthenticated();
  if (!isAdmin) redirect("/admin/login");

  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const figure = getPublicFigureBySlug(decoded, true);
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

      {figure.status === "draft" && (
        <div
          className="border-b px-4 py-2 text-center text-xs font-semibold"
          style={{
            backgroundColor: "var(--accent-gold-soft)",
            borderColor: "var(--accent-gold)",
            color: "var(--accent-burgundy)",
          }}
        >
          معاينة مسودة (غير منشورة للعامة بعد — تظهر لك فقط لأنك مسجّل كمدير)
        </div>
      )}

      <div className="flex-1">
        <FigureReaderClient figure={figure} socialChannels={socialLinks} />
      </div>

      <SiteFooter settings={settings} />
    </div>
  );
}
