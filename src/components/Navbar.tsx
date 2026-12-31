"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  Moon,
  ScrollText,
  Sun,
  X,
} from "lucide-react";
import { SECTIONS, type SectionKey } from "@/lib/sections";
import { BrandLockup } from "./BrandLogo";
import {
  getConfiguredSocials,
  SocialPlatformIcon,
  type SocialLinksInput,
} from "./SocialIcons";
import { useTheme, type ReadingTheme } from "./ThemeProvider";

interface NavbarProps {
  siteTitle: string;
  brandTagline?: string;
  youtubeChannelUrl?: string;
  socialLinks?: SocialLinksInput;
  activeSection?: SectionKey | "all";
  compact?: boolean;
}

const THEME_OPTIONS: {
  id: ReadingTheme;
  label: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "parchment",
    label: "مخطوطة",
    icon: <ScrollText className="w-3.5 h-3.5" />,
  },
  { id: "light", label: "نهاري", icon: <Sun className="w-3.5 h-3.5" /> },
  { id: "dark", label: "ليلي", icon: <Moon className="w-3.5 h-3.5" /> },
];

export function Navbar({
  siteTitle,
  brandTagline,
  youtubeChannelUrl,
  socialLinks,
  activeSection,
  compact = false,
}: NavbarProps) {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const socials = getConfiguredSocials({
    youtube: socialLinks?.youtube ?? youtubeChannelUrl,
    instagram: socialLinks?.instagram,
    tiktok: socialLinks?.tiktok,
    facebook: socialLinks?.facebook,
  });

  const resolvedActive =
    activeSection ??
    (pathname === "/"
      ? "all"
      : (SECTIONS.find((s) => pathname.startsWith(`/section/${s.key}`))?.key ??
        undefined));

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: "color-mix(in srgb, var(--bg-page) 90%, transparent)",
        borderColor: "var(--border-warm)",
      }}
    >
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-2.5 px-3.5 sm:px-4 ${
          compact ? "h-13 sm:h-14" : "h-14 sm:h-16"
        }`}
      >
        {/* Top-Right Primary Brand Anchor (RTL) */}
        <Link
          href="/"
          className="group min-w-0 shrink-0"
          aria-label={siteTitle}
        >
          <BrandLockup
            siteTitle={siteTitle}
            tagline={brandTagline}
            compact={compact}
          />
        </Link>

        {/* Center Desktop Section Navigation */}
        <nav
          aria-label="أقسام الموقع"
          className="hidden lg:flex items-center gap-1 rounded-full border px-1.5 py-1"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 80%, transparent)",
            borderColor: "var(--border-warm)",
          }}
        >
          <Link
            href="/"
            className="rounded-full px-3 py-1 text-xs font-semibold transition-all"
            style={{
              backgroundColor:
                resolvedActive === "all"
                  ? "var(--accent-burgundy)"
                  : "transparent",
              color:
                resolvedActive === "all" ? "#FFFDF8" : "var(--ink-secondary)",
            }}
          >
            الرئيسية
          </Link>
          {SECTIONS.map((sec) => {
            const isActive = resolvedActive === sec.key;
            return (
              <Link
                key={sec.key}
                href={`/section/${sec.key}`}
                className="rounded-full px-3 py-1 text-xs font-semibold transition-all hover:opacity-90"
                style={{
                  backgroundColor: isActive
                    ? "var(--accent-burgundy)"
                    : "transparent",
                  color: isActive ? "#FFFDF8" : "var(--ink-secondary)",
                }}
              >
                {sec.shortTitle}
              </Link>
            );
          })}
        </nav>

        {/* Top-Left Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {socials.length > 0 && (
            <div className="hidden sm:flex items-center gap-1">
              {socials.map((s) => (
                <a
                  key={s.platform}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-full border px-2 text-xs font-semibold transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: s.accentBg,
                    borderColor: s.accentBorder,
                    color: s.accentColor,
                  }}
                  title={s.label}
                  aria-label={s.label}
                >
                  <SocialPlatformIcon platform={s.platform} className="w-3.5 h-3.5" />
                  {s.platform === "youtube" && (
                    <span className="hidden xl:inline">القناة</span>
                  )}
                </a>
              ))}
            </div>
          )}

          {/* Theme Switcher */}
          <div
            className="flex items-center rounded-full border p-0.5"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-warm)",
            }}
            role="group"
            aria-label="نمط القراءة"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  title={opt.label}
                  className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-all cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--bg-surface)"
                      : "transparent",
                    color: active
                      ? "var(--accent-burgundy)"
                      : "var(--ink-muted)",
                    boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                  }}
                >
                  {opt.icon}
                  <span className="hidden xl:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex lg:hidden h-10 w-10 items-center justify-center rounded-full border active:scale-95 transition-transform cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-warm)",
              color: "var(--ink-primary)",
            }}
            aria-label="فتح القائمة"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" />
            ) : (
              <Menu className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Section Drawer + Backdrop */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-14 z-30 bg-black/35 backdrop-blur-[1px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative z-40 lg:hidden border-t px-3.5 py-3 space-y-2.5 shadow-xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-warm)",
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold text-center active:scale-95 transition-transform"
                style={{
                  backgroundColor:
                    resolvedActive === "all"
                      ? "var(--accent-burgundy)"
                      : "var(--bg-page)",
                  borderColor:
                    resolvedActive === "all"
                      ? "var(--accent-burgundy)"
                      : "var(--border-warm)",
                  color:
                    resolvedActive === "all" ? "#FFFDF8" : "var(--ink-primary)",
                }}
              >
                الرئيسية
              </Link>
              {SECTIONS.map((sec) => {
                const isActive = resolvedActive === sec.key;
                return (
                  <Link
                    key={sec.key}
                    href={`/section/${sec.key}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold text-center active:scale-95 transition-transform"
                    style={{
                      backgroundColor: isActive
                        ? "var(--accent-burgundy)"
                        : "var(--bg-page)",
                      borderColor: isActive
                        ? "var(--accent-burgundy)"
                        : "var(--border-warm)",
                      color: isActive ? "#FFFDF8" : "var(--ink-primary)",
                    }}
                  >
                    {sec.title}
                  </Link>
                );
              })}
            </div>
            {socials.length > 0 && (
              <div
                className="pt-2 border-t space-y-1.5"
                style={{ borderColor: "var(--border-warm)" }}
              >
                <p
                  className="text-[11px] font-semibold text-center"
                  style={{ color: "var(--ink-muted)" }}
                >
                  القناة وحسابات المقاطع القصيرة
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {socials.map((s) => (
                    <a
                      key={s.platform}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold active:scale-95 transition-transform"
                      style={{
                        backgroundColor: s.accentBg,
                        borderColor: s.accentBorder,
                        color: s.accentColor,
                      }}
                    >
                      <SocialPlatformIcon platform={s.platform} className="w-4 h-4" />
                      <span>{s.label}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}
