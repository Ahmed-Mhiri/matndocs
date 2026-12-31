import type { ReferenceItem } from "./types";

export const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif)$/i;

export function isImageFilename(filename: string): boolean {
  return IMAGE_EXT_REGEX.test(filename.trim());
}

export function getBaseName(filename: string): string {
  const normalized = filename.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/");
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

export function stripExtension(filename: string): string {
  const base = getBaseName(filename);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

export function normalizeImageExtension(filename: string): string {
  const base = getBaseName(filename);
  const match = base.match(/\.(jpe?g|png|webp|gif)$/i);
  if (!match) return ".jpg";
  const ext = match[1].toLowerCase();
  return ext === "jpeg" ? ".jpg" : `.${ext}`;
}

/**
 * Extracts a 1-based reference number from common image filenames:
 * - "1.jpg", "01.png", "[12].webp" -> 1, 1, 12
 * - "ref_01.jpg", "ref-06.png", "ref03.jpg" -> 1, 6, 3
 * - "ref_06_g1_الإصابة_في_تمييز_الصحابة_n495.jpg" -> 6
 * - "doc_04.jpg", "img-09.png", "page_12.jpg", "وثيقة_05.jpg" -> 4, 9, 12, 5
 * - "01_book_scan.jpg", "12-tabari.png" -> 1, 12
 * - "almughira_ref_09_g1.jpg" -> 9
 */
export function extractRefNumberFromFilename(filename: string): number | null {
  const stem = stripExtension(filename).trim();
  if (!stem) return null;

  // Never treat cover images as numbered references
  if (/^cover(?:$|[_\-\s.])/i.test(stem)) return null;

  // 1. Pure number with optional leading zeros or brackets: "1", "01", "[12]"
  const pureMatch = stem.match(/^\[?\s*0*(\d{1,4})\s*\]?$/);
  if (pureMatch) {
    const n = parseInt(pureMatch[1], 10);
    return n >= 1 ? n : null;
  }

  // 2. Explicit reference prefix: ref_01, ref_06_g1_..., doc-04, img_2, page 5, وثيقة_3
  const prefixMatch = stem.match(
    /^(?:ref(?:erence)?|doc(?:ument)?|img|image|pic|page|p|fig|src|source|وثيقة|صورة|مرجع|صفحة)[_\-\s.#]*0*(\d{1,4})(?:$|[^0-9])/iu
  );
  if (prefixMatch) {
    const n = parseInt(prefixMatch[1], 10);
    return n >= 1 ? n : null;
  }

  // 3. Embedded ref tag anywhere in the name: "almughira_ref_06_g1"
  const embeddedRefMatch = stem.match(
    /(?:^|[_\-\s.])ref(?:erence)?[_\-\s.#]*0*(\d{1,4})(?:$|[^0-9])/iu
  );
  if (embeddedRefMatch) {
    const n = parseInt(embeddedRefMatch[1], 10);
    return n >= 1 ? n : null;
  }

  // 4. Leading 1-3 digit number followed by a separator: "01_book.jpg", "12-tabari.png", "[5] scan.jpg"
  const leadingMatch = stem.match(/^\[?0*(\d{1,3})\]?[_\-\s.].+/u);
  if (leadingMatch) {
    const n = parseInt(leadingMatch[1], 10);
    return n >= 1 ? n : null;
  }

  return null;
}

/**
 * Returns the clean canonical storage filename for a matched reference number,
 * preserving the uploaded image's actual format extension (e.g. ref_01_...jpg -> 1.jpg).
 */
export function canonicalRefFilename(
  refNumber: number,
  originalFilename: string
): string {
  return `${refNumber}${normalizeImageExtension(originalFilename)}`;
}

export interface SmartMatchResult {
  ref: ReferenceItem;
  matchType: "exact" | "stem" | "smart";
  targetFilename: string;
}

/**
 * Matches an uploaded image filename against the parsed Markdown references.
 * Priority:
 *  1) Exact filename match (case-insensitive)
 *  2) Same basename ignoring extension (e.g. 12.png for 12.jpg)
 *  3) Smart reference number extraction (e.g. ref_01_...jpg -> [1] -> 1.jpg)
 */
export function matchFilenameToReference(
  filename: string,
  references: ReferenceItem[]
): SmartMatchResult | null {
  const base = getBaseName(filename);
  const lower = base.toLowerCase();
  const stemLower = stripExtension(base).toLowerCase();

  // 1. Exact filename match
  for (const ref of references) {
    if (ref.filename.toLowerCase() === lower) {
      return {
        ref,
        matchType: "exact",
        targetFilename: ref.filename,
      };
    }
  }

  // 2. Same stem with different image extension (e.g. 12.png when table says 12.jpg)
  for (const ref of references) {
    if (stripExtension(ref.filename).toLowerCase() === stemLower) {
      return {
        ref,
        matchType: "stem",
        targetFilename: `${stripExtension(ref.filename)}${normalizeImageExtension(base)}`,
      };
    }
  }

  // 3. Smart ref number match (ref_01 -> 1.jpg, ref_06_g1_...jpg -> 6.jpg, etc.)
  const extracted = extractRefNumberFromFilename(base);
  if (extracted !== null) {
    const ref = references.find((r) => r.refNumber === extracted);
    if (ref) {
      return {
        ref,
        matchType: "smart",
        targetFilename: canonicalRefFilename(ref.refNumber, base),
      };
    }
  }

  return null;
}

export interface UploadedFilesIndex<T extends { name: string }> {
  byExact: Map<string, T>;
  byStem: Map<string, T>;
  byRefNumber: Map<number, T>;
  all: T[];
}

/**
 * Builds an O(1) lookup index for all uploaded image files in a figure directory.
 * Avoids O(R * F) linear scans and repeated regex parsing on every request.
 */
export function buildUploadedFilesIndex<T extends { name: string }>(
  files: Iterable<T>
): UploadedFilesIndex<T> {
  const byExact = new Map<string, T>();
  const byStem = new Map<string, T>();
  const byRefNumber = new Map<number, T>();
  const all: T[] = [];

  for (const meta of files) {
    all.push(meta);
    const lower = meta.name.toLowerCase();
    byExact.set(lower, meta);

    const stem = stripExtension(meta.name).toLowerCase();
    if (!byStem.has(stem)) {
      byStem.set(stem, meta);
    }

    const refNum = extractRefNumberFromFilename(meta.name);
    if (refNum !== null && !byRefNumber.has(refNum)) {
      byRefNumber.set(refNum, meta);
    }
  }

  return { byExact, byStem, byRefNumber, all };
}

/**
 * O(1) lookup using a pre-built UploadedFilesIndex.
 */
export function findUploadedFileInIndex<T extends { name: string }>(
  ref: ReferenceItem,
  index: UploadedFilesIndex<T>
): T | undefined {
  const exact = index.byExact.get(ref.filename.toLowerCase());
  if (exact) return exact;

  const expectedStem = stripExtension(ref.filename).toLowerCase();
  const byStem =
    index.byStem.get(expectedStem) ?? index.byStem.get(String(ref.refNumber));
  if (byStem) return byStem;

  return index.byRefNumber.get(ref.refNumber);
}

/**
 * Server-side lookup: finds the best uploaded file on disk for a given ReferenceItem.
 * Supports exact filename, extension-insensitive stem match, and smart ref_01... fallback.
 */
export function findUploadedFileForRef<T extends { name: string }>(
  ref: ReferenceItem,
  filesMap: Map<string, T>
): T | undefined {
  // 1. Exact match
  const exact = filesMap.get(ref.filename.toLowerCase());
  if (exact) return exact;

  // 2. Extension-insensitive stem match (e.g. 12.png when ref.filename is 12.jpg)
  const expectedStem = stripExtension(ref.filename).toLowerCase();
  const refNumStr = String(ref.refNumber);
  for (const meta of filesMap.values()) {
    const metaStem = stripExtension(meta.name).toLowerCase();
    if (metaStem === expectedStem || metaStem === refNumStr) {
      return meta;
    }
  }

  // 3. Smart number match (e.g. ref_06_g1_...jpg on disk)
  for (const meta of filesMap.values()) {
    if (extractRefNumberFromFilename(meta.name) === ref.refNumber) {
      return meta;
    }
  }

  return undefined;
}
