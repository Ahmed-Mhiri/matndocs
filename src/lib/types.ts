import type { SectionKey } from "./sections";

export interface ReferenceItem {
  refNumber: number;
  source: string;
  bookTitle: string;
  author: string;
  topic: string;
  filename: string;
}

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface ParsedReport {
  title: string;
  displayName: string;
  subtitle: string;
  slug: string;
  category: string;
  summary: string;
  bodyMarkdown: string;
  references: ReferenceItem[];
  toc: TocItem[];
  readingTime: number;
}

export interface FigureRecord {
  id: number;
  slug: string;
  title: string;
  display_name: string;
  subtitle: string;
  era: string;
  section: SectionKey;
  category: string;
  summary: string;
  markdown_content: string;
  cover_image: string | null;
  youtube_url: string;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
  short_code: string;
  references_json: string;
  references_count: number;
  reading_time: number;
  status: "published" | "draft";
  featured: number;
  created_at: string;
  updated_at: string;
}

export interface FigureSummary {
  id: number;
  slug: string;
  title: string;
  displayName: string;
  subtitle: string;
  era: string;
  section: SectionKey;
  category: string;
  summary: string;
  coverImage: string | null;
  coverThumb: string | null;
  youtubeUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  shortCode: string;
  previewThumbs: string[];
  referencesCount: number;
  availableImagesCount: number;
  readingTime: number;
  status: "published" | "draft";
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EnrichedReference extends ReferenceItem {
  imageUrl: string | null;
  thumbUrl: string | null;
  origUrl: string | null;
  exists: boolean;
  mtime?: number;
}

/** Compact client-side reference (omits 3 redundant repeated URL strings per doc) */
export interface CompactReference {
  refNumber: number;
  source: string;
  bookTitle: string;
  author: string;
  topic: string;
  filename: string;
  exists: boolean;
  mtime: number;
}

export interface FigureDetail extends FigureSummary {
  markdownContent: string;
  bodyMarkdown: string;
  references: EnrichedReference[];
  toc: TocItem[];
  extraImages: string[];
}

export interface PublicFigureDetail {
  id: number;
  slug: string;
  title: string;
  displayName: string;
  subtitle: string;
  era: string;
  section: SectionKey;
  category: string;
  summary: string;
  coverImage: string | null;
  youtubeUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  shortCode: string;
  readingTime: number;
  status: "published" | "draft";
  bodyHtml: string;
  references: CompactReference[];
  toc: TocItem[];
}

export interface SiteSettings {
  siteTitle: string;
  siteSubtitle: string;
  siteDescription: string;
  footerText: string;
  brandTagline: string;
  youtubeChannelUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  siteDomain: string;
}
