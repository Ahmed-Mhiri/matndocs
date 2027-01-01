"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  ExternalLink,
  Eye,
  FileImage,
  Grid2x2,
  List,
  Maximize2,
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
import type { CompactReference, PublicFigureDetail } from "@/lib/types";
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
const HERO_PREVIEW_COUNT = 10;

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
      const ratio =
        total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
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

const THEME_BUTTONS: {
  id: ReadingTheme;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: "parchment", label: "مخطوطة", icon: <ScrollText className="w-4 h-4" /> },
  { id: "light", label: "نهاري", icon: <Sun className="w-4 h-4" /> },
  { id: "dark", label: "ليلي", icon: <Moon className="w-4 h-4" /> },
];

export function FigureReaderClient({
  figure,
  socialChannels,
}: FigureReaderClientProps) {
  const { theme, setTheme, fontScale, setFontScale } = useTheme();
  const [viewMode, setViewMode] = useState<"report" | "evidence">("report");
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
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [playingVideo, setPlayingVideo] = useState(false);
  const [showAllGallery, setShowAllGallery] = useState(
    figure.references.length <= INITIAL_GALLERY_BATCH
  );

  const gallerySentinelRef = useRef<HTMLDivElement>(null);
  const contentAnchorRef = useRef<HTMLDivElement>(null);
  const desktopTocListRef = useRef<HTMLUListElement>(null);
  const modalPrefetchedRef = useRef(false);
  const dockVisibleRef = useRef(true);
  const showTopBtnRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showCopyToast = useCallback((label: string) => {
    setCopyToast(label);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCopyToast(null);
      toastTimerRef.current = null;
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const prefetchModal = useCallback(() => {
    if (modalPrefetchedRef.current) return;
    modalPrefetchedRef.current = true;
    void loadEvidenceModal();
  }, []);

  const sectionMeta = getSectionMeta(figure.section);
  const youtubeVideoId = extractYouTubeVideoId(figure.youtubeUrl);

  const availableRefs = useMemo(
    () => figure.references.filter((r) => r.exists),
    [figure.references]
  );

  const heroPreviewRefs = useMemo(
    () =>
      (availableRefs.length > 0 ? availableRefs : figure.references).slice(
        0,
        HERO_PREVIEW_COUNT
      ),
    [availableRefs, figure.references]
  );

  const sidebarPreviewRefs = useMemo(
    () => heroPreviewRefs.slice(0, 3),
    [heroPreviewRefs]
  );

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

  // Support optional ?view=docs, #evidence-gallery, or #axis-N deep links on initial load
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const rawHash = window.location.hash.replace(/^#/, "").trim();
    if (
      params.get("view") === "docs" ||
      rawHash === "evidence-gallery"
    ) {
      setViewMode("evidence");
      setShowAllGallery(true);
      return;
    }
    if (rawHash) {
      const decoded = (() => {
        try {
          return decodeURIComponent(rawHash);
        } catch {
          return rawHash;
        }
      })();
      window.setTimeout(() => {
        const el = document.getElementById(decoded) || document.getElementById(rawHash);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          el.classList.remove("rp-jump-flash");
          void el.offsetWidth;
          el.classList.add("rp-jump-flash");
        }
      }, 120);
    }
  }, []);

  // Stable callback so memoized ReportMarkdownRenderer NEVER re-renders unnecessarily
  const handleOpenReference = useCallback((refNum: number) => {
    setActiveRef(refNum);
  }, []);

  const switchToEvidenceArchive = useCallback(() => {
    setViewMode("evidence");
    setShowAllGallery(true);
    setDrawer("none");
    window.requestAnimationFrame(() => {
      contentAnchorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, []);

  const switchToReport = useCallback(() => {
    setViewMode("report");
    setDrawer("none");
    window.requestAnimationFrame(() => {
      contentAnchorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, []);

  // IntersectionObserver for active TOC section (zero scroll-handler layout thrashing!)
  useEffect(() => {
    if (viewMode !== "report") return;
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
      { rootMargin: "-18% 0px -68% 0px", threshold: 0 }
    );

    for (const h of headings) observer.observe(h);
    return () => observer.disconnect();
  }, [figure.toc, viewMode]);

  // Keep active TOC item visible inside the scrollable desktop sidebar without scrolling the page
  useEffect(() => {
    const list = desktopTocListRef.current;
    if (!list || !activeSectionId) return;
    const activeBtn = list.querySelector<HTMLElement>(
      `[data-toc-id="${CSS.escape(activeSectionId)}"]`
    );
    if (!activeBtn) return;
    const itemTop = activeBtn.offsetTop;
    const itemBottom = itemTop + activeBtn.offsetHeight;
    if (itemTop < list.scrollTop) {
      list.scrollTo({ top: Math.max(0, itemTop - 8), behavior: "smooth" });
    } else if (itemBottom > list.scrollTop + list.clientHeight) {
      list.scrollTo({
        top: itemBottom - list.clientHeight + 8,
        behavior: "smooth",
      });
    }
  }, [activeSectionId]);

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
  }, [showAllGallery, viewMode]);

  // Silently warm the lazy viewer modal chunk during browser idle time
  useEffect(() => {
    const idleCb = (
      window as unknown as {
        requestIdleCallback?: (
          cb: () => void,
          opts?: { timeout: number }
        ) => number;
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
        r.bookTitle.toLowerCase().includes(q) ||
        r.author.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q)
    );
  }, [figure.references, refSearch]);

  const displayedCardRefs = useMemo(() => {
    if (viewMode === "evidence" || showAllGallery || refSearch.trim()) {
      return filteredRefs;
    }
    return filteredRefs.slice(0, INITIAL_GALLERY_BATCH);
  }, [filteredRefs, showAllGallery, refSearch, viewMode]);

  const scrollToHeadingById = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveSectionId(id);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      window.history.replaceState(null, "", `#${id}`);
    } catch {
      // ignore history errors
    }
    el.classList.remove("rp-jump-flash");
    void el.offsetWidth;
    el.classList.add("rp-jump-flash");
    window.setTimeout(() => {
      el.classList.remove("rp-jump-flash");
    }, 1500);
  }, []);

  const jumpToSection = useCallback(
    (id: string) => {
      setDrawer("none");
      if (id === "evidence-gallery") {
        switchToEvidenceArchive();
        return;
      }
      if (viewMode !== "report") {
        setViewMode("report");
        window.setTimeout(() => {
          scrollToHeadingById(id);
        }, 80);
        return;
      }
      scrollToHeadingById(id);
    },
    [viewMode, switchToEvidenceArchive, scrollToHeadingById]
  );

  const activeSectionIdx = useMemo(
    () => Math.max(0, figure.toc.findIndex((t) => t.id === activeSectionId)),
    [figure.toc, activeSectionId]
  );
  const activeSectionItem = figure.toc[activeSectionIdx];

  const openFirstEvidence = () => {
    const first =
      figure.references.find((r) => r.exists) || figure.references[0];
    if (first) setActiveRef(first.refNumber);
  };

  const renderEvidenceCard = (ref: CompactReference, fullWidthMode: boolean) => {
    const thumbSrc = ref.exists
      ? buildMediaUrl(figure.slug, ref.filename, "thumb", ref.mtime)
      : null;
    return (
      <button
        key={ref.refNumber}
        type="button"
        onClick={() => setActiveRef(ref.refNumber)}
        onPointerEnter={prefetchModal}
        className="perf-card group text-right overflow-hidden rounded-2xl border transition-all active:scale-[0.98] hover:-translate-y-0.5 hover:shadow-lg cursor-pointer flex flex-col"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-warm)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div
          className={`relative w-full overflow-hidden border-b flex items-center justify-center ${
            fullWidthMode ? "aspect-[16/11]" : "aspect-[16/10]"
          }`}
          style={{
            borderColor: "var(--border-warm)",
            backgroundColor: "var(--bg-subtle)",
          }}
        >
          {thumbSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbSrc}
              alt={`وثيقة ${ref.refNumber} — ${ref.bookTitle}`}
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

          {/* Crisp numbered document badge */}
          <span
            className="absolute top-2 right-2 rounded-lg px-2.5 py-0.5 text-[11px] sm:text-xs font-bold shadow-sm tabular-nums"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            وثيقة {ref.refNumber}
          </span>

          {/* Desktop hover zoom hint */}
          <span className="hidden sm:inline-flex items-center gap-1 absolute bottom-2 left-2 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs">
            <Maximize2 className="w-3 h-3 text-[#E8C67D]" />
            <span>تكبير</span>
          </span>
        </div>

        <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col">
          <h3
            className="font-editorial text-sm sm:text-base font-bold leading-snug line-clamp-1 group-hover:text-[var(--accent-burgundy)] transition-colors"
            style={{ color: "var(--ink-primary)" }}
          >
            {ref.bookTitle}
          </h3>
          {ref.author && (
            <p
              className="mt-0.5 text-[11px] font-medium line-clamp-1"
              style={{ color: "var(--accent-gold)" }}
            >
              {ref.author}
            </p>
          )}
          <p
            className="mt-1 text-[11px] sm:text-xs leading-relaxed line-clamp-2"
            style={{ color: "var(--ink-secondary)" }}
          >
            {ref.topic}
          </p>
        </div>
      </button>
    );
  };

  const renderEvidenceGallerySection = (fullWidthMode: boolean) => (
    <section
      id="evidence-gallery"
      className={
        fullWidthMode
          ? "scroll-mt-32"
          : "mt-12 scroll-mt-32 border-t pt-8"
      }
      style={fullWidthMode ? undefined : { borderColor: "var(--border-strong)" }}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold"
            style={{ color: "var(--accent-gold)" }}
          >
            <FileImage className="w-3.5 h-3.5" />
            <span>أرشيف المصادر المصوّرة عالية الدقة</span>
          </span>
          <h2
            className="font-editorial text-2xl sm:text-3xl font-bold mt-0.5"
            style={{ color: "var(--ink-primary)" }}
          >
            ثبت الوثائق المصوّرة ({figure.references.length})
          </h2>
          <p
            className="mt-0.5 text-xs sm:text-sm"
            style={{ color: "var(--ink-muted)" }}
          >
            اضغط على أي وثيقة لفتح صورة صفحة الكتاب الأصلية مع التكبير والتنقل السريع.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-end">
          <button
            type="button"
            onClick={openFirstEvidence}
            onPointerEnter={prefetchModal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold shadow-xs active:scale-95 transition-transform cursor-pointer"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>العارض المكبّر</span>
          </button>

          <div
            className="inline-flex rounded-xl border p-0.5"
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
                  galleryMode === "cards" ? "var(--bg-surface)" : "transparent",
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
                  galleryMode === "table" ? "var(--bg-surface)" : "transparent",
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
      </div>

      {/* Search Bar */}
      <div className="relative mb-3.5">
        <Search
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: "var(--ink-muted)" }}
        />
        <input
          type="text"
          value={refSearch}
          onChange={(e) => setRefSearch(e.target.value)}
          placeholder="ابحث برقم الوثيقة (مثلاً: 10) أو اسم الكتاب أو المؤلف..."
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

      {/* 1-Tap Quick-Jump Document Number Bar (ideal for viewers checking ref # from YouTube!) */}
      {!refSearch.trim() && figure.references.length > 0 && (
        <div
          className="mb-5 rounded-xl border p-2.5 sm:p-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-warm)",
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span
              className="text-[11px] sm:text-xs font-bold"
              style={{ color: "var(--ink-secondary)" }}
            >
              انتقال فوري برقم الوثيقة:
            </span>
            <span
              className="text-[11px]"
              style={{ color: "var(--ink-muted)" }}
            >
              اضغط الرقم لفتح الصفحة فوراً
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar pb-0.5">
            {figure.references.map((ref) => (
              <button
                key={ref.refNumber}
                type="button"
                onClick={() => setActiveRef(ref.refNumber)}
                onPointerEnter={prefetchModal}
                title={`${ref.refNumber} — ${ref.bookTitle}`}
                className="shrink-0 h-8 min-w-[34px] px-2 rounded-lg border text-xs font-bold tabular-nums transition-all hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: ref.exists
                    ? "var(--bg-subtle)"
                    : "transparent",
                  borderColor: ref.exists
                    ? "var(--border-strong)"
                    : "var(--border-warm)",
                  color: ref.exists
                    ? "var(--accent-burgundy)"
                    : "var(--ink-muted)",
                  opacity: ref.exists ? 1 : 0.45,
                }}
              >
                {ref.refNumber}
              </button>
            ))}
          </div>
        </div>
      )}

      {galleryMode === "cards" ? (
        <>
          <div ref={gallerySentinelRef} aria-hidden="true" />
          <div
            className={
              fullWidthMode
                ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
                : "grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4"
            }
          >
            {displayedCardRefs.map((ref) =>
              renderEvidenceCard(ref, fullWidthMode)
            )}
          </div>
          {!fullWidthMode &&
            !showAllGallery &&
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
                  <span>عرض جميع الوثائق ({filteredRefs.length})</span>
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
                <th className="px-3 py-2.5 font-bold text-center">عرض</th>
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
                  <td className="px-3 py-2.5 font-medium">{ref.source}</td>
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {ref.topic}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold"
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

      {filteredRefs.length === 0 && (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-warm)",
            color: "var(--ink-muted)",
          }}
        >
          لا توجد وثائق مطابقة لـ «{refSearch}».
        </div>
      )}
    </section>
  );

  return (
    <>
      <ReadingProgressBar />

      {/* Editorial Hero Header + Above-the-Fold Visual Evidence Strip */}
      <section
        className="border-b manuscript-bg"
        style={{ borderColor: "var(--border-warm)" }}
      >
        <div className="mx-auto max-w-6xl px-3.5 py-4 sm:px-4 sm:py-7">
          <div className="mb-2.5 sm:mb-3.5 flex items-center justify-between gap-2">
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
            className={`grid gap-4 sm:gap-6 items-center ${
              figure.coverImage
                ? "md:grid-cols-[1fr_320px] lg:grid-cols-[1fr_380px]"
                : ""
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
                className="font-editorial text-[1.48rem] sm:text-4xl lg:text-[2.55rem] font-bold leading-snug"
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

              {/* Touch-Friendly Action Strip */}
              <div className="mt-3.5 sm:mt-4 flex flex-wrap items-center gap-2 text-xs">
                {figure.references.length > 0 && (
                  <button
                    type="button"
                    onClick={switchToEvidenceArchive}
                    onPointerEnter={prefetchModal}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 font-bold shadow-sm active:scale-95 transition-transform cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-burgundy)",
                      color: "#FFFDF8",
                    }}
                  >
                    <FileImage className="w-4 h-4" />
                    <span>
                      تصفّح {figure.references.length} وثيقة مصوّرة
                    </span>
                  </button>
                )}

                {figure.references.length > 0 && (
                  <button
                    type="button"
                    onClick={openFirstEvidence}
                    onPointerEnter={prefetchModal}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 font-bold active:scale-95 transition-all hover:opacity-90 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--accent-gold)",
                      color: "var(--accent-burgundy)",
                    }}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>العارض المكبّر</span>
                  </button>
                )}

                <span
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5"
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
                        ?.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                        });
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-semibold cursor-pointer active:scale-95 transition-all hover:opacity-90"
                    style={{
                      backgroundColor: "rgba(220, 38, 38, 0.10)",
                      borderColor: "rgba(220, 38, 38, 0.35)",
                      color: "#B91C1C",
                    }}
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>الحلقة على يوتيوب</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 font-medium cursor-pointer active:scale-95 transition-all hover:opacity-90"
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
                      <span className="text-green-700 font-semibold">
                        تم النسخ
                      </span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {figure.coverImage && (
              <div
                className="relative overflow-hidden rounded-2xl border shadow-md aspect-video w-full"
                style={{
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-subtle)",
                }}
              >
                {/* Wide covers: keep the subject (left third) in frame instead of centre-cropping */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={figure.coverImage}
                  alt={figure.displayName}
                  decoding="async"
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                  style={{ objectPosition: "center" }}
                />
              </div>
            )}
          </div>

          {/* Instant Above-the-Fold Visual Book Scans Strip (Desktop & Mobile!) */}
          {heroPreviewRefs.length > 0 && (
            <div
              className="mt-5 rounded-2xl border p-3 sm:p-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: "var(--accent-burgundy)",
                      color: "#FFFDF8",
                    }}
                  >
                    <FileImage className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      className="text-xs sm:text-sm font-bold leading-tight truncate"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      الوثائق المصوّرة من أمهات الكتب
                    </h2>
                    <p
                      className="text-[11px] truncate"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      اضغط أي صفحة لعرضها بالحجم الكامل والتكبير الفوري
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={switchToEvidenceArchive}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-all hover:opacity-85 active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-gold-soft)",
                    borderColor: "var(--accent-gold)",
                    color: "var(--accent-burgundy)",
                  }}
                >
                  <span>الكل ({figure.references.length})</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {heroPreviewRefs.map((ref) => {
                  const thumbSrc = ref.exists
                    ? buildMediaUrl(figure.slug, ref.filename, "thumb", ref.mtime)
                    : null;
                  return (
                    <button
                      key={ref.refNumber}
                      type="button"
                      onClick={() => setActiveRef(ref.refNumber)}
                      onPointerEnter={prefetchModal}
                      className="group shrink-0 w-[148px] sm:w-[178px] text-right overflow-hidden rounded-xl border transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-95 cursor-pointer flex flex-col"
                      style={{
                        backgroundColor: "var(--bg-page)",
                        borderColor: "var(--border-warm)",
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
                            width={240}
                            height={150}
                            loading="eager"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <FileImage className="w-5 h-5 opacity-40" />
                        )}
                        <span
                          className="absolute top-1.5 right-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums shadow-xs"
                          style={{
                            backgroundColor: "var(--accent-burgundy)",
                            color: "#FFFDF8",
                          }}
                        >
                          {ref.refNumber}
                        </span>
                      </div>
                      <div className="p-2 flex-1">
                        <p
                          className="font-editorial text-xs sm:text-sm font-bold leading-snug line-clamp-1 group-hover:text-[var(--accent-burgundy)]"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          {ref.bookTitle}
                        </p>
                        <p
                          className="mt-0.5 text-[10px] sm:text-[11px] line-clamp-1"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {ref.topic}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {figure.references.length > heroPreviewRefs.length && (
                  <button
                    type="button"
                    onClick={switchToEvidenceArchive}
                    className="shrink-0 w-[132px] sm:w-[152px] rounded-xl border-2 border-dashed p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-gold-soft)",
                      borderColor: "var(--accent-gold)",
                      color: "var(--accent-burgundy)",
                    }}
                  >
                    <span className="text-lg sm:text-xl font-bold tabular-nums">
                      +{figure.references.length - heroPreviewRefs.length}
                    </span>
                    <span className="text-xs font-bold leading-snug">
                      عرض كل الوثائق ({figure.references.length})
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Zero-JS Click-to-Play YouTube Episode Facade + Per-Dossier Shorts */}
          {(youtubeVideoId || dossierShorts.length > 0) && (
            <div id="episode-video" className="mt-5 scroll-mt-24 space-y-3">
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
                      <SocialPlatformIcon
                        platform="youtube"
                        className="w-4 h-4 text-[#EF4444]"
                      />
                      <span>الحلقة الوثائقية المصوّرة</span>
                    </span>
                    <a
                      href={
                        figure.youtubeUrl ||
                        `https://www.youtube.com/watch?v=${youtubeVideoId}`
                      }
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
                      <SocialPlatformIcon
                        platform={s.platform}
                        className="w-3.5 h-3.5"
                      />
                      <span>شاهد على {s.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Prominent Sticky Evidence-First Mode Switcher (Desktop & Mobile) */}
      {figure.references.length > 0 && (
        <div
          ref={contentAnchorRef}
          className="sticky top-[53px] sm:top-[57px] z-20 border-b backdrop-blur-md transition-colors scroll-mt-14"
          style={{
            backgroundColor:
              "color-mix(in srgb, var(--bg-page) 93%, transparent)",
            borderColor: "var(--border-strong)",
          }}
        >
          <div className="mx-auto max-w-6xl px-3.5 sm:px-4 py-2 flex items-center justify-between gap-2">
            <div
              className="grid grid-cols-2 sm:inline-flex flex-1 sm:flex-none items-center gap-1 rounded-xl border p-1"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-warm)",
              }}
              role="tablist"
              aria-label="طريقة عرض الملف"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "evidence"}
                onClick={switchToEvidenceArchive}
                onPointerEnter={prefetchModal}
                className="flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor:
                    viewMode === "evidence"
                      ? "var(--accent-burgundy)"
                      : "transparent",
                  color:
                    viewMode === "evidence" ? "#FFFDF8" : "var(--ink-primary)",
                  boxShadow:
                    viewMode === "evidence"
                      ? "0 2px 10px rgba(123, 36, 42, 0.28)"
                      : "none",
                }}
              >
                <FileImage className="w-4 h-4 shrink-0" />
                <span>الوثائق المصوّرة</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums"
                  style={{
                    backgroundColor:
                      viewMode === "evidence"
                        ? "rgba(255,255,255,0.22)"
                        : "var(--accent-burgundy)",
                    color: "#FFFDF8",
                  }}
                >
                  {figure.references.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "report"}
                onClick={switchToReport}
                className="flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor:
                    viewMode === "report" ? "var(--bg-surface)" : "transparent",
                  color:
                    viewMode === "report"
                      ? "var(--accent-burgundy)"
                      : "var(--ink-secondary)",
                  boxShadow:
                    viewMode === "report" ? "var(--shadow-card)" : "none",
                }}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>الدراسة الكاملة</span>
              </button>
            </div>

            <div className="hidden md:flex items-center gap-2">
              <span
                className="text-xs flex items-center gap-1.5"
                style={{ color: "var(--ink-muted)" }}
              >
                <BookOpen
                  className="w-3.5 h-3.5"
                  style={{ color: "var(--accent-gold)" }}
                />
                <span>اضغط أي رقم وثيقة داخل النص لفتح صفحتها</span>
              </span>
              <button
                type="button"
                onClick={openFirstEvidence}
                onPointerEnter={prefetchModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-all hover:opacity-90 cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--accent-gold)",
                  color: "var(--accent-burgundy)",
                }}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>فتح العارض المكبّر</span>
              </button>
            </div>
          </div>
          {/* Compact Mobile Active Axis Bar — shows current محور while scrolling and opens TOC on 1 tap */}
          {viewMode === "report" && showTopBtn && activeSectionItem && (
            <button
              type="button"
              onClick={() => setDrawer("toc")}
              className="lg:hidden w-full border-t px-3.5 py-1.5 flex items-center justify-between gap-2 text-right transition-colors active:opacity-80 cursor-pointer"
              style={{
                borderColor: "var(--border-warm)",
                backgroundColor:
                  "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
                  style={{
                    backgroundColor: "var(--accent-burgundy-soft)",
                    color: "var(--accent-burgundy)",
                  }}
                >
                  {activeSectionIdx + 1}/{figure.toc.length}
                </span>
                <span
                  className="text-xs font-bold truncate"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {activeSectionItem.text}
                </span>
              </span>
              <span
                className="shrink-0 text-[11px] font-semibold"
                style={{ color: "var(--accent-gold)" }}
              >
                المحاور ▾
              </span>
            </button>
          )}
        </div>
      )}

      {/* Main Content Area: Full-Width Evidence Archive OR Report + Prominent Sidebar */}
      {viewMode === "evidence" && figure.references.length > 0 ? (
        <div className="mx-auto max-w-6xl px-3.5 sm:px-4 pt-6 pb-28 lg:pb-14">
          {renderEvidenceGallerySection(true)}

          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={switchToReport}
              className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-bold transition-all hover:opacity-90 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-burgundy)",
              }}
            >
              <BookOpen className="w-4 h-4" />
              <span>قراءة الدراسة التوثيقية الكاملة</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl px-3.5 sm:px-4 pt-5 sm:pt-7 pb-28 lg:pb-12 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10">
          {/* Desktop Sticky Sidebar — Evidence Card FIRST, viewport-capped so TOC never overflows off-screen */}
          <aside className="hidden lg:block">
            <div
              className={`sticky flex flex-col gap-3 ${
                figure.references.length > 0
                  ? "top-[132px] max-h-[calc(100dvh-148px)]"
                  : "top-[74px] max-h-[calc(100dvh-90px)]"
              }`}
            >
              {/* PROMINENT TOP CARD: ثبت الوثائق المصوّرة */}
              {figure.references.length > 0 && (
                <div
                  className="shrink-0 rounded-2xl border-2 p-3.5 shadow-sm"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--accent-gold)",
                    boxShadow: "var(--shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-7 w-7 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: "var(--accent-burgundy)",
                          color: "#FFFDF8",
                        }}
                      >
                        <FileImage className="w-4 h-4" />
                      </span>
                      <span
                        className="text-sm font-bold"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        ثبت الوثائق المصوّرة
                      </span>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums"
                      style={{
                        backgroundColor: "var(--accent-burgundy)",
                        color: "#FFFDF8",
                      }}
                    >
                      {figure.references.length}
                    </span>
                  </div>

                  {/* Mini 3-scan visual strip */}
                  {sidebarPreviewRefs.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                      {sidebarPreviewRefs.map((ref) => {
                        const thumb = ref.exists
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
                            title={`وثيقة ${ref.refNumber} — ${ref.bookTitle}`}
                            className="relative aspect-[4/3] overflow-hidden rounded-lg border cursor-pointer group"
                            style={{
                              borderColor: "var(--border-warm)",
                              backgroundColor: "var(--bg-subtle)",
                            }}
                          >
                            {thumb ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumb}
                                alt=""
                                width={96}
                                height={72}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform group-hover:scale-110"
                              />
                            ) : (
                              <FileImage className="w-4 h-4 m-auto opacity-40" />
                            )}
                            <span
                              className="absolute top-0.5 right-0.5 rounded px-1 text-[9px] font-bold tabular-nums"
                              style={{
                                backgroundColor: "var(--accent-burgundy)",
                                color: "#FFFDF8",
                              }}
                            >
                              {ref.refNumber}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={switchToEvidenceArchive}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-bold transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer"
                      style={{
                        backgroundColor: "var(--accent-burgundy)",
                        color: "#FFFDF8",
                      }}
                    >
                      <Grid2x2 className="w-3.5 h-3.5" />
                      <span>استعراض كل الوثائق ({figure.references.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={openFirstEvidence}
                      onPointerEnter={prefetchModal}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl border py-1.5 px-3 text-xs font-bold transition-all hover:opacity-85 cursor-pointer"
                      style={{
                        backgroundColor: "var(--accent-gold-soft)",
                        borderColor: "var(--border-strong)",
                        color: "var(--accent-burgundy)",
                      }}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>فتح العارض المكبّر</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Font Size Control */}
              <div
                className="shrink-0 rounded-xl border p-2.5"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-warm)",
                }}
              >
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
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
                    className="flex-1 rounded-lg border py-1 text-xs font-bold hover:opacity-80 cursor-pointer"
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
                    className="rounded-lg border px-2.5 py-1 text-xs hover:opacity-80 cursor-pointer"
                    style={{ borderColor: "var(--border-warm)" }}
                  >
                    100%
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontScale(fontScale + 0.08)}
                    className="flex-1 rounded-lg border py-1 text-xs font-bold hover:opacity-80 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-warm)",
                    }}
                  >
                    أ+
                  </button>
                </div>
              </div>

              {/* Scrollable TOC (flex-constrained to remaining viewport height; never overflows screen) */}
              {figure.toc.length > 0 && (
                <nav
                  className="min-h-0 flex flex-col overflow-hidden rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  <h2
                    className="shrink-0 mb-2 flex items-center gap-2 text-xs font-bold"
                    style={{ color: "var(--accent-gold)" }}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>محاور الدراسة</span>
                  </h2>
                  <ul
                    ref={desktopTocListRef}
                    className="relative min-h-0 overflow-y-auto overscroll-contain space-y-0.5 text-xs leading-snug pl-1 pb-1"
                  >
                    {figure.toc.map((item) => {
                      const active = activeSectionId === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            data-toc-id={item.id}
                            onClick={() => jumpToSection(item.id)}
                            className="w-full text-right rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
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
                  </ul>
                </nav>
              )}
            </div>
          </aside>

          {/* Main Article Column */}
          <article className="min-w-0 max-w-3xl">
            <ReportMarkdownRenderer
              html={figure.bodyHtml}
              sourceTitle={figure.displayName}
              onOpenReference={handleOpenReference}
              onJumpToSection={jumpToSection}
              onCopied={showCopyToast}
              onHintInteract={prefetchModal}
            />

            {/* Channel & Shorts Follow Card */}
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
                      <SocialPlatformIcon
                        platform={s.platform}
                        className="w-4 h-4"
                      />
                      <span>
                        {s.platform === "youtube" ? "قناة يوتيوب" : s.label}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Inline Evidence Gallery below article */}
            {figure.references.length > 0 &&
              renderEvidenceGallerySection(false)}
          </article>
        </div>
      )}

      {/* Mobile Floating Thumb Dock (Evidence-First Primary CTA in Center!) */}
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
              "color-mix(in srgb, var(--bg-surface) 95%, transparent)",
            borderColor: "var(--border-strong)",
          }}
        >
          <button
            type="button"
            onClick={() => setDrawer("toc")}
            className="flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold active:scale-95 transition-transform cursor-pointer"
            style={{ color: "var(--ink-primary)" }}
          >
            <List
              className="w-4 h-4"
              style={{ color: "var(--accent-burgundy)" }}
            />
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

          <span
            className="h-5 w-px"
            style={{ backgroundColor: "var(--border-warm)" }}
          />

          <button
            type="button"
            onClick={
              viewMode === "evidence" ? switchToReport : switchToEvidenceArchive
            }
            onPointerEnter={prefetchModal}
            className="flex h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold active:scale-95 transition-transform cursor-pointer shadow-xs"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            {viewMode === "evidence" ? (
              <>
                <BookOpen className="w-4 h-4" />
                <span>الدراسة</span>
              </>
            ) : (
              <>
                <FileImage className="w-4 h-4" />
                <span>الوثائق ({figure.references.length})</span>
              </>
            )}
          </button>

          <span
            className="h-5 w-px"
            style={{ backgroundColor: "var(--border-warm)" }}
          />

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

            {figure.references.length > 0 && (
              <button
                type="button"
                onClick={() => jumpToSection("evidence-gallery")}
                className="mb-3 w-full flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold shadow-xs cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-burgundy)",
                  color: "#FFFDF8",
                }}
              >
                <span className="flex items-center gap-2">
                  <FileImage className="w-4 h-4" />
                  ثبت الوثائق المصوّرة
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs tabular-nums">
                  {figure.references.length} وثيقة
                </span>
              </button>
            )}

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
          {/* Compact Mobile Active Axis Bar — shows current محور while scrolling and opens TOC on 1 tap */}
          {viewMode === "report" && showTopBtn && activeSectionItem && (
            <button
              type="button"
              onClick={() => setDrawer("toc")}
              className="lg:hidden w-full border-t px-3.5 py-1.5 flex items-center justify-between gap-2 text-right transition-colors active:opacity-80 cursor-pointer"
              style={{
                borderColor: "var(--border-warm)",
                backgroundColor:
                  "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
                  style={{
                    backgroundColor: "var(--accent-burgundy-soft)",
                    color: "var(--accent-burgundy)",
                  }}
                >
                  {activeSectionIdx + 1}/{figure.toc.length}
                </span>
                <span
                  className="text-xs font-bold truncate"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {activeSectionItem.text}
                </span>
              </span>
              <span
                className="shrink-0 text-[11px] font-semibold"
                style={{ color: "var(--accent-gold)" }}
              >
                المحاور ▾
              </span>
            </button>
          )}
        </div>
      )}

      {/* Subtle Copy Confirmation Toast (Mobile & Desktop) */}
      {copyToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold shadow-xl backdrop-blur-md rp-toast-in"
          style={{
            bottom: "max(5.25rem, calc(env(safe-area-inset-bottom) + 4.5rem))",
            backgroundColor:
              "color-mix(in srgb, var(--bg-surface) 96%, transparent)",
            borderColor: "var(--accent-gold)",
            color: "var(--ink-primary)",
          }}
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="w-3 h-3" />
          </span>
          <span>{copyToast}</span>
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
