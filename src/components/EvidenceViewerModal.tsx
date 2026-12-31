"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Focus,
  ImageOff,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { buildMediaUrl } from "@/lib/media-url";
import type { CompactReference } from "@/lib/types";

interface EvidenceViewerModalProps {
  slug: string;
  references: CompactReference[];
  activeRefNumber: number | null;
  onClose: () => void;
  onSelectRef: (refNumber: number) => void;
}

export function EvidenceViewerModal({
  slug,
  references,
  activeRefNumber,
  onClose,
  onSelectRef,
}: EvidenceViewerModalProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [swipeDeltaX, setSwipeDeltaX] = useState(0);
  const [swipeDeltaY, setSwipeDeltaY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hdLoaded, setHdLoaded] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : true
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const activeChipRef = useRef<HTMLButtonElement>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    axis: "none" | "x" | "y";
    moved: boolean;
  } | null>(null);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const activeIndex = references.findIndex(
    (r) => r.refNumber === activeRefNumber
  );
  const current = activeIndex >= 0 ? references[activeIndex] : null;

  const thumbUrl =
    current && current.exists
      ? buildMediaUrl(slug, current.filename, "thumb", current.mtime)
      : null;
  const mobUrl =
    current && current.exists
      ? buildMediaUrl(slug, current.filename, "mob", current.mtime)
      : null;
  const viewUrl =
    current && current.exists
      ? buildMediaUrl(slug, current.filename, "view", current.mtime)
      : null;
  const origUrl =
    current && current.exists
      ? buildMediaUrl(slug, current.filename, "orig", current.mtime)
      : null;

  // On mobile, load lightweight 960px WebP first and upgrade seamlessly to 1600px on zoom
  const baseImageUrl = isMobileViewport ? mobUrl : viewUrl;
  const wantsHdUpgrade = isMobileViewport && scale > 1.25 && Boolean(viewUrl);

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setSwipeDeltaX(0);
    setSwipeDeltaY(0);
  }, []);

  // Reset zoom & loading state on document switch + scroll active pill into center
  useEffect(() => {
    resetView();
    setImgLoaded(false);
    setHdLoaded(false);
    if (activeChipRef.current) {
      activeChipRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeRefNumber, resetView]);

  // Background prefetch adjacent documents using viewport-appropriate variant (saves 60% data on mobile!)
  useEffect(() => {
    if (activeIndex < 0) return;
    const variant = isMobileViewport ? "mob" : "view";
    const neighbors = [
      references[activeIndex + 1],
      references[activeIndex - 1],
      references[activeIndex + 2],
    ];
    for (const n of neighbors) {
      if (n?.exists) {
        const pre = new window.Image();
        pre.decoding = "async";
        pre.src = buildMediaUrl(slug, n.filename, variant, n.mtime);
      }
    }
  }, [activeIndex, references, slug, isMobileViewport]);

  const goPrev = useCallback(() => {
    if (activeIndex > 0) {
      onSelectRef(references[activeIndex - 1].refNumber);
    }
  }, [activeIndex, references, onSelectRef]);

  const goNext = useCallback(() => {
    if (activeIndex >= 0 && activeIndex < references.length - 1) {
      onSelectRef(references[activeIndex + 1].refNumber);
    }
  }, [activeIndex, references, onSelectRef]);

  useEffect(() => {
    if (!current) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") goNext();
      if (e.key === "ArrowRight") goPrev();
      if (e.key === "+" || e.key === "=")
        setScale((s) => Math.min(4.5, +(s + 0.45).toFixed(2)));
      if (e.key === "-")
        setScale((s) => {
          const next = Math.max(1, +(s - 0.45).toFixed(2));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      if (e.key === "0") resetView();
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
    };
  }, [current, onClose, goNext, goPrev, resetView]);

  if (!current) return null;

  const toggleFocusTextPage = () => {
    if (scale > 1.3) {
      resetView();
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    // Book scans place the highlighted Arabic page on the left and cover on the right
    const shiftX = rect ? Math.round(rect.width * 0.48) : 150;
    setScale(2.15);
    setOffset({ x: shiftX, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setScale((prev) => {
      const next = Math.max(1, Math.min(4.5, +(prev + delta).toFixed(2)));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    if (scale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    if (!isDragging || !dragStartRef.current) return;
    setOffset({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const getTouchDist = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      pinchStartRef.current = {
        dist: getTouchDist(e.touches[0], e.touches[1]),
        scale,
      };
      dragStartRef.current = null;
      swipeStartRef.current = null;
      setSwipeDeltaX(0);
      setSwipeDeltaY(0);
    } else if (e.touches.length === 1) {
      const touch = e.touches[0];
      const now = Date.now();
      if (now - lastTapRef.current < 270) {
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        // Double-tap zooms directly into the tapped point!
        if (scale > 1.2) {
          resetView();
        } else {
          const rect = containerRef.current?.getBoundingClientRect();
          const cx = rect ? rect.left + rect.width / 2 : 0;
          const cy = rect ? rect.top + rect.height / 2 : 0;
          const targetScale = 2.3;
          setScale(targetScale);
          setOffset({
            x: Math.round((cx - touch.clientX) * 1.15),
            y: Math.round((cy - touch.clientY) * 1.15),
          });
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1.02) {
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          ox: offset.x,
          oy: offset.y,
        };
      } else {
        swipeStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          time: now,
          axis: "none",
          moved: false,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const next = Math.max(
        1,
        Math.min(
          4.5,
          +(
            pinchStartRef.current.scale *
            (dist / pinchStartRef.current.dist)
          ).toFixed(2)
        )
      );
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && dragStartRef.current && scale > 1.02) {
      setOffset({
        x: dragStartRef.current.ox + (e.touches[0].clientX - dragStartRef.current.x),
        y: dragStartRef.current.oy + (e.touches[0].clientY - dragStartRef.current.y),
      });
    } else if (e.touches.length === 1 && swipeStartRef.current && scale <= 1.02) {
      const dx = e.touches[0].clientX - swipeStartRef.current.x;
      const dy = e.touches[0].clientY - swipeStartRef.current.y;

      if (swipeStartRef.current.axis === "none" && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        swipeStartRef.current.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
        swipeStartRef.current.moved = true;
      }

      if (swipeStartRef.current.axis === "x") {
        setSwipeDeltaX(Math.max(-130, Math.min(130, dx * 0.7)));
      } else if (swipeStartRef.current.axis === "y" && dy > 0) {
        setSwipeDeltaY(Math.min(190, dy * 0.8));
      }
    }
  };

  const handleTouchEnd = () => {
    const swipe = swipeStartRef.current;
    if (swipe) {
      if (swipe.axis === "y" && swipeDeltaY > 90) {
        onClose();
        return;
      }
      if (swipe.axis === "x" && Math.abs(swipeDeltaX) > 45) {
        // RTL intuitive swipe: swipe right (dx > 0) = Next doc; swipe left (dx < 0) = Prev doc
        if (swipeDeltaX > 45) goNext();
        else if (swipeDeltaX < -45) goPrev();
      } else if (!swipe.moved && Date.now() - swipe.time < 240) {
        // Single tap on mobile toggles full-screen immersive view
        singleTapTimerRef.current = window.setTimeout(() => {
          setChromeHidden((prev) => !prev);
          singleTapTimerRef.current = null;
        }, 260);
      }
    }
    setSwipeDeltaX(0);
    setSwipeDeltaY(0);
    pinchStartRef.current = null;
    dragStartRef.current = null;
    swipeStartRef.current = null;
  };

  const dismissOpacity =
    swipeDeltaY > 0 ? Math.max(0.45, 1 - swipeDeltaY / 320) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex h-dvh flex-col bg-[#0D0B09]/96 text-[#F5EFE4] backdrop-blur-md transition-opacity duration-150"
      style={{ opacity: dismissOpacity }}
      role="dialog"
      aria-modal="true"
      aria-label={`وثيقة رقم ${current.refNumber}`}
    >
      {/* Top Bar (auto-hides in immersive tap mode on mobile) */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-white/10 bg-[#171411]/95 px-3 py-2 sm:px-5 transition-all duration-200 ${
          chromeHidden
            ? "-translate-y-full opacity-0 pointer-events-none absolute inset-x-0 top-0 z-20"
            : "translate-y-0 opacity-100"
        }`}
        style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex shrink-0 items-center rounded-lg bg-[#9A6E22]/25 border border-[#D5A956]/40 px-2 py-1 text-xs font-bold text-[#E8C67D] tabular-nums">
            وثيقة {current.refNumber}
          </span>
          <div className="min-w-0">
            <h3 className="font-editorial text-sm sm:text-base font-bold text-white truncate">
              {current.bookTitle}
            </h3>
            {current.author && (
              <p className="text-[11px] sm:text-xs text-white/60 truncate">
                {current.author}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {origUrl && (
            <a
              href={origUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white/85 hover:bg-white/20 hover:text-white active:scale-95 transition-all"
              title="فتح الصورة الأصلية كاملة"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-red-500/80 active:scale-95 transition-all cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* Main Zoomable + Swipeable Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 overflow-hidden flex items-center justify-center select-none touch-none"
        style={{
          cursor: scale > 1 ? (isDragging ? "grabbing" : "grab") : "default",
        }}
      >
        {/* Instant 0ms thumbnail preview while mob/view WebP loads */}
        {baseImageUrl && !imgLoaded &&
          (thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrl}
              alt=""
              aria-hidden="true"
              className="absolute max-h-full max-w-full object-contain blur-[1.5px] opacity-85 pointer-events-none"
            />
          ) : (
            <div className="absolute inset-4 sm:inset-10 rounded-2xl shimmer-dark flex items-center justify-center pointer-events-none">
              <span className="text-xs text-white/50">جارٍ تحميل الوثيقة...</span>
            </div>
          ))}

        {baseImageUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={baseImageUrl}
              src={baseImageUrl}
              alt={`وثيقة ${current.refNumber} — ${current.bookTitle}`}
              draggable={false}
              decoding="async"
              fetchPriority="high"
              onLoad={() => setImgLoaded(true)}
              onDoubleClick={() => {
                if (scale > 1.2) resetView();
                else setScale(2.2);
              }}
              className={`max-h-full max-w-full object-contain transition-[opacity,transform] ease-out ${
                imgLoaded ? "opacity-100" : "opacity-0"
              }`}
              style={{
                transform: `translate3d(${offset.x + swipeDeltaX}px, ${
                  offset.y + swipeDeltaY
                }px, 0) scale(${scale})`,
                transitionDuration:
                  isDragging || swipeDeltaX !== 0 || swipeDeltaY !== 0
                    ? "0ms"
                    : "180ms",
              }}
            />

            {/* Seamless HD 1600px overlay when mobile reader zooms into Arabic text */}
            {wantsHdUpgrade && viewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={viewUrl}
                src={viewUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                onLoad={() => setHdLoaded(true)}
                className={`pointer-events-none absolute max-h-full max-w-full object-contain transition-opacity duration-200 ${
                  hdLoaded ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  transform: `translate3d(${offset.x + swipeDeltaX}px, ${
                    offset.y + swipeDeltaY
                  }px, 0) scale(${scale})`,
                }}
              />
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 p-8 text-center text-white/60">
            <ImageOff className="w-12 h-12 text-white/30" />
            <p className="text-sm font-medium">
              صورة هذه الوثيقة ({current.filename}) غير مرفوعة بعد.
            </p>
          </div>
        )}

        {/* Desktop Prev / Next Floating Buttons */}
        {activeIndex > 0 && (
          <button
            type="button"
            onClick={goPrev}
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full bg-black/60 border border-white/15 text-white hover:bg-[#9A6E22] transition-colors cursor-pointer"
            title="الوثيقة السابقة"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
        {activeIndex < references.length - 1 && (
          <button
            type="button"
            onClick={goNext}
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full bg-black/60 border border-white/15 text-white hover:bg-[#9A6E22] transition-colors cursor-pointer"
            title="الوثيقة التالية"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Floating Zoom Controls Pill */}
        {baseImageUrl && !chromeHidden && (
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-[#171411]/92 border border-white/15 px-2 py-1 shadow-2xl backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() =>
                setScale((s) => {
                  const next = Math.max(1, +(s - 0.5).toFixed(2));
                  if (next === 1) setOffset({ x: 0, y: 0 });
                  return next;
                })
              }
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 active:scale-95 text-white/90 cursor-pointer"
              title="تصغير"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="min-w-[42px] text-center text-[11px] font-mono text-white/80 tabular-nums">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setScale((s) => Math.min(4.5, +(s + 0.5).toFixed(2)))
              }
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 active:scale-95 text-white/90 cursor-pointer"
              title="تكبير"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="h-4 w-px bg-white/15 mx-0.5" />
            <button
              type="button"
              onClick={toggleFocusTextPage}
              className="flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[#E8C67D] hover:bg-white/15 active:scale-95 cursor-pointer whitespace-nowrap"
              title="تكبير مباشر على صفحة النص المظلّل"
            >
              {scale > 1.3 ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>عرض كامل</span>
                </>
              ) : (
                <>
                  <Focus className="w-3.5 h-3.5" />
                  <span>قراءة النص</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Info + Thumb-Friendly Navigation */}
      <div
        className={`border-t border-white/10 bg-[#171411]/95 px-3 pt-2.5 safe-bottom sm:px-5 space-y-2.5 transition-all duration-200 ${
          chromeHidden
            ? "translate-y-full opacity-0 pointer-events-none absolute inset-x-0 bottom-0 z-20"
            : "translate-y-0 opacity-100"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <BookOpen className="w-4 h-4 mt-0.5 shrink-0 text-[#D5A956]" />
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed line-clamp-2 sm:line-clamp-none">
              {current.topic}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeIndex <= 0}
              className="flex h-10 flex-1 sm:flex-none items-center justify-center gap-1 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white disabled:opacity-30 active:scale-95 hover:bg-white/20 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
              السابقة
            </button>
            <span className="text-xs text-white/65 tabular-nums px-1.5 font-medium">
              {activeIndex + 1} / {references.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              disabled={activeIndex >= references.length - 1}
              className="flex h-10 flex-1 sm:flex-none items-center justify-center gap-1 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white disabled:opacity-30 active:scale-95 hover:bg-white/20 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              التالية
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auto-centering Quick Reference Number Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {references.map((ref) => {
            const isCurrent = ref.refNumber === current.refNumber;
            return (
              <button
                key={ref.refNumber}
                ref={isCurrent ? activeChipRef : null}
                type="button"
                onClick={() => onSelectRef(ref.refNumber)}
                className="shrink-0 h-9 min-w-[36px] px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer tabular-nums active:scale-95"
                style={{
                  backgroundColor: isCurrent
                    ? "#9A6E22"
                    : ref.exists
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(255,255,255,0.03)",
                  color: isCurrent
                    ? "#fff"
                    : ref.exists
                    ? "rgba(255,255,255,0.85)"
                    : "rgba(255,255,255,0.35)",
                  border: isCurrent
                    ? "1px solid #E8C67D"
                    : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                {ref.refNumber}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
