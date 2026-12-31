import fsp from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getFigureUploadDir } from "@/lib/db";
import {
  getOptimizedImagePath,
  type ImageVariant,
} from "@/lib/image-optimizer";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string; filename: string }> }
) {
  const { slug, filename } = await context.params;
  const { searchParams } = new URL(req.url);
  const rawVariant = searchParams.get("v");
  const variant: ImageVariant =
    rawVariant === "thumb" ||
    rawVariant === "mob" ||
    rawVariant === "view" ||
    rawVariant === "orig"
      ? rawVariant
      : "view";

  const safeName = path.basename(decodeURIComponent(filename));
  const dir = getFigureUploadDir(decodeURIComponent(slug));
  const origPath = path.join(dir, safeName);

  if (!origPath.startsWith(dir)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const { filePath, contentType, size, mtimeMs } =
      await getOptimizedImagePath(dir, safeName, variant);
    const etag = `W/"${variant}-${size}-${Math.trunc(mtimeMs)}"`;
    const cacheControl = searchParams.has("t")
      ? "public, max-age=31536000, immutable"
      : "public, max-age=86400, stale-while-revalidate=604800";

    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": cacheControl,
        },
      });
    }

    const buffer = await fsp.readFile(filePath);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        ETag: etag,
        "Cache-Control": cacheControl,
      },
    });
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("Media serve error:", err);
    return NextResponse.json(
      { error: "Failed to process image" },
      { status: 500 }
    );
  }
}
