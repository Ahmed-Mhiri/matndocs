import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseReportMarkdown } from "./markdown-parser";
import { renderReportMarkdownToHtml } from "./markdown-html";
import {
  buildUploadedFilesIndex,
  canonicalRefFilename,
  extractRefNumberFromFilename,
  findUploadedFileInIndex,
  matchFilenameToReference,
  stripExtension,
  type UploadedFilesIndex,
} from "./image-matcher";
import { purgeCachedVariants, warmFigureImageCache } from "./image-optimizer";
import { normalizeSectionKey, type SectionKey } from "./sections";
import type {
  FigureDetail,
  FigureRecord,
  FigureSummary,
  ParsedReport,
  PublicFigureDetail,
  ReferenceItem,
  SiteSettings,
} from "./types";

export const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = path.join(DATA_DIR, "archive.db");

let dbInstance: DatabaseSync | null = null;
const parsedReportCache = new Map<string, ParsedReport>();
const publicFigureCache = new Map<string, PublicFigureDetail>();
const uploadsIndexCache = new Map<
  string,
  {
    index: UploadedFilesIndex<FileMeta>;
    dirMtime: number;
    cachedAt: number;
  }
>();
const UPLOADS_CACHE_TTL_MS = 60_000;
let settingsCache: SiteSettings | null = null;

export function invalidateSlugCache(slug: string) {
  uploadsIndexCache.delete(slug);
  for (const key of publicFigureCache.keys()) {
    if (key.startsWith(`${slug}:`)) {
      publicFigureCache.delete(key);
    }
  }
}

export function invalidateSettingsCache() {
  settingsCache = null;
}

function ensureDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function getFigureUploadDir(slug: string): string {
  const safeSlug = slug.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]/g, "");
  return path.join(UPLOADS_DIR, safeSlug);
}

function getParsedCached(row: FigureRecord): ParsedReport {
  const key = `${row.id}:${row.updated_at}:${row.markdown_content.length}`;
  const hit = parsedReportCache.get(key);
  if (hit) return hit;

  const parsed = parseReportMarkdown(row.markdown_content);
  if (parsedReportCache.size > 60) {
    const firstKey = parsedReportCache.keys().next().value;
    if (firstKey) parsedReportCache.delete(firstKey);
  }
  parsedReportCache.set(key, parsed);
  return parsed;
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  ensureDirectories();

  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA cache_size = -16000;
    PRAGMA temp_store = MEMORY;

    CREATE TABLE IF NOT EXISTS figures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      display_name TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      era TEXT NOT NULL DEFAULT '',
      section TEXT NOT NULL DEFAULT 'figures',
      category TEXT NOT NULL DEFAULT 'دراسة تحقيقية',
      summary TEXT NOT NULL DEFAULT '',
      markdown_content TEXT NOT NULL,
      cover_image TEXT,
      youtube_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      tiktok_url TEXT NOT NULL DEFAULT '',
      facebook_url TEXT NOT NULL DEFAULT '',
      short_code TEXT NOT NULL DEFAULT '',
      references_json TEXT NOT NULL DEFAULT '[]',
      references_count INTEGER NOT NULL DEFAULT 0,
      reading_time INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'published',
      featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Non-breaking schema migrations for existing SQLite databases
  const columns = db
    .prepare("PRAGMA table_info(figures)")
    .all() as { name: string }[];
  const colSet = new Set(columns.map((c) => c.name));
  if (!colSet.has("section")) {
    db.exec("ALTER TABLE figures ADD COLUMN section TEXT NOT NULL DEFAULT 'figures'");
  }
  if (!colSet.has("youtube_url")) {
    db.exec("ALTER TABLE figures ADD COLUMN youtube_url TEXT NOT NULL DEFAULT ''");
  }
  if (!colSet.has("instagram_url")) {
    db.exec("ALTER TABLE figures ADD COLUMN instagram_url TEXT NOT NULL DEFAULT ''");
  }
  if (!colSet.has("tiktok_url")) {
    db.exec("ALTER TABLE figures ADD COLUMN tiktok_url TEXT NOT NULL DEFAULT ''");
  }
  if (!colSet.has("facebook_url")) {
    db.exec("ALTER TABLE figures ADD COLUMN facebook_url TEXT NOT NULL DEFAULT ''");
  }
  if (!colSet.has("short_code")) {
    db.exec("ALTER TABLE figures ADD COLUMN short_code TEXT NOT NULL DEFAULT ''");
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_figures_status_section ON figures(status, section);
    CREATE INDEX IF NOT EXISTS idx_figures_short_code ON figures(short_code);
  `);

  const defaults: Record<string, string> = {
    site_title: "المَتن",
    site_subtitle: "تاريخ إسلامي محقق بالوثيقة والنص الحرفي",
    site_description:
      "منصة المَتن للتاريخ الإسلامي المحقّق — توثيق الشخصيات والأحداث والمعارك والقضايا بالوثائق النصية وصور صفحات الكتب الأصلية.",
    footer_text:
      "جميع الملفات مرفقة بصور صفحات المصادر الأصلية للتحقق والمراجعة العلمية.",
    brand_tagline: "تاريخ إسلامي محقق",
    youtube_channel_url: "",
    instagram_url: "",
    tiktok_url: "",
    facebook_url: "",
    site_domain: "matndocs.com",
  };

  const insertSetting = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
  );
  for (const [k, v] of Object.entries(defaults)) {
    insertSetting.run(k, v);
  }

  dbInstance = db;
  autoSeedIfEmpty(db);

  return db;
}

function autoSeedIfEmpty(db: DatabaseSync) {
  const countRow = db
    .prepare("SELECT COUNT(*) as cnt FROM figures")
    .get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const parentPersonsDir = path.resolve(process.cwd(), "..");
  const seeds = [
    {
      dir: path.join(parentPersonsDir, "anas ibn malek ansari"),
      mdFile: "تقرير-توثيقي-أنس-بن-مالك-الأنصاري.md",
      era: "القرن الأول الهجري (10 ق.هـ – 93 هـ)",
      featured: 1,
    },
    {
      dir: path.join(parentPersonsDir, "al-mughira-ibn-shuba-al-thaqafi"),
      mdFile: "تقرير-تحقيقي-منهجي-المغيرة-بن-شعبة-الثقفي.md",
      era: "القرن الأول الهجري (نحو 20 ق.هـ – 50 هـ)",
      featured: 1,
    },
  ];

  for (const seed of seeds) {
    const mdPath = path.join(seed.dir, seed.mdFile);
    if (!fs.existsSync(mdPath)) continue;

    try {
      const rawMd = fs.readFileSync(mdPath, "utf8");
      const parsed = parseReportMarkdown(rawMd);
      const targetDir = getFigureUploadDir(parsed.slug);
      fs.mkdirSync(targetDir, { recursive: true });

      const files = fs.readdirSync(seed.dir);
      for (const file of files) {
        if (!/\.(jpe?g|png|webp|gif)$/i.test(file)) continue;
        const match = matchFilenameToReference(file, parsed.references);
        const destName = match ? match.targetFilename : file;
        const src = path.join(seed.dir, file);
        const dest = path.join(targetDir, destName);
        if (!fs.existsSync(dest)) {
          fs.copyFileSync(src, dest);
        }
      }

      db.prepare(
        `INSERT OR IGNORE INTO figures (
          slug, title, display_name, subtitle, era, category, summary,
          markdown_content, cover_image, references_json, references_count,
          reading_time, status, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        parsed.slug,
        parsed.title,
        parsed.displayName,
        parsed.subtitle,
        seed.era,
        parsed.category,
        parsed.summary,
        rawMd,
        null,
        JSON.stringify(parsed.references),
        parsed.references.length,
        parsed.readingTime,
        "published",
        seed.featured
      );

      // Pre-warm WebP thumbnails and viewer sizes in background
      void warmFigureImageCache(targetDir);
    } catch (err) {
      console.error("Auto-seed error:", err);
    }
  }
}

export function sanitizeUploadFilename(name: string): string {
  return path.basename(name).replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");
}

/**
 * Resolves the canonical target filename for an uploaded image (e.g. ref_01_...jpg -> 1.jpg),
 * cleans up any previous image file with a different extension for the same reference,
 * writes the file, and purges stale WebP cache variants.
 */
export async function saveUploadedReferenceImage(
  targetDir: string,
  file: File,
  references: ReferenceItem[],
  explicitTargetFilename?: string | null
): Promise<string> {
  fs.mkdirSync(targetDir, { recursive: true });

  let safeName: string;
  let matchedRefNumber: number | null = null;

  if (explicitTargetFilename) {
    safeName = sanitizeUploadFilename(explicitTargetFilename);
    matchedRefNumber = extractRefNumberFromFilename(safeName);
  } else {
    const match = matchFilenameToReference(file.name, references);
    if (match) {
      safeName = sanitizeUploadFilename(match.targetFilename);
      matchedRefNumber = match.ref.refNumber;
    } else {
      const extracted = extractRefNumberFromFilename(file.name);
      if (extracted !== null) {
        safeName = sanitizeUploadFilename(
          canonicalRefFilename(extracted, file.name)
        );
        matchedRefNumber = extracted;
      } else {
        safeName = sanitizeUploadFilename(file.name);
      }
    }
  }

  // Remove stale files for the same reference with a different extension or old ref_XX name
  if (matchedRefNumber !== null) {
    const targetLower = safeName.toLowerCase();
    const targetStem = stripExtension(safeName).toLowerCase();
    for (const existing of fs.readdirSync(targetDir)) {
      if (!/\.(jpe?g|png|webp|gif)$/i.test(existing)) continue;
      if (existing.toLowerCase() === targetLower) continue;
      const existingStem = stripExtension(existing).toLowerCase();
      const existingRefNum = extractRefNumberFromFilename(existing);
      if (
        existingStem === targetStem ||
        existingRefNum === matchedRefNumber
      ) {
        try {
          fs.unlinkSync(path.join(targetDir, existing));
          await purgeCachedVariants(targetDir, existing);
        } catch {
          // ignore cleanup failures
        }
      }
    }
  }

  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(targetDir, safeName), buf);
  await purgeCachedVariants(targetDir, safeName);
  invalidateSlugCache(path.basename(targetDir));
  return safeName;
}

export function getSiteSettings(): SiteSettings {
  if (settingsCache) return settingsCache;
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));
  settingsCache = {
    siteTitle: map.get("site_title") || "المَتن",
    siteSubtitle:
      map.get("site_subtitle") ||
      "تاريخ إسلامي محقق بالوثيقة والنص الحرفي",
    siteDescription: map.get("site_description") || "",
    footerText: map.get("footer_text") || "",
    brandTagline: map.get("brand_tagline") || "تاريخ إسلامي محقق",
    youtubeChannelUrl: map.get("youtube_channel_url") || "",
    instagramUrl: map.get("instagram_url") || "",
    tiktokUrl: map.get("tiktok_url") || "",
    facebookUrl: map.get("facebook_url") || "",
    siteDomain: map.get("site_domain") || "matndocs.com",
  };
  return settingsCache;
}

export function updateSiteSettings(settings: Partial<SiteSettings>) {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  if (settings.siteTitle !== undefined)
    stmt.run("site_title", settings.siteTitle);
  if (settings.siteSubtitle !== undefined)
    stmt.run("site_subtitle", settings.siteSubtitle);
  if (settings.siteDescription !== undefined)
    stmt.run("site_description", settings.siteDescription);
  if (settings.footerText !== undefined)
    stmt.run("footer_text", settings.footerText);
  if (settings.brandTagline !== undefined)
    stmt.run("brand_tagline", settings.brandTagline);
  if (settings.youtubeChannelUrl !== undefined)
    stmt.run("youtube_channel_url", settings.youtubeChannelUrl.trim());
  if (settings.instagramUrl !== undefined)
    stmt.run("instagram_url", settings.instagramUrl.trim());
  if (settings.tiktokUrl !== undefined)
    stmt.run("tiktok_url", settings.tiktokUrl.trim());
  if (settings.facebookUrl !== undefined)
    stmt.run("facebook_url", settings.facebookUrl.trim());
  if (settings.siteDomain !== undefined)
    stmt.run("site_domain", settings.siteDomain);
  invalidateSettingsCache();
}

interface FileMeta {
  name: string;
  mtime: number;
}

function listUploadedFilesIndex(slug: string): {
  index: UploadedFilesIndex<FileMeta>;
  dirMtime: number;
} {
  const now = Date.now();
  const dir = getFigureUploadDir(slug);
  const hit = uploadsIndexCache.get(slug);

  if (hit && now - hit.cachedAt < UPLOADS_CACHE_TTL_MS) {
    return { index: hit.index, dirMtime: hit.dirMtime };
  }

  // Fast path: 1 directory stat instead of N file stats when directory hasn't changed
  let dirMtime = 0;
  try {
    dirMtime = Math.trunc(fs.statSync(dir).mtimeMs);
  } catch {
    const empty = buildUploadedFilesIndex<FileMeta>([]);
    uploadsIndexCache.set(slug, { index: empty, dirMtime: 0, cachedAt: now });
    return { index: empty, dirMtime: 0 };
  }

  if (hit && hit.dirMtime === dirMtime) {
    hit.cachedAt = now;
    return { index: hit.index, dirMtime };
  }

  const entries: FileMeta[] = [];
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!/\.(jpe?g|png|webp|gif)$/i.test(f)) continue;
      try {
        const st = fs.statSync(path.join(dir, f));
        entries.push({ name: f, mtime: Math.trunc(st.mtimeMs) });
      } catch {
        entries.push({ name: f, mtime: 1 });
      }
    }
  } catch {
    // ignore
  }

  const index = buildUploadedFilesIndex(entries);
  uploadsIndexCache.set(slug, { index, dirMtime, cachedAt: now });
  return { index, dirMtime };
}

function makeMediaUrl(
  slug: string,
  filename: string,
  variant: "thumb" | "view" | "orig",
  mtime: number
): string {
  return `/api/media/${encodeURIComponent(slug)}/${encodeURIComponent(
    filename
  )}?v=${variant}&t=${mtime}`;
}

function recordToSummary(
  row: Omit<FigureRecord, "markdown_content">,
  preloadedIndex?: UploadedFilesIndex<FileMeta>,
  preloadedRefs?: ReferenceItem[]
): FigureSummary {
  const filesIndex = preloadedIndex ?? listUploadedFilesIndex(row.slug).index;
  let refs: ReferenceItem[];
  if (preloadedRefs) {
    refs = preloadedRefs;
  } else {
    try {
      refs = JSON.parse(row.references_json || "[]");
    } catch {
      refs = [];
    }
  }

  let availableImagesCount = 0;
  const previewThumbs: string[] = [];

  for (const r of refs) {
    const meta = findUploadedFileInIndex(r, filesIndex);
    if (meta) {
      availableImagesCount++;
      if (previewThumbs.length < 4) {
        previewThumbs.push(makeMediaUrl(row.slug, meta.name, "thumb", meta.mtime));
      }
    }
  }

  const coverMeta = row.cover_image
    ? filesIndex.byExact.get(row.cover_image.toLowerCase())
    : undefined;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    displayName: row.display_name,
    subtitle: row.subtitle,
    era: row.era,
    section: normalizeSectionKey(row.section),
    category: row.category,
    summary: row.summary,
    coverImage:
      row.cover_image && coverMeta
        ? makeMediaUrl(row.slug, coverMeta.name, "view", coverMeta.mtime)
        : row.cover_image
        ? `/api/media/${encodeURIComponent(row.slug)}/${encodeURIComponent(row.cover_image)}?v=view`
        : null,
    coverThumb:
      row.cover_image && coverMeta
        ? makeMediaUrl(row.slug, coverMeta.name, "thumb", coverMeta.mtime)
        : null,
    youtubeUrl: row.youtube_url || "",
    instagramUrl: row.instagram_url || "",
    tiktokUrl: row.tiktok_url || "",
    facebookUrl: row.facebook_url || "",
    shortCode: row.short_code || "",
    previewThumbs,
    referencesCount: row.references_count || refs.length,
    availableImagesCount,
    readingTime: row.reading_time,
    status: row.status,
    featured: Boolean(row.featured),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPublishedSlugs(): string[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT slug FROM figures WHERE status = 'published'")
    .all() as { slug: string }[];
  return rows.map((r) => r.slug);
}

const SUMMARY_COLUMNS = `
  id, slug, title, display_name, subtitle, era, section, category, summary,
  cover_image, youtube_url, instagram_url, tiktok_url, facebook_url, short_code, references_json, references_count,
  reading_time, status, featured, created_at, updated_at
`;

export function listFigures(options?: {
  includeDrafts?: boolean;
  query?: string;
  section?: SectionKey;
}): FigureSummary[] {
  const db = getDb();
  const rows = options?.includeDrafts
    ? (db
        .prepare(
          `SELECT ${SUMMARY_COLUMNS} FROM figures ORDER BY featured DESC, datetime(updated_at) DESC, id DESC`
        )
        .all() as unknown as Omit<FigureRecord, "markdown_content">[])
    : (db
        .prepare(
          `SELECT ${SUMMARY_COLUMNS} FROM figures WHERE status = 'published' ORDER BY featured DESC, datetime(updated_at) DESC, id DESC`
        )
        .all() as unknown as Omit<FigureRecord, "markdown_content">[]);

  let summaries = rows.map((r) => recordToSummary(r));

  if (options?.section) {
    summaries = summaries.filter((f) => f.section === options.section);
  }

  if (options?.query?.trim()) {
    const q = options.query.trim().toLowerCase();
    summaries = summaries.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q) ||
        f.subtitle.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.era.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }

  return summaries;
}

export function getFigureByShortCode(code: string): FigureSummary | null {
  const db = getDb();
  const normalized = code.trim().toLowerCase();
  if (!normalized) return null;

  // 1) Exact match on explicit short_code or full slug
  let row = db
    .prepare(
      "SELECT * FROM figures WHERE (LOWER(short_code) = ? OR LOWER(slug) = ?) AND status = 'published' LIMIT 1"
    )
    .get(normalized, normalized) as unknown as FigureRecord | undefined;

  // 2) Smart fallback: match slug prefix (e.g. "anas" -> "anas-ibn-malik-ansari",
  //    "mughira" -> "al-mughira-ibn-shuba-al-thaqafi") even if short_code wasn't manually filled
  if (!row && /^[a-z0-9_-]{2,}$/.test(normalized)) {
    row = db
      .prepare(
        `SELECT * FROM figures
         WHERE status = 'published'
           AND (LOWER(slug) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(slug) LIKE ?)
         ORDER BY featured DESC, id ASC
         LIMIT 1`
      )
      .get(
        `${normalized}-%`,
        `al-${normalized}-%`,
        `%-${normalized}-%`
      ) as unknown as FigureRecord | undefined;
  }

  if (!row) return null;
  return recordToSummary(row);
}

export function getFigureBySlug(
  slug: string,
  includeDraft = false
): FigureDetail | null {
  const db = getDb();
  const row = (
    includeDraft
      ? db.prepare("SELECT * FROM figures WHERE slug = ?").get(slug)
      : db
          .prepare(
            "SELECT * FROM figures WHERE slug = ? AND status = 'published'"
          )
          .get(slug)
  ) as unknown as FigureRecord | undefined;

  if (!row) return null;
  return buildFigureDetail(row);
}

export function getPublicFigureBySlug(
  slug: string,
  includeDraft = false
): PublicFigureDetail | null {
  const db = getDb();
  const row = (
    includeDraft
      ? db.prepare("SELECT * FROM figures WHERE slug = ?").get(slug)
      : db
          .prepare(
            "SELECT * FROM figures WHERE slug = ? AND status = 'published'"
          )
          .get(slug)
  ) as unknown as FigureRecord | undefined;

  if (!row) return null;

  const { index: filesIndex, dirMtime } = listUploadedFilesIndex(row.slug);
  const cacheKey = `${row.slug}:${row.updated_at}:${row.markdown_content.length}:${dirMtime}:${filesIndex.all.length}`;
  const cached = publicFigureCache.get(cacheKey);
  if (cached) return cached;

  const detail = buildFigureDetail(row, filesIndex);
  const bodyHtml = renderReportMarkdownToHtml(
    detail.bodyMarkdown,
    detail.references
  );

  const publicDetail: PublicFigureDetail = {
    id: detail.id,
    slug: detail.slug,
    title: detail.title,
    displayName: detail.displayName,
    subtitle: detail.subtitle,
    era: detail.era,
    section: detail.section,
    category: detail.category,
    summary: detail.summary,
    coverImage: detail.coverImage,
    youtubeUrl: detail.youtubeUrl,
    instagramUrl: detail.instagramUrl,
    tiktokUrl: detail.tiktokUrl,
    facebookUrl: detail.facebookUrl,
    shortCode: detail.shortCode,
    readingTime: detail.readingTime,
    status: detail.status,
    bodyHtml,
    toc: detail.toc,
    references: detail.references.map((r) => ({
      refNumber: r.refNumber,
      source: r.source,
      bookTitle: r.bookTitle,
      author: r.author,
      topic: r.topic,
      filename: r.filename,
      exists: r.exists,
      mtime: r.mtime ?? 0,
    })),
  };

  if (publicFigureCache.size > 60) {
    const firstKey = publicFigureCache.keys().next().value;
    if (firstKey) publicFigureCache.delete(firstKey);
  }
  publicFigureCache.set(cacheKey, publicDetail);
  return publicDetail;
}

export function getFigureById(id: number): FigureDetail | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM figures WHERE id = ?")
    .get(id) as unknown as FigureRecord | undefined;
  if (!row) return null;
  return buildFigureDetail(row);
}

function buildFigureDetail(
  row: FigureRecord,
  preloadedIndex?: UploadedFilesIndex<FileMeta>
): FigureDetail {
  const parsed = getParsedCached(row);
  const filesIndex = preloadedIndex ?? listUploadedFilesIndex(row.slug).index;
  const usedFiles = new Set<string>();
  if (row.cover_image) usedFiles.add(row.cover_image.toLowerCase());

  const references = parsed.references.map((ref) => {
    const meta = findUploadedFileInIndex(ref, filesIndex);
    if (meta) usedFiles.add(meta.name.toLowerCase());
    return {
      ...ref,
      filename: meta ? meta.name : ref.filename,
      imageUrl: meta
        ? makeMediaUrl(row.slug, meta.name, "view", meta.mtime)
        : null,
      thumbUrl: meta
        ? makeMediaUrl(row.slug, meta.name, "thumb", meta.mtime)
        : null,
      origUrl: meta
        ? makeMediaUrl(row.slug, meta.name, "orig", meta.mtime)
        : null,
      exists: Boolean(meta),
      mtime: meta ? meta.mtime : 0,
    };
  });

  const extraImages = filesIndex.all
    .map((m) => m.name)
    .filter((f) => !usedFiles.has(f.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const summary = recordToSummary(row, filesIndex, parsed.references);

  return {
    ...summary,
    markdownContent: row.markdown_content,
    bodyMarkdown: parsed.bodyMarkdown,
    references,
    toc: parsed.toc,
    extraImages,
  };
}

export interface UpsertFigureInput {
  slug: string;
  title: string;
  displayName: string;
  subtitle: string;
  era: string;
  section?: SectionKey;
  category: string;
  summary: string;
  markdownContent: string;
  coverImage?: string | null;
  youtubeUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  facebookUrl?: string;
  shortCode?: string;
  status: "published" | "draft";
  featured?: boolean;
}

export function createFigure(input: UpsertFigureInput): FigureDetail {
  const db = getDb();
  const parsed = parseReportMarkdown(input.markdownContent);

  const result = db
    .prepare(
      `INSERT INTO figures (
        slug, title, display_name, subtitle, era, section, category, summary,
        markdown_content, cover_image, youtube_url, instagram_url, tiktok_url, facebook_url, short_code, references_json, references_count,
        reading_time, status, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.slug,
      input.title || parsed.title,
      input.displayName || parsed.displayName,
      input.subtitle ?? parsed.subtitle,
      input.era || "",
      normalizeSectionKey(input.section),
      input.category || parsed.category,
      input.summary || parsed.summary,
      input.markdownContent,
      input.coverImage ?? null,
      (input.youtubeUrl || "").trim(),
      (input.instagramUrl || "").trim(),
      (input.tiktokUrl || "").trim(),
      (input.facebookUrl || "").trim(),
      (input.shortCode || "").trim().toLowerCase(),
      JSON.stringify(parsed.references),
      parsed.references.length,
      parsed.readingTime,
      input.status,
      input.featured ? 1 : 0
    );

  const created = getFigureById(Number(result.lastInsertRowid));
  if (!created) throw new Error("Failed to load created figure");
  invalidateSlugCache(created.slug);
  return created;
}

export function updateFigure(
  id: number,
  input: Partial<UpsertFigureInput>
): FigureDetail | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM figures WHERE id = ?")
    .get(id) as unknown as FigureRecord | undefined;
  if (!existing) return null;

  const markdownContent = input.markdownContent ?? existing.markdown_content;
  const parsed = parseReportMarkdown(markdownContent);
  const newSlug = input.slug ?? existing.slug;

  if (newSlug !== existing.slug) {
    const oldDir = getFigureUploadDir(existing.slug);
    const newDir = getFigureUploadDir(newSlug);
    if (fs.existsSync(oldDir) && !fs.existsSync(newDir)) {
      fs.renameSync(oldDir, newDir);
    }
  }

  db.prepare(
    `UPDATE figures SET
      slug = ?,
      title = ?,
      display_name = ?,
      subtitle = ?,
      era = ?,
      section = ?,
      category = ?,
      summary = ?,
      markdown_content = ?,
      cover_image = ?,
      youtube_url = ?,
      instagram_url = ?,
      tiktok_url = ?,
      facebook_url = ?,
      short_code = ?,
      references_json = ?,
      references_count = ?,
      reading_time = ?,
      status = ?,
      featured = ?,
      updated_at = datetime('now')
    WHERE id = ?`
  ).run(
    newSlug,
    input.title ?? existing.title,
    input.displayName ?? existing.display_name,
    input.subtitle ?? existing.subtitle,
    input.era ?? existing.era,
    input.section !== undefined
      ? normalizeSectionKey(input.section)
      : normalizeSectionKey(existing.section),
    input.category ?? existing.category,
    input.summary ?? existing.summary,
    markdownContent,
    input.coverImage !== undefined ? input.coverImage : existing.cover_image,
    input.youtubeUrl !== undefined
      ? input.youtubeUrl.trim()
      : existing.youtube_url || "",
    input.instagramUrl !== undefined
      ? input.instagramUrl.trim()
      : existing.instagram_url || "",
    input.tiktokUrl !== undefined
      ? input.tiktokUrl.trim()
      : existing.tiktok_url || "",
    input.facebookUrl !== undefined
      ? input.facebookUrl.trim()
      : existing.facebook_url || "",
    input.shortCode !== undefined
      ? input.shortCode.trim().toLowerCase()
      : existing.short_code || "",
    JSON.stringify(parsed.references),
    parsed.references.length,
    parsed.readingTime,
    input.status ?? existing.status,
    input.featured !== undefined ? (input.featured ? 1 : 0) : existing.featured,
    id
  );

  invalidateSlugCache(existing.slug);
  invalidateSlugCache(newSlug);
  return getFigureById(id);
}

export function deleteFigure(id: number): boolean {
  const db = getDb();
  const existing = db
    .prepare("SELECT slug FROM figures WHERE id = ?")
    .get(id) as { slug: string } | undefined;
  if (!existing) return false;

  db.prepare("DELETE FROM figures WHERE id = ?").run(id);
  invalidateSlugCache(existing.slug);

  const dir = getFigureUploadDir(existing.slug);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return true;
}
