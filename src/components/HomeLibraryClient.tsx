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
      {/* Branded Editorial Hero (compact mobile-first so dossiers stay near the fold) */}
      <section
        className="border-b manuscript-bg"
        style={{ borderColor: "var(--border-warm)" }}
      >
        <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-4 sm:py-11 text-center">
          {/* Unified Emblem Badge */}
          {!lockSection ? (
            <div className="mb-2.5 sm:mb-3 flex flex-col items-center gap-2">
              <div className="drop-shadow-md">
                <BrandLogoMark size={54} className="sm:w-16 sm:h-16" />
              </div>
              <div
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 sm:px-3.5 sm:py-1 text-[11px] sm:text-xs font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-strong)",
                  color: "var(--accent-gold)",
                }}
              >
                <Library className="w-3.5 h-3.5" />
                <span>
                  {settings.brandTagline ||
                    "موسوعة التاريخ الإسلامي المحقّق بالوثائق المصوّرة"}
                </span>
              </div>
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold mb-2.5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-burgundy)",
              }}
            >
              <SectionIcon section={lockSection} className="w-3.5 h-3.5" />
              <span>قسم {activeSectionMeta?.title}</span>
            </div>
          )}

          <h1
            className="font-editorial text-2xl sm:text-5xl font-bold leading-tight"
            style={{ color: "var(--ink-primary)" }}
          >
            {activeSectionMeta ? activeSectionMeta.title : settings.siteTitle}
          </h1>

          {activeSectionMeta ? (
            <p
              className="mt-2 text-xs sm:text-lg max-w-2xl mx-auto leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              {activeSectionMeta.description}
            </p>
          ) : (
            <>
              {settings.siteSubtitle && (
                <p
                  className="mt-1.5 sm:mt-2 font-editorial text-sm sm:text-2xl max-w-2xl mx-auto leading-relaxed"
                  style={{ color: "var(--accent-burgundy)" }}
                >
                  {settings.siteSubtitle}
                </p>
              )}
              {settings.siteDescription && (
                <p
                  className="hidden sm:block mt-2.5 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {settings.siteDescription}
                </p>
              )}
            </>
          )}

          {/* Mobile-First 44px Search Bar with Clear Button */}
          <div className="mt-4 sm:mt-7 mx-auto max-w-xl relative">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: "var(--ink-muted)" }}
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
              className="w-full min-h-[44px] rounded-2xl border py-2.5 sm:py-3 pr-10 pl-10 text-sm sm:text-base shadow-xs outline-none transition-all focus:border-[var(--accent-gold)]"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--ink-primary)",
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="مسح البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
                style={{ color: "var(--ink-muted)" }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Stats */}
          <div
            className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 text-xs sm:text-sm"
            style={{ color: "var(--ink-muted)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <BookMarked
                className="w-3.5 h-3.5"
                style={{ color: "var(--accent-gold)" }}
              />
              <strong style={{ color: "var(--ink-primary)" }}>
                {filtered.length}
              </strong>{" "}
              {filtered.length === 1 ? "ملف موثّق" : "ملفات موثّقة"}
            </span>
            <span className="opacity-35">•</span>
            <span className="inline-flex items-center gap-1.5">
              <FileImage
                className="w-3.5 h-3.5"
                style={{ color: "var(--accent-burgundy)" }}
              />
              <strong style={{ color: "var(--ink-primary)" }}>
                {lockSection
                  ? sectionCounts[lockSection].docs
                  : totalDocs}
              </strong>{" "}
              وثيقة مصوّرة من أمهات الكتب
            </span>
          </div>

          {/* Site-wide YouTube Channel + Shorts Social Accounts (auto-shown once added in /admin) */}
          {siteSocials.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              {siteSocials.map((s) => (
                <a
                  key={s.platform}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold active:scale-95 transition-all hover:opacity-90"
                  style={{
                    backgroundColor: s.accentBg,
                    borderColor: s.accentBorder,
                    color: s.accentColor,
                  }}
                >
                  <SocialPlatformIcon platform={s.platform} className="w-3.5 h-3.5" />
                  <span>
                    {s.platform === "youtube" ? "قناة يوتيوب" : s.label}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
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
                  className="group relative flex min-w-[205px] snap-start shrink-0 sm:min-w-0 sm:shrink flex-col justify-between rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 cursor-pointer active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-md"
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
                          : "linear-gradient(135deg, var(--bg-subtle) 0%, var(--bg-quote) 60%, var(--accent-gold-soft) 100%)",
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
                      <div className="relative flex flex-col items-center justify-center px-5 text-center">
                        <div
                          className="mb-1.5 flex h-11 w-11 items-center justify-center rounded-full border-2"
                          style={{
                            borderColor: "var(--accent-gold)",
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--accent-burgundy)",
                          }}
                        >
                          <SectionIcon
                            section={figure.section}
                            className="w-5 h-5"
                          />
                        </div>
                        <span
                          className="font-editorial text-2xl font-bold leading-snug"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          {figure.displayName}
                        </span>
                        {figure.era && (
                          <span
                            className="mt-1 text-[11px] font-medium"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {figure.era}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Section Badge (Top-Right) */}
                    <span
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                      style={{
                        backgroundColor:
                          "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
                        borderColor: "var(--border-strong)",
                        color: "var(--accent-burgundy)",
                      }}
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
