"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Instant top navigation progress bar so every internal link click gives
 * immediate 0ms visual feedback (prevents double/triple clicks on slower links).
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);
  const completeRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (completeRef.current !== null) {
      window.clearTimeout(completeRef.current);
      completeRef.current = null;
    }
  };

  // Finish bar whenever route finishes changing
  useEffect(() => {
    clearTimers();
    if (visible) {
      setProgress(100);
      completeRef.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  // Listen globally for internal <a> clicks
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        if (
          dest.pathname === window.location.pathname &&
          dest.search === window.location.search
        ) {
          return;
        }
      } catch {
        return;
      }

      clearTimers();
      setVisible(true);
      setProgress(22);

      timerRef.current = window.setInterval(() => {
        setProgress((prev) => {
          if (prev >= 88) return prev;
          return prev + Math.max(2, (90 - prev) * 0.16);
        });
      }, 180);
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed top-0 inset-x-0 z-[100] h-[3px] pointer-events-none"
      aria-hidden="true"
    >
      <div
        className="h-full transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          background:
            "linear-gradient(to left, var(--accent-burgundy), var(--accent-gold))",
          boxShadow: "0 0 10px var(--accent-gold)",
        }}
      />
    </div>
  );
}
