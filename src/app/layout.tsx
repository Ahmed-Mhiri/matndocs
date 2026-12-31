import React, { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { NavigationProgress } from "@/components/NavigationProgress";
import { getSiteSettings } from "@/lib/db";

function resolveSiteUrl(domain?: string): URL | undefined {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || domain || "").trim();
  if (!raw) return undefined;
  try {
    return new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return undefined;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSiteSettings();
  const metadataBase = resolveSiteUrl(settings.siteDomain);

  return {
    metadataBase,
    title: {
      default: settings.siteTitle,
      template: `%s | ${settings.siteTitle}`,
    },
    description: settings.siteDescription || settings.siteSubtitle,
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      ],
      shortcut: "/favicon.ico",
      apple: "/brand/apple-touch-icon.png",
    },
    openGraph: {
      type: "website",
      locale: "ar_AR",
      siteName: settings.siteTitle,
      title: settings.siteTitle,
      description: settings.siteDescription || settings.siteSubtitle,
      images: [
        {
          url: "/brand/youtube-avatar-800.jpg",
          width: 800,
          height: 800,
          alt: settings.siteTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: settings.siteTitle,
      description: settings.siteDescription || settings.siteSubtitle,
      images: ["/brand/youtube-avatar-800.jpg"],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF6EE" },
    { media: "(prefers-color-scheme: dark)", color: "#13110F" },
  ],
};

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap";

const UMAMI_SCRIPT_URL =
  process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL ||
  "https://stats.torathali.com/script.js";
const UMAMI_WEBSITE_ID =
  process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ||
  "9747004e-2bea-4ce4-a5f8-501e057d9cc9";
const UMAMI_DOMAINS =
  process.env.NEXT_PUBLIC_UMAMI_DOMAINS || "matndocs.com,www.matndocs.com";

// Synchronous pre-paint script: restores theme & font scale (0 flash / 0 CLS)
// and loads Google Fonts asynchronously without render-blocking mobile First Paint.
const HEAD_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('archive_theme');if(t==='parchment'||t==='light'||t==='dark'){d.setAttribute('data-theme',t);}var s=Number(localStorage.getItem('archive_font_scale'));if(s>=0.85&&s<=1.35){d.style.setProperty('--reader-font-scale',String(s));}}catch(e){}var l=document.createElement('link');l.rel='stylesheet';l.href='${GOOGLE_FONTS_URL}';document.head.appendChild(l);})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" data-theme="parchment" suppressHydrationWarning>
      <head>
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="preload" as="style" href={GOOGLE_FONTS_URL} />
        <script dangerouslySetInnerHTML={{ __html: HEAD_BOOT_SCRIPT }} />
        <noscript>
          <link href={GOOGLE_FONTS_URL} rel="stylesheet" />
        </noscript>
      </head>
      <body className="antialiased selection:bg-[var(--accent-gold-soft)] selection:text-[var(--ink-primary)]">
        <ThemeProvider>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          {children}
        </ThemeProvider>
        {process.env.NODE_ENV === "production" && UMAMI_WEBSITE_ID && (
          <Script
            src={UMAMI_SCRIPT_URL}
            data-website-id={UMAMI_WEBSITE_ID}
            data-domains={UMAMI_DOMAINS}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
