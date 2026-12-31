import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  getFigureById,
  getFigureUploadDir,
  invalidateSlugCache,
  saveUploadedReferenceImage,
} from "@/lib/db";
import {
  purgeCachedVariants,
  warmFigureImageCache,
} from "@/lib/image-optimizer";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const { id } = await context.params;
  const figure = getFigureById(Number(id));
  if (!figure) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }

  const formData = await req.formData();
  const targetDir = getFigureUploadDir(figure.slug);
  fs.mkdirSync(targetDir, { recursive: true });

  const customFilename = formData.get("targetFilename")
    ? String(formData.get("targetFilename"))
    : null;

  const files = formData.getAll("images");
  let uploaded = 0;

  for (const item of files) {
    if (item instanceof File && item.size > 0) {
      await saveUploadedReferenceImage(
        targetDir,
        item,
        figure.references,
        customFilename && files.length === 1 ? customFilename : null
      );
      uploaded++;
    }
  }

  void warmFigureImageCache(targetDir);
  invalidateSlugCache(figure.slug);
  revalidatePath("/", "layout");
  const updated = getFigureById(figure.id);
  return NextResponse.json({ uploaded, figure: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const { id } = await context.params;
  const figure = getFigureById(Number(id));
  if (!figure) {
    return NextResponse.json({ error: "غير موجود" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const filename = searchParams.get("filename");
  if (!filename) {
    return NextResponse.json({ error: "اسم الملف مطلوب" }, { status: 400 });
  }

  const safeName = path.basename(filename);
  const dir = getFigureUploadDir(figure.slug);
  const fullPath = path.join(dir, safeName);
  if (fullPath.startsWith(dir) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
    await purgeCachedVariants(dir, safeName);
    invalidateSlugCache(figure.slug);
    revalidatePath("/", "layout");
  }

  const updated = getFigureById(figure.id);
  return NextResponse.json({ figure: updated });
}
