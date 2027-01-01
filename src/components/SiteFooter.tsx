import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { SECTIONS } from "@/lib/sections";
import type { SiteSettings } from "@/lib/types";
import { BrandLogoMark } from "./BrandLogo";
import { getConfiguredSocials, SocialPlatformIcon } from "./SocialIcons";

interface SiteFooterProps {
  settings: SiteSettings;
}

export function SiteFooter({ settings }: SiteFooterProps) {
  const socials = getConfiguredSocials({
    youtube: settings.youtubeChannelUrl,
    instagram: settings.instagramUrl,
    tiktok: settings.tiktokUrl,
    facebook: settings.facebookUrl,
  });

  return (
    <footer
      className="relative border-t py-8 text-xs"
      style={{
        borderColor: "var(--border-warm)",
        backgroundColor: "var(--bg-surface)",
        color: "var(--ink-muted)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(213, 169, 86, 0.5) 30%, rgba(123, 36, 42, 0.55) 50%, rgba(213, 169, 86, 0.5) 70%, transparent 100%)",
        }}
      />
      <div className="mx-auto max-w-6xl px-4 space-y-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogoMark size={36} />
            <div className="text-right">
              <p
                className="font-editorial text-base font-bold"
                style={{ color: "var(--ink-primary)" }}
              >
                {settings.siteTitle}
              </p>
              {settings.brandTagline && (
                <p
                  className="text-[11px]"
                  style={{ color: "var(--accent-gold)" }}
                >
                  {settings.brandTagline}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {SECTIONS.map((sec) => (
              <Link
                key={sec.key}
                href={`/section/${sec.key}`}
                className="hover:underline font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                {sec.shortTitle}
              </Link>
            ))}
          </div>
        </div>

        {socials.length > 0 && (
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            {socials.map((s) => (
              <a
                key={s.platform}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold active:scale-95 transition-all hover:opacity-85"
                style={{
                  backgroundColor: s.accentBg,
                  borderColor: s.accentBorder,
                  color: s.accentColor,
                }}
              >
                <SocialPlatformIcon platform={s.platform} className="w-3.5 h-3.5" />
                <span>{s.label}</span>
              </a>
            ))}
          </div>
        )}

        <div
          className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t pt-4 text-[11px]"
          style={{ borderColor: "var(--border-warm)" }}
        >
          <p className="text-center sm:text-right">
            {settings.footerText ||
              "جميع الملفات مرفقة بصور صفحات المصادر الأصلية للتحقق والمراجعة العلمية."}
          </p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity"
            title="لوحة الإدارة"
          >
            <ShieldCheck className="w-3 h-3" />
            <span>الإدارة</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
