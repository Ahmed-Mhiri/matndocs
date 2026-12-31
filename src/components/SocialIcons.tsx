import React from "react";

export type SocialPlatform = "youtube" | "instagram" | "tiktok" | "facebook";

export interface SocialLinksInput {
  youtube?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  facebook?: string | null;
}

export interface SocialItem {
  platform: SocialPlatform;
  url: string;
  label: string;
  shortLabel: string;
  accentBg: string;
  accentColor: string;
  accentBorder: string;
}

function normalizeSafeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export function getConfiguredSocials(input: SocialLinksInput): SocialItem[] {
  const list: SocialItem[] = [];

  const yt = normalizeSafeUrl(input.youtube);
  if (yt) {
    list.push({
      platform: "youtube",
      url: yt,
      label: "يوتيوب",
      shortLabel: "يوتيوب",
      accentBg: "rgba(220, 38, 38, 0.11)",
      accentColor: "#B91C1C",
      accentBorder: "rgba(220, 38, 38, 0.30)",
    });
  }

  const ig = normalizeSafeUrl(input.instagram);
  if (ig) {
    list.push({
      platform: "instagram",
      url: ig,
      label: "إنستغرام",
      shortLabel: "إنستغرام",
      accentBg: "rgba(193, 53, 132, 0.11)",
      accentColor: "#A21CAF",
      accentBorder: "rgba(193, 53, 132, 0.30)",
    });
  }

  const tt = normalizeSafeUrl(input.tiktok);
  if (tt) {
    list.push({
      platform: "tiktok",
      url: tt,
      label: "تيك توك",
      shortLabel: "تيك توك",
      accentBg: "var(--bg-subtle)",
      accentColor: "var(--ink-primary)",
      accentBorder: "var(--border-strong)",
    });
  }

  const fb = normalizeSafeUrl(input.facebook);
  if (fb) {
    list.push({
      platform: "facebook",
      url: fb,
      label: "فيسبوك",
      shortLabel: "فيسبوك",
      accentBg: "rgba(24, 119, 242, 0.11)",
      accentColor: "#1D4ED8",
      accentBorder: "rgba(24, 119, 242, 0.30)",
    });
  }

  return list;
}

export function SocialPlatformIcon({
  platform,
  className = "w-4 h-4",
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  switch (platform) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3Z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
        </svg>
      );
  }
}
