import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createFigure,
  getFigureUploadDir,
  listFigures,
  saveUploadedReferenceImage,
} from "@/lib/db";
import { warmFigureImageCache } from "@/lib/image-optimizer";
import { parseReportMarkdown, slugify } from "@/lib/markdown-parser";
import { normalizeSectionKey } from "@/lib/sections";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q") || undefined;
  const rawSection = searchParams.get("section");
  const section = rawSection ? normalizeSectionKey(rawSection) : undefined;
  const wantsAll = searchParams.get("all") === "1";
  const isAdmin = wantsAll ? await isAdminAuthenticated() : false;

  const figures = listFigures({
    includeDrafts: isAdmin && wantsAll,
    query,
    section,
  });
  return NextResponse.json({ figures });
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  try {
    const formData = await req.formData();

    let markdownContent = String(formData.get("markdownContent") || "");
    const mdFile = formData.get("markdownFile");
    if (!markdownContent && mdFile instanceof File && mdFile.size > 0) {
      markdownContent = await mdFile.text();
    }

    if (!markdownContent.trim()) {
      return NextResponse.json(
        { error: "يرجى رفع ملف Markdown أو لصق محتوى التقرير" },
        { status: 400 }
      );
    }

    const parsed = parseReportMarkdown(markdownContent);
    const rawSlug = String(formData.get("slug") || parsed.slug).trim();
    const slug = slugify(rawSlug);
    const title = String(formData.get("title") || parsed.title).trim();
    const displayName = String(
      formData.get("displayName") || parsed.displayName
    ).trim();
    const subtitle = String(formData.get("subtitle") ?? parsed.subtitle).trim();
    const era = String(formData.get("era") || "").trim();
    const section = normalizeSectionKey(String(formData.get("section") || "figures"));
    const category = String(
      formData.get("category") || parsed.category || "دراسة تحقيقية"
    ).trim();
    const summary = String(formData.get("summary") || parsed.summary).trim();
    const youtubeUrl = String(formData.get("youtubeUrl") || "").trim();
    const instagramUrl = String(formData.get("instagramUrl") || "").trim();
    const tiktokUrl = String(formData.get("tiktokUrl") || "").trim();
    const facebookUrl = String(formData.get("facebookUrl") || "").trim();
    const shortCode = String(formData.get("shortCode") || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "");
    const status =
      String(formData.get("status") || "published") === "draft"
        ? "draft"
        : "published";
    const featured = formData.get("featured") === "true";

    const targetDir = getFigureUploadDir(slug);
    fs.mkdirSync(targetDir, { recursive: true });

    // Optional cover image
    let coverImage: string | null = null;
    const coverFile = formData.get("coverImage");
    if (coverFile instanceof File && coverFile.size > 0) {
      const ext = path.extname(coverFile.name).toLowerCase() || ".jpg";
      const coverName = `cover${ext}`;
      const buf = Buffer.from(await coverFile.arrayBuffer());
      fs.writeFileSync(path.join(targetDir, coverName), buf);
      coverImage = coverName;
    }

    // Bulk reference images (auto-normalized e.g. ref_01_...jpg -> 1.jpg)
    const imageFiles = formData.getAll("images");
    for (const item of imageFiles) {
      if (item instanceof File && item.size > 0) {
        await saveUploadedReferenceImage(targetDir, item, parsed.references);
      }
    }

    const figure = createFigure({
      slug,
      title,
      displayName,
      subtitle,
      era,
      section,
      category,
      summary,
      markdownContent,
      coverImage,
      youtubeUrl,
      instagramUrl,
      tiktokUrl,
      facebookUrl,
      shortCode,
      status,
      featured,
    });

    // Pre-generate optimized WebP thumbnails & viewer sizes in background
    void warmFigureImageCache(targetDir);
    revalidatePath("/", "layout");

    return NextResponse.json({ figure }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "خطأ غير متوقع";
    if (msg.includes("UNIQUE constraint failed: figures.slug")) {
      return NextResponse.json(
        { error: "الرابط المختصر (slug) مستخدم بالفعل لشخصية أخرى" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
