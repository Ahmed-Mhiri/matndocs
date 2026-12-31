import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export type ImageVariant = "thumb" | "mob" | "view" | "orig";

const VARIANT_CONFIG: Record<
  Exclude<ImageVariant, "orig">,
  { width: number; quality: number; sharpen?: boolean }
> = {
  thumb: { width: 360, quality: 70 },
  mob: { width: 960, quality: 78, sharpen: true },
  view: { width: 1600, quality: 82, sharpen: true },
};

const inFlight = new Map<string, Promise<string>>();

export function getCacheDir(figureDir: string): string {
  return path.join(figureDir, ".cache");
}

export interface OptimizedImageResult {
  filePath: string;
  contentType: string;
  size: number;
  mtimeMs: number;
}

export async function getOptimizedImagePath(
  figureDir: string,
  filename: string,
  variant: ImageVariant
): Promise<OptimizedImageResult> {
  const origPath = path.join(figureDir, filename);
  const ext = path.extname(filename).toLowerCase();

  if (variant === "orig" || ext === ".svg" || ext === ".gif") {
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".svg": "image/svg+xml",
    };
    const origStat = await fsp.stat(origPath);
    return {
      filePath: origPath,
      contentType: mimeMap[ext] || "application/octet-stream",
      size: origStat.size,
      mtimeMs: origStat.mtimeMs,
    };
  }

  const cacheDir = getCacheDir(figureDir);
  const cachedPath = path.join(cacheDir, `${filename}.${variant}.webp`);

  const [origStat, cacheStat] = await Promise.all([
    fsp.stat(origPath),
    fsp.stat(cachedPath).catch(() => null),
  ]);

  if (cacheStat && cacheStat.mtimeMs >= origStat.mtimeMs && cacheStat.size > 0) {
    return {
      filePath: cachedPath,
      contentType: "image/webp",
      size: cacheStat.size,
      mtimeMs: cacheStat.mtimeMs,
    };
  }

  // Deduplicate concurrent generation of the same image+variant
  const key = `${cachedPath}`;
  let job = inFlight.get(key);
  if (!job) {
    job = (async () => {
      await fsp.mkdir(cacheDir, { recursive: true });
      const cfg = VARIANT_CONFIG[variant];
      const tempPath = `${cachedPath}.${process.pid}.${Date.now()}.tmp`;

      let pipeline = sharp(origPath, { failOn: "none" })
        .rotate()
        .resize({
          width: cfg.width,
          withoutEnlargement: true,
          fit: "inside",
        });

      if (cfg.sharpen) {
        pipeline = pipeline.sharpen({ sigma: 0.45 });
      }

      await pipeline
        .webp({ quality: cfg.quality, effort: 4 })
        .toFile(tempPath);

      await fsp.rename(tempPath, cachedPath).catch(async () => {
        await fsp.copyFile(tempPath, cachedPath);
        await fsp.unlink(tempPath).catch(() => {});
      });

      return cachedPath;
    })().finally(() => {
      inFlight.delete(key);
    });
    inFlight.set(key, job);
  }

  const resolved = await job;
  const resolvedStat = await fsp.stat(resolved);
  return {
    filePath: resolved,
    contentType: "image/webp",
    size: resolvedStat.size,
    mtimeMs: resolvedStat.mtimeMs,
  };
}

export async function warmFigureImageCache(figureDir: string): Promise<void> {
  if (!fs.existsSync(figureDir)) return;
  const entries = await fsp.readdir(figureDir);
  const images = entries.filter((f) => /\.(jpe?g|png|webp)$/i.test(f));

  // Process in small batches of 4 so CPU stays responsive
  const concurrency = 4;
  for (let i = 0; i < images.length; i += concurrency) {
    const batch = images.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (file) => {
        try {
          await getOptimizedImagePath(figureDir, file, "thumb");
          await getOptimizedImagePath(figureDir, file, "mob");
          await getOptimizedImagePath(figureDir, file, "view");
        } catch {
          // skip corrupt image
        }
      })
    );
  }
}

export async function purgeCachedVariants(
  figureDir: string,
  filename: string
): Promise<void> {
  const cacheDir = getCacheDir(figureDir);
  for (const variant of ["thumb", "mob", "view"] as const) {
    const p = path.join(cacheDir, `${filename}.${variant}.webp`);
    await fsp.unlink(p).catch(() => {});
  }
}
