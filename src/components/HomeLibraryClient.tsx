"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookMarked,
  Clock,
  Compass,
  FileImage,
  Library,
  PlayCircle,
  Scale,
  Search,
  Sparkles,
  Swords,
  Users,
  X,
} from "lucide-react";
import {
  getSectionMeta,
  SECTIONS,
  type SectionKey,
} from "@/lib/sections";
import type { FigureSummary, SiteSettings } from "@/lib/types";
import { BrandLogoMark } from "./BrandLogo";
import { getConfiguredSocials, SocialPlatformIcon } from "./SocialIcons";

interface HomeLibraryClientProps {
  figures: FigureSummary[];
  settings: SiteSettings;
  initialSection?: SectionKey | "all";
  lockSection?: SectionKey;
}

function SectionIcon({
  section,
  className = "w-4 h-4",
}: {
  section: SectionKey;
  className?: string;
}) {
  switch (section) {
    case "figures":
      return <Users className={className} />;
    case "events":
      return <Compass className={className} />;
    case "battles":
      return <Swords className={className} />;
    case "investigations":
      return <Scale className={className} />;
  }
}

export function HomeLibraryClient({
  figures,
  settings,
  initialSection = "all",
  lockSection,
}: HomeLibraryClientProps) {
  const [search, setSearch] = useState("");
  const [selectedSection, setSelectedSection] = useState<SectionKey | "all">(
    lockSection ?? initialSection
  );

  const activeSectionMeta = lockSection ? getSectionMeta(lockSection) : null;
  const siteSocials = useMemo(
    () =>
      getConfiguredSocials({
        youtube: settings.youtubeChannelUrl,
        instagram: settings.instagramUrl,
        tiktok: settings.tiktokUrl,
        facebook: settings.facebookUrl,
      }),
    [
      settings.youtubeChannelUrl,
      settings.instagramUrl,
      settings.tiktokUrl,
      settings.facebookUrl,
    ]
  );

  const sectionCounts = useMemo(() => {
    const counts: Record<SectionKey, { items: number; docs: number }> = {
      figures: { items: 0, docs: 0 },
      events: { items: 0, docs: 0 },
      battles: { items: 0, docs: 0 },
      investigations: { items: 0, docs: 0 },
    };
    for (const f of figures) {
      counts[f.section].items += 1;
      counts[f.section].docs += f.referencesCount;
    }
    return counts;
  }, [figures]);

  const totalDocs = useMemo(
    () => figures.reduce((acc, f) => acc + f.referencesCount, 0),
    [figures]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const effectiveSection = lockSection ?? selectedSection;
    return figures.filter((f) => {
      const secOk =
        effectiveSection === "all" || f.section === effectiveSection;
      if (!secOk) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q) ||
        f.subtitle.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.era.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [figures, search, selectedSection, lockSection]);

  return (
    <main>
      {/* Cinematic Archival Cover Hero (matches Matn brand covers across all themes) */}
      <section
        className="relative overflow-hidden border-b bg-[#0B0907]"
        style={{ borderColor: "rgba(213, 169, 86, 0.35)" }}
      >
        {/* Optimized Archival Library Backdrop */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/hero-archival-bg.webp"
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_64%] sm:object-[center_58%] opacity-90 select-none"
        />

        {/* Balanced Obsidian Radial Scrim (keeps books/scrolls visible on flanks, AAA contrast in center) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 82% at 50% 46%, rgba(10, 8, 6, 0.82) 0%, rgba(11, 9, 7, 0.68) 52%, rgba(10, 8, 6, 0.42) 86%, rgba(8, 6, 5, 0.7) 100%)",
          }}
        />

        {/* Warm Gold & Crimson Ambient Center Aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[320px] w-[360px] sm:h-[380px] sm:w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(213, 169, 86, 0.2) 0%, rgba(184, 41, 49, 0.11) 48%, transparent 74%)",
          }}
        />

        {/* Subtle Islamic 8-Pointed Geometric Filigree Watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 400"
          fill="none"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[310px] w-[310px] sm:h-[460px] sm:w-[460px] -translate-x-1/2 -translate-y-1/2 opacity-[0.13] sm:opacity-[0.09] select-none"
        >
          <circle cx="200" cy="200" r="186" stroke="#D5A956" strokeWidth="1.2" />
          <circle
            cx="200"
            cy="200"
            r="172"
            stroke="#D5A956"
            strokeWidth="0.7"
            strokeDasharray="4 6"
          />
          <circle cx="200" cy="200" r="142" stroke="#B82931" strokeWidth="1" />
          <rect x="82" y="82" width="236" height="236" stroke="#D5A956" strokeWidth="1.2" />
          <rect
            x="82"
            y="82"
            width="236"
            height="236"
            stroke="#D5A956"
            strokeWidth="1.2"
            transform="rotate(45 200 200)"
          />
        </svg>

        {/* Illuminated Museum Corner Hairline Frame (mobile + desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-lg border"
          style={{ borderColor: "rgba(213, 169, 86, 0.22)" }}
        >
          <span className="absolute -top-px -left-px h-3.5 w-3.5 sm:h-5 sm:w-5 border-t-2 border-l-2 border-[#F6D98B]/70" />
          <span className="absolute -top-px -right-px h-3.5 w-3.5 sm:h-5 sm:w-5 border-t-2 border-r-2 border-[#F6D98B]/70" />
          <span className="absolute -bottom-px -left-px h-3.5 w-3.5 sm:h-5 sm:w-5 border-b-2 border-l-2 border-[#F6D98B]/70" />
          <span className="absolute -bottom-px -right-px h-3.5 w-3.5 sm:h-5 sm:w-5 border-b-2 border-r-2 border-[#F6D98B]/70" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 mx-auto max-w-4xl px-5 py-5 sm:px-6 sm:py-11 text-center">
          {/* Unified Medallion Emblem + Crimson-Gold Eyebrow */}
          {!lockSection ? (
            <div className="mb-2.5 sm:mb-4 flex flex-col items-center gap-2 sm:gap-2.5">
              <div
                className="rounded-full p-[3px]"
                style={{
                  background:
                    "linear-gradient(145deg, #F6D98B 0%, #D5A956 50%, #7E2027 100%)",
                  boxShadow:
                    "0 10px 30px rgba(0, 0, 0, 0.8), 0 0 28px rgba(213, 169, 86, 0.28)",
                }}
              >
                <span className="block sm:hidden">
                  <BrandLogoMark size={58} />
                </span>
                <span className="hidden sm:block">
                  <BrandLogoMark size={70} />
                </span>
              </div>

              <div
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border px-3 py-0.5 sm:px-3.5 sm:py-1 text-[11px] sm:text-xs font-semibold backdrop-blur-sm"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(184, 41, 49, 0.34) 0%, rgba(123, 36, 42, 0.24) 100%)",
                  borderColor: "rgba(213, 169, 86, 0.48)",
                  color: "#F6D98B",
                }}
              >
                <Library className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {settings.brandTagline ||
                    "منصّة التوثيق والتحقيق التاريخي بالوثائق المصوّرة"}
                </span>
              </div>
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold mb-2.5 sm:mb-3 backdrop-blur-sm"
              style={{
                background:
                  "linear-gradient(135deg, rgba(184, 41, 49, 0.36) 0%, rgba(123, 36, 42, 0.25) 100%)",
                borderColor: "rgba(213, 169, 86, 0.5)",
                color: "#F6D98B",
              }}
            >
              <SectionIcon section={lockSection} className="w-3.5 h-3.5" />
              <span>قسم {activeSectionMeta?.title}</span>
            </div>
          )}

          {/* Editorial Title */}
          <h1
            className="font-editorial text-[34px] sm:text-5xl font-bold leading-snug tracking-tight"
            style={{
              color: "#FFF8EB",
              textShadow:
                "0 6px 24px rgba(0, 0, 0, 0.92), 0 0 24px rgba(213, 169, 86, 0.2)",
            }}
          >
            {activeSectionMeta ? activeSectionMeta.title : settings.siteTitle}
          </h1>

          {/* Ornamental Gold-Crimson Diamond Rule */}
          <div
            aria-hidden="true"
            className="mx-auto mt-2 sm:mt-3 flex w-40 sm:w-64 items-center justify-center gap-2.5"
          >
            <span className="h-[1.5px] flex-1 bg-gradient-to-l from-[#F6D98B] via-[#D5A956]/70 to-transparent" />
            <span className="h-2 w-2 rotate-45 border border-[#F6D98B] bg-[#B82931] shadow-[0_0_10px_rgba(213,169,86,0.55)]" />
            <span className="h-[1.5px] flex-1 bg-gradient-to-r from-[#F6D98B] via-[#D5A956]/70 to-transparent" />
          </div>

          {activeSectionMeta ? (
            <p className="mt-2 text-xs sm:text-base max-w-2xl mx-auto leading-relaxed text-[#E3D8C6]">
              {activeSectionMeta.description}
            </p>
          ) : (
            <>
              {settings.siteSubtitle && (
                <p
                  className="mt-1.5 sm:mt-2.5 font-editorial text-[15px] sm:text-2xl max-w-2xl mx-auto leading-relaxed"
                  style={{
                    color: "#F6D98B",
                    textShadow: "0 2px 12px rgba(0, 0, 0, 0.85)",
                  }}
                >
                  {settings.siteSubtitle}
                </p>
              )}
              {settings.siteDescription && (
                <p className="hidden sm:block mt-2 text-sm sm:text-[15px] max-w-2xl mx-auto leading-relaxed text-[#DDD1BE]">
                  {settings.siteDescription}
                </p>
              )}
            </>
          )}

          {/* Frosted Obsidian-Gold Search Bar */}
          <div className="mt-3.5 sm:mt-6 mx-auto max-w-xl relative">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 z-10 -translate-y-1/2 w-4 h-4"
              style={{ color: "#E5BE67" }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeSectionMeta
                  ? `ابحث داخل قسم ${activeSectionMeta.title}...`
                  : "ابحث عن شخصية، حدث تاريخي، معركة، أو حقبة..."
              }
              className="archival-hero-input relative w-full min-h-[44px] sm:min-h-[46px] rounded-2xl border py-2.5 sm:py-3 pr-10 pl-10 text-sm sm:text-base backdrop-blur-md outline-none transition-all focus:border-[#F6D98B] focus:ring-2 focus:ring-[#D5A956]/30"
              style={{
                backgroundColor: "rgba(20, 16, 13, 0.84)",
                borderColor: "rgba(213, 169, 86, 0.5)",
                color: "#FFF8EB",
                boxShadow:
                  "0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 248, 235, 0.06)",
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 z-10 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer text-[#D5A956] hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Archival Stats Pill */}
          <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2">
            <div
              className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:gap-3 rounded-2xl sm:rounded-full border px-3.5 py-1.5 sm:px-4 text-[11.5px] sm:text-sm backdrop-blur-sm"
              style={{
                backgroundColor: "rgba(18, 14, 11, 0.74)",
                borderColor: "rgba(213, 169, 86, 0.32)",
                color: "#D5C8B5",
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <BookMarked className="w-3.5 h-3.5 text-[#F6D98B]" />
                <strong className="text-[#FFF8EB] tabular-nums">
                  {filtered.length}
                </strong>{" "}
                {filtered.length === 1 ? "ملف موثّق" : "ملفات موثّقة"}
              </span>
              <span className="text-[#D5A956]/40">•</span>
              <span className="inline-flex items-center gap-1.5">
                <FileImage className="w-3.5 h-3.5 text-[#E5737A]" />
                <strong className="text-[#FFF8EB] tabular-nums">
                  {lockSection
                    ? sectionCounts[lockSection].docs
                    : totalDocs}
                </strong>{" "}
                وثيقة مصوّرة من أمهات الكتب
              </span>
            </div>
          </div>

          {/* Site-wide Social Accounts styled in Luminous Obsidian-Gold Glass */}
          {siteSocials.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              {siteSocials.map((s) => (
                <a
                  key={s.platform}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold backdrop-blur-sm active:scale-95 transition-all hover:border-[#F6D98B] hover:bg-[#231C15]/90"
                  style={{
                    backgroundColor: "rgba(22, 18, 14, 0.78)",
                    borderColor: "rgba(213, 169, 86, 0.38)",
                    color: "#F6E7C8",
                  }}
                >
                  <SocialPlatformIcon
                    platform={s.platform}
                    className="w-3.5 h-3.5 text-[#F6D98B]"
                  />
                  <span>
                    {s.platform === "youtube" ? "قناة يوتيوب" : s.label}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Gold-Crimson Signature Hairline Transition */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(213, 169, 86, 0.65) 28%, rgba(184, 41, 49, 0.85) 50%, rgba(213, 169, 86, 0.65) 72%, transparent 100%)",
          }}
        />
      </section>

      {/* 4-Section Showcase: Horizontal snap-scroll strip on mobile (keeps personage cards above fold!), 4-col grid on desktop */}
      {!lockSection && (
        <section className="mx-auto max-w-6xl px-3.5 sm:px-4 pt-5 sm:pt-7 pb-1 sm:pb-2">
          <div className="mb-2.5 sm:mb-3.5 flex items-center justify-between">
            <h2
              className="font-editorial text-lg sm:text-2xl font-bold"
              style={{ color: "var(--ink-primary)" }}
            >
              أقسام الموسوعة التحقيقية
            </h2>
            {selectedSection !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedSection("all")}
                className="text-xs font-bold underline cursor-pointer"
                style={{ color: "var(--accent-burgundy)" }}
              >
                عرض جميع الأقسام
              </button>
            )}
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 -mx-3.5 px-3.5 pb-1.5 no-scrollbar sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible">
            {SECTIONS.map((sec) => {
              const count = sectionCounts[sec.key];
              const isSelected = selectedSection === sec.key;
              return (
                <div
                  key={sec.key}
                  onClick={() =>
                    setSelectedSection(isSelected ? "all" : sec.key)
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedSection(isSelected ? "all" : sec.key);
                    }
                  }}
                  className="group relative flex w-[238px] snap-start shrink-0 sm:w-auto sm:min-w-0 sm:shrink flex-col justify-between rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 cursor-pointer active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-md"
                  style={{
                    backgroundColor: isSelected
                      ? "var(--accent-burgundy-soft)"
                      : "var(--bg-surface)",
                    borderColor: isSelected
                      ? "var(--accent-burgundy)"
                      : "var(--border-warm)",
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-xl border"
                        style={{
                          backgroundColor: isSelected
                            ? "var(--accent-burgundy)"
                            : "var(--accent-gold-soft)",
                          borderColor: isSelected
                            ? "var(--accent-burgundy)"
                            : "var(--border-strong)",
                          color: isSelected
                            ? "#FFFDF8"
                            : "var(--accent-burgundy)",
                        }}
                      >
                        <SectionIcon section={sec.key} className="w-4 h-4" />
                      </span>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums"
                        style={{
                          backgroundColor: "var(--bg-page)",
                          borderColor: "var(--border-warm)",
                          color:
                            count.items > 0
                              ? "var(--accent-burgundy)"
                              : "var(--ink-muted)",
                        }}
                      >
                        {count.items > 0 ? `${count.items} ملف` : "قريباً"}
                      </span>
                    </div>

                    <h3
                      className="font-editorial text-lg font-bold"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {sec.title}
                    </h3>
                    <p
                      className="mt-1 text-xs leading-relaxed line-clamp-2"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {sec.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-[11px]" style={{ borderColor: "var(--border-warm)" }}>
                    <span style={{ color: "var(--ink-muted)" }}>
                      {count.docs > 0
                        ? `${count.docs} وثيقة مصوّرة`
                        : "قيد التوثيق"}
                    </span>
                    <Link
                      href={`/section/${sec.key}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-bold hover:underline"
                      style={{ color: "var(--accent-burgundy)" }}
                    >
                      <span>صفحة القسم</span>
                      <ArrowLeft className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Dossiers Grid */}
      <section className="mx-auto max-w-6xl px-3.5 sm:px-4 py-4 sm:py-9">
        {!lockSection && (
          <div className="mb-4 sm:mb-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedSection("all")}
              className="shrink-0 min-h-[38px] rounded-full border px-4 py-1.5 text-xs sm:text-sm font-semibold active:scale-95 transition-all cursor-pointer"
              style={{
                backgroundColor:
                  selectedSection === "all"
                    ? "var(--accent-burgundy)"
                    : "var(--bg-surface)",
                borderColor:
                  selectedSection === "all"
                    ? "var(--accent-burgundy)"
                    : "var(--border-warm)",
                color:
                  selectedSection === "all"
                    ? "#FFFDF8"
                    : "var(--ink-secondary)",
              }}
            >
              الكل ({figures.length})
            </button>
            {SECTIONS.map((sec) => {
              const active = selectedSection === sec.key;
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setSelectedSection(sec.key)}
                  className="shrink-0 min-h-[38px] inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-semibold active:scale-95 transition-all cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--accent-burgundy)"
                      : "var(--bg-surface)",
                    borderColor: active
                      ? "var(--accent-burgundy)"
                      : "var(--border-warm)",
                    color: active ? "#FFFDF8" : "var(--ink-secondary)",
                  }}
                >
                  <SectionIcon section={sec.key} className="w-3.5 h-3.5" />
                  <span>
                    {sec.shortTitle} ({sectionCounts[sec.key].items})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {filtered.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-warm)",
            }}
          >
            <p className="font-editorial text-xl font-bold">
              {search.trim()
                ? "لم يتم العثور على نتائج مطابقة"
                : selectedSection !== "all"
                ? `لا توجد ملفات منشورة بعد في قسم ${getSectionMeta(selectedSection).title}`
                : "لا توجد ملفات منشورة بعد"}
            </p>
            <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              {search.trim()
                ? "جرّب البحث بكلمات أخرى أو تصفّح جميع الأقسام."
                : selectedSection !== "all"
                ? getSectionMeta(selectedSection).emptyHint
                : "يمكنك إضافة أول ملف تحقيقي ورفع صور الوثائق من لوحة الإدارة."}
            </p>
            {selectedSection !== "all" && !lockSection && (
              <button
                type="button"
                onClick={() => setSelectedSection("all")}
                className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-burgundy)",
                  color: "#FFFDF8",
                }}
              >
                استعراض جميع الملفات المتاحة
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filtered.map((figure, idx) => {
              const secMeta = getSectionMeta(figure.section);
              return (
                <Link
                  key={figure.id}
                  href={`/figure/${encodeURIComponent(figure.slug)}`}
                  prefetch={idx < 6 ? true : undefined}
                  className="perf-card group flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 active:scale-[0.985] hover:-translate-y-1 hover:shadow-xl"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                    boxShadow: "var(--shadow-card)",
                  }}
                >
                  {/* Cover Area */}
                  <div
                    className="relative aspect-[16/10] w-full overflow-hidden border-b flex items-center justify-center"
                    style={{
                      borderColor: "var(--border-warm)",
                      background:
                        figure.coverThumb || figure.coverImage
                          ? "var(--bg-subtle)"
                          : "#110E0B",
                    }}
                  >
                    {figure.coverThumb || figure.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={figure.coverThumb || figure.coverImage!}
                        alt={figure.displayName}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <>
                        {/* Archival Fallback Backdrop matching Brand Cover */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/brand/hero-archival-bg.webp"
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              "radial-gradient(ellipse 75% 80% at 50% 50%, rgba(12, 9, 7, 0.72) 0%, rgba(10, 8, 6, 0.88) 100%)",
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-2.5 rounded-lg border"
                          style={{ borderColor: "rgba(213, 169, 86, 0.24)" }}
                        />
                        <div className="relative z-10 flex flex-col items-center justify-center px-5 text-center">
                          <div
                            className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border"
                            style={{
                              borderColor: "rgba(246, 217, 139, 0.65)",
                              background:
                                "linear-gradient(135deg, rgba(184, 41, 49, 0.42) 0%, rgba(22, 17, 13, 0.9) 100%)",
                              color: "#F6D98B",
                              boxShadow: "0 6px 18px rgba(0,0,0,0.6)",
                            }}
                          >
                            <SectionIcon
                              section={figure.section}
                              className="w-5 h-5"
                            />
                          </div>
                          <span
                            className="font-editorial text-2xl font-bold leading-snug"
                            style={{
                              color: "#FFF8EB",
                              textShadow: "0 3px 14px rgba(0,0,0,0.9)",
                            }}
                          >
                            {figure.displayName}
                          </span>
                          {figure.era && (
                            <span
                              className="mt-1 text-[11px] font-medium"
                              style={{ color: "#E5C57B" }}
                            >
                              {figure.era}
                            </span>
                          )}
                        </div>
                      </>
                    )}

                    {/* Section Badge (Top-Right) */}
                    <span
                      className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                      style={
                        figure.coverThumb || figure.coverImage
                          ? {
                              backgroundColor:
                                "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
                              borderColor: "var(--border-strong)",
                              color: "var(--accent-burgundy)",
                            }
                          : {
                              backgroundColor: "rgba(18, 14, 11, 0.82)",
                              borderColor: "rgba(213, 169, 86, 0.42)",
                              color: "#F6D98B",
                            }
                      }
                    >
                      <SectionIcon
                        section={figure.section}
                        className="w-3 h-3"
                      />
                      {secMeta.shortTitle}
                    </span>

                    {/* Optional Video Linked Badge (Top-Left) */}
                    {figure.youtubeUrl && (
                      <span
                        className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-xs"
                        style={{
                          backgroundColor: "rgba(19, 17, 15, 0.85)",
                          color: "#E8C77B",
                          border: "1px solid rgba(213, 169, 86, 0.45)",
                        }}
                      >
                        <PlayCircle className="w-3 h-3" />
                        <span>حلقة فيديو</span>
                      </span>
                    )}

                    {/* Document Count Chip */}
                    <span
                      className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold shadow-xs"
                      style={{
                        backgroundColor: "var(--accent-burgundy)",
                        color: "#FFFDF8",
                      }}
                    >
                      <FileImage className="w-3 h-3" />
                      {figure.referencesCount} وثيقة
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--accent-gold)" }}>
                      <Sparkles className="w-3 h-3" />
                      <span>{figure.category}</span>
                    </div>

                    <h2
                      className="font-editorial text-lg sm:text-xl font-bold leading-snug group-hover:text-[var(--accent-burgundy)] transition-colors"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {figure.title}
                    </h2>

                    {figure.subtitle && (
                      <p
                        className="mt-1 text-xs sm:text-sm font-medium line-clamp-2"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {figure.subtitle}
                      </p>
                    )}

                    {figure.summary && (
                      <p
                        className="mt-2.5 text-xs sm:text-sm leading-relaxed line-clamp-3 flex-1"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {figure.summary}
                      </p>
                    )}

                    {/* Mini Strip of Actual Book Scan Thumbnails */}
                    {figure.previewThumbs.length > 0 && (
                      <div className="mt-3.5 flex items-center gap-1.5">
                        {figure.previewThumbs.map((src, idx) => (
                          <div
                            key={idx}
                            className="h-9 flex-1 overflow-hidden rounded-md border"
                            style={{
                              borderColor: "var(--border-warm)",
                              backgroundColor: "var(--bg-subtle)",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={src}
                              alt=""
                              width={96}
                              height={36}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ))}
                        {figure.referencesCount > figure.previewThumbs.length && (
                          <span
                            className="flex h-9 items-center justify-center rounded-md border px-2 text-[11px] font-bold tabular-nums"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              borderColor: "var(--border-warm)",
                              color: "var(--accent-burgundy)",
                            }}
                          >
                            +
                            {figure.referencesCount -
                              figure.previewThumbs.length}
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      className="mt-4 flex items-center justify-between border-t pt-3 text-xs"
                      style={{ borderColor: "var(--border-warm)" }}
                    >
                      <span
                        className="inline-flex items-center gap-1"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {figure.readingTime} د قراءة
                      </span>

                      <span
                        className="inline-flex items-center gap-1 font-bold transition-transform group-hover:-translate-x-1"
                        style={{ color: "var(--accent-burgundy)" }}
                      >
                        تصفّح الوثائق
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
