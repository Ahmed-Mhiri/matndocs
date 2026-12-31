"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  ExternalLink,
  FileImage,
  Grid2x2,
  List,
  Moon,
  Play,
  PlayCircle,
  ScrollText,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TableProperties,
  X,
} from "lucide-react";
import { extractYouTubeVideoId, getSectionMeta } from "@/lib/sections";
import { buildMediaUrl } from "@/lib/media-url";
import type { PublicFigureDetail } from "@/lib/types";
import { useTheme, type ReadingTheme } from "./ThemeProvider";
import { ReportMarkdownRenderer } from "./ReportMarkdownRenderer";
import {
  getConfiguredSocials,
  SocialPlatformIcon,
  type SocialLinksInput,
} from "./SocialIcons";

const loadEvidenceModal = () =>
  import("./EvidenceViewerModal").then((m) => m.EvidenceViewerModal);

const EvidenceViewerModal = dynamic(loadEvidenceModal, {
  ssr: false,
});

const INITIAL_GALLERY_BATCH = 12;

interface FigureReaderClientProps {
  figure: PublicFigureDetail;
  socialChannels?: SocialLinksInput;
}

/** Zero-re-render GPU progress bar updated via rAF */
function ReadingProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      const ratio = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${ratio})`;
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="fixed top-0 inset-x-0 z-50 h-[3px] bg-transparent pointer-events-none">
      <div
        ref={barRef}
        className="h-full w-full origin-right will-change-transform"
        style={{
          transform: "scaleX(0)",
          background:
            "linear-gradient(to left, var(--accent-burgundy), var(--accent-gold))",
        }}
      />
    </div>
  );
}

const THEME_BUTTONS: { id: ReadingTheme; label: string; icon: React.ReactNode }[] = [
  { id: "parchment", label: "مخطوطة", icon: <ScrollText className="w-4 h-4" /> },
  { id: "light", label: "نهاري", icon: <Sun className="w-4 h-4" /> },
  { id: "dark", label: "ليلي", icon: <Moon className="w-4 h-4" /> },
];

export function FigureReaderClient({
  figure,
  socialChannels,
}: FigureReaderClientProps) {
  const { theme, setTheme, fontScale, setFontScale } = useTheme();
  const [activeRef, setActiveRef] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<"none" | "toc" | "display">("none");
  const [activeSectionId, setActiveSectionId] = useState<string>(
    figure.toc[0]?.id || ""
  );
  const [dockVisible, setDockVisible] = useState(true);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [galleryMode, setGalleryMode] = useState<"cards" | "table">("cards");
  const [refSearch, setRefSearch] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [playingVideo, setPlayingVideo] = useState(false);
  const [showAllGallery, setShowAllGallery] = useState(
    figure.references.length <= INITIAL_GALLERY_BATCH
  );

  const gallerySentinelRef = useRef<HTMLDivElement>(null);
  const modalPrefetchedRef = useRef(false);
  const dockVisibleRef = useRef(true);
  const showTopBtnRef = useRef(false);

  const prefetchModal = useCallback(() => {
    if (modalPrefetchedRef.current) return;
    modalPrefetchedRef.current = true;
    void loadEvidenceModal();
  }, []);

  const sectionMeta = getSectionMeta(figure.section);
  const youtubeVideoId = extractYouTubeVideoId(figure.youtubeUrl);

  const dossierShorts = useMemo(
    () =>
      getConfiguredSocials({
        instagram: figure.instagramUrl,
        tiktok: figure.tiktokUrl,
        facebook: figure.facebookUrl,
      }),
    [figure.instagramUrl, figure.tiktokUrl, figure.facebookUrl]
  );

  const channelSocials = useMemo(
    () => getConfiguredSocials(socialChannels || {}),
    [socialChannels]
  );

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = figure.shortCode
        ? `${window.location.origin}/r/${figure.shortCode}`
        : window.location.href;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  // Stable callback so memoized ReportMarkdownRenderer NEVER re-renders unnecessarily
  const handleOpenReference = useCallback((refNum: number) => {
    setActiveRef(refNum);
  }, []);

  // IntersectionObserver for active TOC section (zero scroll-handler layout thrashing!)
  useEffect(() => {
    const headings = figure.toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSectionId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    for (const h of headings) observer.observe(h);
    return () => observer.disconnect();
  }, [figure.toc]);

  // Smart auto-hide mobile bottom thumb dock (hides on scroll down, shows on scroll up)
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        let nextDock = dockVisibleRef.current;
        let nextTop = showTopBtnRef.current;

        if (y < 140) {
          nextDock = true;
          nextTop = false;
        } else {
          nextTop = true;
          if (delta > 16) nextDock = false;
          else if (delta < -10) nextDock = true;
        }

        if (nextDock !== dockVisibleRef.current) {
          dockVisibleRef.current = nextDock;
          setDockVisible(nextDock);
        }
        if (nextTop !== showTopBtnRef.current) {
          showTopBtnRef.current = nextTop;
          setShowTopBtn(nextTop);
        }
        lastY = y;
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Progressively expand the rest of the evidence cards before the reader reaches the gallery
  useEffect(() => {
    if (showAllGallery) return;
    const sentinel = gallerySentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShowAllGallery(true);
          observer.disconnect();
        }
      },
      { rootMargin: "700px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [showAllGallery]);

  // Silently warm the lazy viewer modal chunk during browser idle time
  useEffect(() => {
    const idleCb = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    const cancelIdle = (
      window as unknown as { cancelIdleCallback?: (id: number) => void }
    ).cancelIdleCallback;

    if (typeof idleCb === "function") {
      const id = idleCb(() => prefetchModal(), { timeout: 3000 });
      return () => {
        if (typeof cancelIdle === "function") cancelIdle(id);
      };
    }
    const t = window.setTimeout(prefetchModal, 2200);
    return () => window.clearTimeout(t);
  }, [prefetchModal]);

  const filteredRefs = useMemo(() => {
    if (!refSearch.trim()) return figure.references;
    const q = refSearch.trim().toLowerCase();
    return figure.references.filter(
      (r) =>
        String(r.refNumber).includes(q) ||
        r.source.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q)
    );
  }, [figure.references, refSearch]);

  const displayedCardRefs = useMemo(() => {
    if (showAllGallery || refSearch.trim()) return filteredRefs;
    return filteredRefs.slice(0, INITIAL_GALLERY_BATCH);
  }, [filteredRefs, showAllGallery, refSearch]);

  const jumpToSection = (id: string) => {
    setDrawer("none");
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeSectionIdx = useMemo(
    () => Math.max(0, figure.toc.findIndex((t) => t.id === activeSectionId)),
    [figure.toc, activeSectionId]
  );

  const openFirstEvidence = () => {
    const first =
      figure.references.find((r) => r.exists) || figure.references[0];
    if (first) setActiveRef(first.refNumber);
  };

  return (
    <>
      <ReadingProgressBar />

      {/* Mobile-First Editorial Hero Header (compact so prose begins above the fold on phones) */}
      <section
        className="border-b manuscript-bg"
        style={{ borderColor: "var(--border-warm)" }}
      >
        <div className="mx-auto max-w-5xl px-3.5 py-4 sm:px-4 sm:py-9">
          <div className="mb-2.5 sm:mb-4 flex items-center justify-between gap-2">
            <Link
              href={`/section/${figure.section}`}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs sm:text-sm font-semibold transition-opacity hover:opacity-75"
              style={{ color: "var(--accent-burgundy)" }}
            >
              <ArrowRight className="w-4 h-4" />
              <span>{sectionMeta.title}</span>
            </Link>

            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-warm)",
                color: "var(--accent-gold)",
              }}
            >
              <Sparkles className="w-3 h-3" />
              {figure.category}
            </span>
          </div>

          <div
            className={`grid gap-4 sm:gap-5 items-center ${
              figure.coverImage ? "md:grid-cols-[1fr_220px]" : ""
            }`}
          >
            <div>
              {figure.era && (
                <p
                  className="mb-1 text-[11px] sm:text-xs font-medium"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {figure.era}
                </p>
              )}
              <h1
                className="font-editorial text-[1.48rem] sm:text-4xl lg:text-[2.6rem] font-bold leading-snug"
                style={{ color: "var(--ink-primary)" }}
              >
                {figure.title}
              </h1>
              {figure.subtitle && (
                <p
                  className="mt-1.5 sm:mt-2 font-editorial text-[0.98rem] sm:text-xl leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {figure.subtitle}
                </p>
              )}

              {/* Mobile-First Touch-Friendly Action Strip (44px tap targets) */}
              <div className="mt-3.5 sm:mt-4 flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={openFirstEvidence}
                  onPointerEnter={prefetchModal}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 font-bold shadow-xs active:scale-95 transition-transform cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-burgundy)",
                    color: "#FFFDF8",
                  }}
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>تصفّح {figure.references.length} وثيقة مصوّرة</span>
                </button>

                <span
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  <Clock
                    className="w-3.5 h-3.5"
                    style={{ color: "var(--accent-gold)" }}
                  />
                  <span>{figure.readingTime} د قراءة</span>
                </span>

                {youtubeVideoId && (
                  <a
                    href="#episode-video"
                    onClick={(e) => {
                      e.preventDefault();
                      setPlayingVideo(true);
                      document
                        .getElementById("episode-video")
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold cursor-pointer active:scale-95 transition-all hover:opacity-90"
                    style={{
                      backgroundColor: "rgba(220, 38, 38, 0.10)",
                      borderColor: "rgba(220, 38, 38, 0.35)",
                      color: "#B91C1C",
                    }}
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>شاهد الحلقة على يوتيوب</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-medium cursor-pointer active:scale-95 transition-all hover:opacity-90"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                    color: "var(--ink-secondary)",
                  }}
                  title="نسخ رابط صفحة المصادر"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-600" />
                      <span className="text-green-700 font-semibold">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة</span>
                    </>
                  )}
                </button>
              </div>

              {/* Compact reading tip */}
              <p
                className="mt-2.5 flex items-center gap-1.5 text-[11px] sm:text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                <BookOpen
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: "var(--accent-gold)" }}
                />
                <span>
                  اضغط على أي رقم وثيقة داخل النص لعرض صورة صفحة الكتاب فوراً.
                </span>
              </p>
            </div>

            {figure.coverImage && (
              <div
                className="overflow-hidden rounded-2xl border shadow-md aspect-[16/10] md:aspect-[3/4]"
                style={{
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-subtle)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={figure.coverImage}
                  alt={figure.displayName}
                  decoding="async"
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Zero-JS Click-to-Play YouTube Episode Facade + Per-Dossier Shorts */}
          {(youtubeVideoId || dossierShorts.length > 0) && (
            <div
              id="episode-video"
              className="mt-5 scroll-mt-20 space-y-3"
            >
              {youtubeVideoId && (
                <div
                  className="overflow-hidden rounded-2xl border shadow-md"
                  style={{
                    borderColor: "var(--border-strong)",
                    backgroundColor: "#0D0B09",
                  }}
                >
                  <div className="relative aspect-video w-full">
                    {playingVideo ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${youtubeVideoId}?autoplay=1&rel=0`}
                        title={figure.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(true)}
                        className="group relative h-full w-full cursor-pointer text-right"
                        aria-label={`تشغيل حلقة ${figure.displayName} على يوتيوب`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`}
                          alt={figure.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/20 flex flex-col items-center justify-center gap-2.5 px-4">
                          <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#DC2626] text-white shadow-2xl transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
                            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current mr-[-2px]" />
                          </span>
                          <span className="rounded-full bg-black/65 border border-white/15 px-3.5 py-1 text-xs sm:text-sm font-bold text-white backdrop-blur-xs">
                            تشغيل الحلقة الوثائقية الكاملة
                          </span>
                        </div>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#161310] px-3.5 py-2.5 text-xs text-white/80">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <SocialPlatformIcon platform="youtube" className="w-4 h-4 text-[#EF4444]" />
                      <span>الحلقة الوثائقية المصوّرة</span>
                    </span>
                    <a
                      href={figure.youtubeUrl || `https://www.youtube.com/watch?v=${youtubeVideoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#E8C67D] hover:underline"
                    >
                      <span>فتح في يوتيوب</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {dossierShorts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    مقاطع قصيرة لهذا الملف:
                  </span>
                  {dossierShorts.map((s) => (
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
                      <span>شاهد على {s.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Reader Grid (Mobile-first generous width + Desktop TOC Sidebar) */}
      <div className="mx-auto max-w-6xl px-3.5 sm:px-4 pt-5 sm:pt-7 pb-28 lg:pb-12 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
        {/* Desktop Sticky Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-5">
            <div
              className="rounded-xl border p-3.5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-warm)",
              }}
            >
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span style={{ color: "var(--ink-secondary)" }}>حجم الخط</span>
                <span
                  className="tabular-nums"
                  style={{ color: "var(--accent-gold)" }}
                >
                  {Math.round(fontScale * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFontScale(fontScale - 0.08)}
                  className="flex-1 rounded-lg border py-1.5 text-xs font-bold hover:opacity-80 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  أ-
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale(1)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs hover:opacity-80 cursor-pointer"
                  style={{ borderColor: "var(--border-warm)" }}
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale(fontScale + 0.08)}
                  className="flex-1 rounded-lg border py-1.5 text-xs font-bold hover:opacity-80 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  أ+
                </button>
              </div>
            </div>

            {figure.toc.length > 0 && (
              <nav
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-warm)",
                }}
              >
                <h2
                  className="mb-3 flex items-center gap-2 text-xs font-bold"
                  style={{ color: "var(--accent-gold)" }}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>محاور الدراسة</span>
                </h2>
                <ul className="space-y-1 text-xs leading-relaxed">
                  {figure.toc.map((item) => {
                    const active = activeSectionId === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => jumpToSection(item.id)}
                          className="w-full text-right rounded-lg px-2.5 py-2 transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? "var(--accent-gold-soft)"
                              : "transparent",
                            color: active
                              ? "var(--accent-burgundy)"
                              : "var(--ink-secondary)",
                            fontWeight: active ? 700 : 400,
                          }}
                        >
                          {item.text}
                        </button>
                      </li>
                    );
                  })}
                  <li
                    className="pt-1.5 mt-1 border-t"
                    style={{ borderColor: "var(--border-warm)" }}
                  >
                    <a
                      href="#evidence-gallery"
                      className="flex items-center justify-between rounded-lg px-2.5 py-2 font-semibold hover:opacity-80"
                      style={{ color: "var(--accent-burgundy)" }}
                    >
                      <span>ثبت الوثائق المصوّرة</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px]"
                        style={{ backgroundColor: "var(--accent-gold-soft)" }}
                      >
                        {figure.references.length}
                      </span>
                    </a>
                  </li>
                </ul>
              </nav>
            )}
          </div>
        </aside>

        {/* Main Article Column */}
        <article className="min-w-0 max-w-3xl">
          <ReportMarkdownRenderer
            html={figure.bodyHtml}
            onOpenReference={handleOpenReference}
            onHintInteract={prefetchModal}
          />

          {/* Channel & Shorts Follow Card (auto-shown once social links are added in /admin) */}
          {channelSocials.length > 0 && (
            <div
              className="mt-8 rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-warm)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <div>
                <p
                  className="font-editorial text-lg font-bold"
                  style={{ color: "var(--ink-primary)" }}
                >
                  تابع الحلقات الكاملة والمقاطع القصيرة
                </p>
                <p
                  className="text-xs mt-0.5"
                  style={{ color: "var(--ink-muted)" }}
                >
                  اشترك في القناة وتابع المقاطع التوثيقية السريعة فور صدورها.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {channelSocials.map((s) => (
                  <a
                    key={s.platform}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold active:scale-95 transition-all hover:opacity-90"
                    style={{
                      backgroundColor: s.accentBg,
                      borderColor: s.accentBorder,
                      color: s.accentColor,
                    }}
                  >
                    <SocialPlatformIcon platform={s.platform} className="w-4 h-4" />
                    <span>
                      {s.platform === "youtube" ? "قناة يوتيوب" : s.label}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Optimized Interactive Evidence Gallery */}
          {figure.references.length > 0 && (
            <section
              id="evidence-gallery"
              className="mt-12 scroll-mt-20 border-t pt-8"
              style={{ borderColor: "var(--border-strong)" }}
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                <div>
                  <span
                    className="text-xs font-bold"
                    style={{ color: "var(--accent-gold)" }}
                  >
                    أرشيف المصادر المصوّرة
                  </span>
                  <h2
                    className="font-editorial text-2xl sm:text-3xl font-bold mt-0.5"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    ثبت الوثائق ({figure.references.length})
                  </h2>
                </div>

                <div
                  className="inline-flex self-start rounded-xl border p-0.5"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setGalleryMode("cards")}
                    className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        galleryMode === "cards"
                          ? "var(--bg-surface)"
                          : "transparent",
                      color:
                        galleryMode === "cards"
                          ? "var(--accent-burgundy)"
                          : "var(--ink-muted)",
                    }}
                  >
                    <Grid2x2 className="w-3.5 h-3.5" />
                    بطاقات
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryMode("table")}
                    className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor:
                        galleryMode === "table"
                          ? "var(--bg-surface)"
                          : "transparent",
                      color:
                        galleryMode === "table"
                          ? "var(--accent-burgundy)"
                          : "var(--ink-muted)",
                    }}
                  >
                    <TableProperties className="w-3.5 h-3.5" />
                    جدول
                  </button>
                </div>
              </div>

              <div className="relative mb-4">
                <Search
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
                  style={{ color: "var(--ink-muted)" }}
                />
                <input
                  type="text"
                  value={refSearch}
                  onChange={(e) => setRefSearch(e.target.value)}
                  placeholder="ابحث باسم الكتاب أو المؤلف أو رقم الوثيقة..."
                  className="w-full min-h-[44px] rounded-xl border py-2.5 pr-10 pl-10 text-sm outline-none transition-colors focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                    color: "var(--ink-primary)",
                  }}
                />
                {refSearch && (
                  <button
                    type="button"
                    onClick={() => setRefSearch("")}
                    aria-label="مسح البحث"
                    className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {galleryMode === "cards" ? (
                /* 2-column compact visual grid on mobile! Uses lightweight ~12KB 360px WebP thumbs */
                <>
                  <div ref={gallerySentinelRef} aria-hidden="true" />
                  <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
                    {displayedCardRefs.map((ref) => {
                      const thumbSrc = ref.exists
                        ? buildMediaUrl(
                            figure.slug,
                            ref.filename,
                            "thumb",
                            ref.mtime
                          )
                        : null;
                      return (
                        <button
                          key={ref.refNumber}
                          type="button"
                          onClick={() => setActiveRef(ref.refNumber)}
                          onPointerEnter={prefetchModal}
                          className="perf-card group text-right overflow-hidden rounded-2xl border transition-all active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-warm)",
                            boxShadow: "var(--shadow-card)",
                          }}
                        >
                          <div
                            className="relative aspect-[16/10] w-full overflow-hidden border-b flex items-center justify-center"
                            style={{
                              borderColor: "var(--border-warm)",
                              backgroundColor: "var(--bg-subtle)",
                            }}
                          >
                            {thumbSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumbSrc}
                                alt={`وثيقة ${ref.refNumber}`}
                                width={360}
                                height={225}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-1 text-[11px] opacity-50">
                                <FileImage className="w-5 h-5" />
                                <span>{ref.filename}</span>
                              </div>
                            )}
                            <span
                              className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 rounded-md px-2 py-0.5 text-[11px] font-bold shadow-xs tabular-nums"
                              style={{
                                backgroundColor: "var(--accent-burgundy)",
                                color: "#FFFDF8",
                              }}
                            >
                              {ref.refNumber}
                            </span>
                          </div>
                          <div className="p-2.5 sm:p-3 flex-1 flex flex-col">
                            <h3
                              className="font-editorial text-sm sm:text-base font-bold leading-snug line-clamp-1 group-hover:text-[var(--accent-burgundy)]"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              {ref.bookTitle}
                            </h3>
                            <p
                              className="mt-1 text-[11px] sm:text-xs leading-relaxed line-clamp-2"
                              style={{ color: "var(--ink-secondary)" }}
                            >
                              {ref.topic}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {!showAllGallery &&
                    !refSearch.trim() &&
                    filteredRefs.length > displayedCardRefs.length && (
                      <div className="mt-5 text-center">
                        <button
                          type="button"
                          onClick={() => setShowAllGallery(true)}
                          className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors hover:opacity-90 cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-strong)",
                            color: "var(--accent-burgundy)",
                          }}
                        >
                          <FileImage className="w-4 h-4" />
                          <span>
                            عرض جميع الوثائق ({filteredRefs.length})
                          </span>
                        </button>
                      </div>
                    )}
                </>
              ) : (
                <div
                  className="overflow-x-auto rounded-xl border"
                  style={{
                    borderColor: "var(--border-warm)",
                    backgroundColor: "var(--bg-surface)",
                  }}
                >
                  <table className="w-full min-w-[480px] border-collapse text-right text-xs sm:text-sm">
                    <thead style={{ backgroundColor: "var(--bg-subtle)" }}>
                      <tr>
                        <th className="px-3 py-2.5 font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">المصدر والمؤلف</th>
                        <th className="px-3 py-2.5 font-bold">موضوع الوثيقة</th>
                        <th className="px-3 py-2.5 font-bold text-center">
                          عرض
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRefs.map((ref) => (
                        <tr
                          key={ref.refNumber}
                          onClick={() => setActiveRef(ref.refNumber)}
                          className="border-t transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                          style={{ borderColor: "var(--border-warm)" }}
                        >
                          <td
                            className="px-3 py-2.5 font-bold tabular-nums"
                            style={{ color: "var(--accent-burgundy)" }}
                          >
                            [{ref.refNumber}]
                          </td>
                          <td className="px-3 py-2.5 font-medium">
                            {ref.source}
                          </td>
                          <td
                            className="px-3 py-2.5"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {ref.topic}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold"
                              style={{
                                backgroundColor: ref.exists
                                  ? "var(--accent-gold-soft)"
                                  : "var(--bg-subtle)",
                                color: ref.exists
                                  ? "var(--accent-burgundy)"
                                  : "var(--ink-muted)",
                              }}
                            >
                              <FileImage className="w-3 h-3" />
                              {ref.exists ? "عرض" : "مفقود"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </article>
      </div>

      {/* Mobile Floating Thumb Dock (safe-area aware, 44px touch targets, live section counter) */}
      <div
        className={`fixed inset-x-0 z-30 flex justify-center px-3 pointer-events-none lg:hidden transition-all duration-250 will-change-transform ${
          dockVisible && activeRef === null
            ? "translate-y-0 opacity-100"
            : "translate-y-24 opacity-0"
        }`}
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border px-2 py-1.5 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor:
              "color-mix(in srgb, var(--bg-surface) 94%, transparent)",
            borderColor: "var(--border-strong)",
          }}
        >
          <button
            type="button"
            onClick={() => setDrawer("toc")}
            className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold active:scale-95 transition-transform cursor-pointer"
            style={{ color: "var(--ink-primary)" }}
          >
            <List className="w-4 h-4" style={{ color: "var(--accent-burgundy)" }} />
            <span>
              الفهرس
              {figure.toc.length > 0 && (
                <span
                  className="mr-1 text-[10px] font-semibold tabular-nums"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {activeSectionIdx + 1}/{figure.toc.length}
                </span>
              )}
            </span>
          </button>

          <span className="h-5 w-px" style={{ backgroundColor: "var(--border-warm)" }} />

          <button
            type="button"
            onClick={openFirstEvidence}
            className="flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold active:scale-95 transition-transform cursor-pointer"
            style={{
              backgroundColor: "var(--accent-gold-soft)",
              color: "var(--accent-burgundy)",
            }}
          >
            <FileImage className="w-4 h-4" />
            <span>الوثائق ({figure.references.length})</span>
          </button>

          <span className="h-5 w-px" style={{ backgroundColor: "var(--border-warm)" }} />

          <button
            type="button"
            onClick={() => setDrawer("display")}
            className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold active:scale-95 transition-transform cursor-pointer"
            style={{ color: "var(--ink-primary)" }}
            aria-label="إعدادات القراءة"
          >
            <SlidersHorizontal
              className="w-4 h-4"
              style={{ color: "var(--accent-gold)" }}
            />
            <span>القراءة</span>
          </button>

          {showTopBtn && (
            <>
              <span
                className="h-5 w-px"
                style={{ backgroundColor: "var(--border-warm)" }}
              />
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="flex h-11 w-11 items-center justify-center rounded-xl active:scale-95 transition-transform cursor-pointer"
                style={{ color: "var(--ink-secondary)" }}
                aria-label="العودة للأعلى"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet: TOC */}
      {drawer === "toc" && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setDrawer("none")}
        >
          <div
            className="mobile-sheet w-full max-h-[78dvh] overflow-y-auto rounded-t-3xl border-t px-5 pt-3 safe-bottom shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full opacity-40"
              style={{ backgroundColor: "var(--ink-muted)" }}
            />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-editorial text-xl font-bold">محاور الدراسة</h3>
              <button
                type="button"
                onClick={() => setDrawer("none")}
                className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-1 text-sm pb-2">
              {figure.toc.map((item, idx) => {
                const active = activeSectionId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => jumpToSection(item.id)}
                      className="w-full flex items-center gap-2.5 text-right rounded-xl px-3 py-3 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-gold-soft)"
                          : "transparent",
                        color: active
                          ? "var(--accent-burgundy)"
                          : "var(--ink-primary)",
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: active
                            ? "var(--accent-burgundy)"
                            : "var(--bg-subtle)",
                          color: active ? "#FFFDF8" : "var(--ink-muted)",
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{item.text}</span>
                    </button>
                  </li>
                );
              })}
              <li
                className="pt-2 mt-1 border-t"
                style={{ borderColor: "var(--border-warm)" }}
              >
                <button
                  type="button"
                  onClick={() => jumpToSection("evidence-gallery")}
                  className="w-full flex items-center justify-between rounded-xl px-3 py-3 font-bold cursor-pointer"
                  style={{ color: "var(--accent-burgundy)" }}
                >
                  <span className="flex items-center gap-2">
                    <FileImage className="w-4 h-4" />
                    ثبت الوثائق المصوّرة
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-xs"
                    style={{ backgroundColor: "var(--accent-gold-soft)" }}
                  >
                    {figure.references.length}
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet: Reading Display Settings (Font Size & Theme) */}
      {drawer === "display" && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setDrawer("none")}
        >
          <div
            className="mobile-sheet w-full rounded-t-3xl border-t px-5 pt-3 safe-bottom shadow-2xl space-y-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto h-1 w-10 rounded-full opacity-40"
              style={{ backgroundColor: "var(--ink-muted)" }}
            />
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-xl font-bold">
                تخصيص القراءة
              </h3>
              <button
                type="button"
                onClick={() => setDrawer("none")}
                className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Font size */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span style={{ color: "var(--ink-secondary)" }}>حجم الخط</span>
                <span
                  className="tabular-nums font-bold"
                  style={{ color: "var(--accent-gold)" }}
                >
                  {Math.round(fontScale * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setFontScale(fontScale - 0.08)}
                  className="rounded-xl border py-3 text-sm font-bold active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  تصغير أ-
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale(1)}
                  className="rounded-xl border py-3 text-xs font-semibold active:scale-95 cursor-pointer"
                  style={{ borderColor: "var(--border-warm)" }}
                >
                  افتراضي
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale(fontScale + 0.08)}
                  className="rounded-xl border py-3 text-sm font-bold active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  تكبير أ+
                </button>
              </div>
            </div>

            {/* Theme */}
            <div className="pb-2">
              <p
                className="text-xs font-semibold mb-2"
                style={{ color: "var(--ink-secondary)" }}
              >
                نمط الورق والإضاءة
              </p>
              <div className="grid grid-cols-3 gap-2">
                {THEME_BUTTONS.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      className="flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-bold active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-gold-soft)"
                          : "var(--bg-page)",
                        borderColor: active
                          ? "var(--accent-gold)"
                          : "var(--border-warm)",
                        color: active
                          ? "var(--accent-burgundy)"
                          : "var(--ink-secondary)",
                      }}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Zoomable + Swipeable Evidence Lightbox Modal (lazy-loaded on demand) */}
      {activeRef !== null && (
        <EvidenceViewerModal
          slug={figure.slug}
          references={figure.references}
          activeRefNumber={activeRef}
          onClose={() => setActiveRef(null)}
          onSelectRef={handleOpenReference}
        />
      )}
    </>
  );
}
