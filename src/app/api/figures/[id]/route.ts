import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  deleteFigure,
  getFigureById,
  getFigureBySlug,
  getFigureUploadDir,
  saveUploadedReferenceImage,
  updateFigure,
} from "@/lib/db";
import { warmFigureImageCache } from "@/lib/image-optimizer";
import { slugify } from "@/lib/markdown-parser";
import { normalizeSectionKey, type SectionKey } from "@/lib/sections";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const isAdmin = await isAdminAuthenticated();

  const numericId = Number(id);
  const figure =
    Number.isInteger(numericId) && String(numericId) === id
      ? getFigureById(numericId)
      : getFigureBySlug(decodeURIComponent(id), isAdmin);

  if (!figure) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  if (figure.status === "draft" && !isAdmin) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  return NextResponse.json({ figure });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }

  const existing = getFigureById(numericId);
  if (!existing) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as {
        status?: "published" | "draft";
        featured?: boolean;
        title?: string;
        displayName?: string;
        subtitle?: string;
        era?: string;
        section?: SectionKey;
        category?: string;
        summary?: string;
        slug?: string;
        youtubeUrl?: string;
        instagramUrl?: string;
        tiktokUrl?: string;
        facebookUrl?: string;
        shortCode?: string;
        markdownContent?: string;
      };
      const updated = updateFigure(numericId, {
        ...body,
        section: body.section ? normalizeSectionKey(body.section) : undefined,
        slug: body.slug ? slugify(body.slug) : undefined,
      });
      revalidatePath("/", "layout");
      return NextResponse.json({ figure: updated });
    }

    const formData = await req.formData();
    const newSlugRaw = formData.get("slug");
    const newSlug = newSlugRaw ? slugify(String(newSlugRaw)) : existing.slug;

    let markdownContent = formData.has("markdownContent")
      ? String(formData.get("markdownContent") || "")
      : existing.markdownContent;

    const mdFile = formData.get("markdownFile");
    if (mdFile instanceof File && mdFile.size > 0) {
      markdownContent = await mdFile.text();
    }

    // First update slug if needed so upload dir moves cleanly
    const tempUpdated = updateFigure(numericId, {
      slug: newSlug,
      title: formData.has("title") ? String(formData.get("title")) : undefined,
      displayName: formData.has("displayName")
        ? String(formData.get("displayName"))
        : undefined,
      subtitle: formData.has("subtitle")
        ? String(formData.get("subtitle"))
        : undefined,
      era: formData.has("era") ? String(formData.get("era")) : undefined,
      section: formData.has("section")
        ? normalizeSectionKey(String(formData.get("section")))
        : undefined,
      category: formData.has("category")
        ? String(formData.get("category"))
        : undefined,
      summary: formData.has("summary")
        ? String(formData.get("summary"))
        : undefined,
      youtubeUrl: formData.has("youtubeUrl")
        ? String(formData.get("youtubeUrl"))
        : undefined,
      instagramUrl: formData.has("instagramUrl")
        ? String(formData.get("instagramUrl"))
        : undefined,
      tiktokUrl: formData.has("tiktokUrl")
        ? String(formData.get("tiktokUrl"))
        : undefined,
      facebookUrl: formData.has("facebookUrl")
        ? String(formData.get("facebookUrl"))
        : undefined,
      shortCode: formData.has("shortCode")
        ? String(formData.get("shortCode"))
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "")
        : undefined,
      markdownContent,
      status: formData.has("status")
        ? String(formData.get("status")) === "draft"
          ? "draft"
          : "published"
        : undefined,
      featured: formData.has("featured")
        ? formData.get("featured") === "true"
        : undefined,
    });

    if (!tempUpdated) {
      return NextResponse.json({ error: "فشل التحديث" }, { status: 500 });
    }

    const targetDir = getFigureUploadDir(tempUpdated.slug);
    fs.mkdirSync(targetDir, { recursive: true });

    let coverImageUpdate: string | null | undefined = undefined;
    if (formData.get("removeCover") === "true") {
      coverImageUpdate = null;
    }
    const coverFile = formData.get("coverImage");
    if (coverFile instanceof File && coverFile.size > 0) {
      const ext = path.extname(coverFile.name).toLowerCase() || ".jpg";
      const coverName = `cover${ext}`;
      const buf = Buffer.from(await coverFile.arrayBuffer());
      fs.writeFileSync(path.join(targetDir, coverName), buf);
      coverImageUpdate = coverName;
    }

    const imageFiles = formData.getAll("images");
    for (const item of imageFiles) {
      if (item instanceof File && item.size > 0) {
        await saveUploadedReferenceImage(
          targetDir,
          item,
          tempUpdated.references
        );
      }
    }

    const finalFigure =
      coverImageUpdate !== undefined
        ? updateFigure(numericId, { coverImage: coverImageUpdate })
        : getFigureById(numericId);

    void warmFigureImageCache(targetDir);
    revalidatePath("/", "layout");

    return NextResponse.json({ figure: finalFigure });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "خطأ في التحديث";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ error: "معرّف غير صالح" }, { status: 400 });
  }
  const ok = deleteFigure(numericId);
  if (!ok) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
