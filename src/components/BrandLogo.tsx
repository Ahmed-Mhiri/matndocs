"use client";

import React from "react";

interface BrandLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Unified 8-pointed Islamic geometric seal (Rub el Hizb) + open manuscript + reed pen (Qalam).
 * Identical emblem shared across the website header, favicon, YouTube avatar, and video watermark.
 */
export function BrandLogoMark({
  size = 40,
  className = "",
}: BrandLogoMarkProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow:
          "0 2px 10px rgba(19, 17, 15, 0.22), 0 0 0 1px rgba(213, 169, 86, 0.35)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={size <= 80 ? "/brand/logo-emblem-96.webp" : "/brand/logo-emblem.png"}
        alt=""
        width={size}
        height={size}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </span>
  );
}

interface BrandLockupProps {
  siteTitle: string;
  tagline?: string;
  compact?: boolean;
}

export function BrandLockup({
  siteTitle,
  tagline,
  compact = false,
}: BrandLockupProps) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
        <BrandLogoMark size={compact ? 36 : 42} />
      </div>
      <div className="min-w-0 leading-tight">
        <span
          className={`block font-editorial font-bold tracking-tight truncate ${
            compact ? "text-base sm:text-lg" : "text-lg sm:text-xl"
          }`}
          style={{ color: "var(--ink-primary)" }}
        >
          {siteTitle}
        </span>
        {!compact && tagline && (
          <span
            className="hidden sm:block text-[10.5px] font-medium truncate"
            style={{ color: "var(--accent-gold)" }}
          >
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
