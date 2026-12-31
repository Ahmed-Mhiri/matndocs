"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  canonicalRefFilename,
  extractRefNumberFromFilename,
  isImageFilename,
  matchFilenameToReference,
} from "@/lib/image-matcher";
import { parseReportMarkdown, slugify } from "@/lib/markdown-parser";
import { SECTIONS, type SectionKey } from "@/lib/sections";
import type { FigureDetail, ReferenceItem } from "@/lib/types";

interface AdminFigureEditorProps {
  mode: "create" | "edit";
  initialFigure?: FigureDetail;
}

interface QueuedRefImage {
  refNumber: number;
  file: File;
  targetFilename: string;
  originalName: string;
  previewUrl: string;
  matchType: "exact" | "stem" | "smart" | "manual";
}

interface UnmatchedImage {
  id: string;
  file: File;
  originalName: string;
  previewUrl: string;
  detectedNumber: number | null;
}

type RefFilter = "all" | "missing" | "matched" | "queued";

export function AdminFigureEditor({
  mode,
  initialFigure,
}: AdminFigureEditorProps) {
  const router = useRouter();

  const [markdownContent, setMarkdownContent] = useState(
    initialFigure?.markdownContent || ""
  );
  const [title, setTitle] = useState(initialFigure?.title || "");
  const [displayName, setDisplayName] = useState(
    initialFigure?.displayName || ""
  );
  const [subtitle, setSubtitle] = useState(initialFigure?.subtitle || "");
  const [slug, setSlug] = useState(initialFigure?.slug || "");
  const [era, setEra] = useState(initialFigure?.era || "");
  const [section, setSection] = useState<SectionKey>(
    initialFigure?.section || "figures"
  );
  const [category, setCategory] = useState(
    initialFigure?.category || "دراسة تحقيقية"
  );
  const [youtubeUrl, setYoutubeUrl] = useState(initialFigure?.youtubeUrl || "");
  const [instagramUrl, setInstagramUrl] = useState(
    initialFigure?.instagramUrl || ""
  );
  const [tiktokUrl, setTiktokUrl] = useState(initialFigure?.tiktokUrl || "");
  const [facebookUrl, setFacebookUrl] = useState(
    initialFigure?.facebookUrl || ""
  );
  const [shortCode, setShortCode] = useState(initialFigure?.shortCode || "");
  const [summary, setSummary] = useState(initialFigure?.summary || "");
  const [status, setStatus] = useState<"published" | "draft">(
    initialFigure?.status || "published"
  );
  const [featured, setFeatured] = useState(initialFigure?.featured || false);

  // Cover photo state
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(
    initialFigure?.coverImage || null
  );
  const [removeCover, setRemoveCover] = useState(false);

  // Queued document images keyed by reference number (1, 2, 3...)
  const [queuedByRef, setQueuedByRef] = useState<Map<number, QueuedRefImage>>(
    () => new Map()
  );
  // Any dropped images that couldn't be matched automatically so user can assign them clearly
  const [unmatchedImages, setUnmatchedImages] = useState<UnmatchedImage[]>([]);

  // Existing images already saved on server (in edit mode — use fast WebP thumbs)
  const [existingByRef, setExistingByRef] = useState<
    Map<number, { url: string; filename: string }>
  >(() => {
    const m = new Map<number, { url: string; filename: string }>();
    if (initialFigure) {
      for (const r of initialFigure.references) {
        if (r.exists && (r.thumbUrl || r.imageUrl)) {
          m.set(r.refNumber, {
            url: r.thumbUrl || r.imageUrl!,
            filename: r.filename,
          });
        }
      }
    }
    return m;
  });

  // UI & Loader states
  const [showRawEditor, setShowRawEditor] = useState(mode === "edit");
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [importingState, setImportingState] = useState<{
    active: boolean;
    total: number;
  }>({ active: false, total: 0 });
  const [lastImportSummary, setLastImportSummary] = useState<{
    matched: number;
    smartRenamed: number;
    unmatched: number;
  } | null>(null);
  const [isBulkDragOver, setIsBulkDragOver] = useState(false);
  const [dragOverRefNum, setDragOverRefNum] = useState<number | null>(null);
  const [refFilter, setRefFilter] = useState<RefFilter>("all");
  const [refSearch, setRefSearch] = useState("");
  const [error, setError] = useState("");
  const [mdFileName, setMdFileName] = useState("");

  const mdInputRef = useRef<HTMLInputElement>(null);
  const bulkImagesInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(
    () => (markdownContent.trim() ? parseReportMarkdown(markdownContent) : null),
    [markdownContent]
  );

  const handleMarkdownFileSelect = async (file: File) => {
    const text = await file.text();
    setMdFileName(file.name);
    setMarkdownContent(text);
    const p = parseReportMarkdown(text);
    setTitle(p.title);
    setDisplayName(p.displayName);
    setSubtitle(p.subtitle);
    if (mode === "create" || !slug) {
      setSlug(p.slug);
    }
    setCategory(p.category || "دراسة تحقيقية");
    setSummary(p.summary);

    // Re-evaluate any previously unmatched images against the newly loaded references
    if (unmatchedImages.length > 0 && p.references.length > 0) {
      const stillUnmatched: UnmatchedImage[] = [];
      const newlyMatched: QueuedRefImage[] = [];
      for (const item of unmatchedImages) {
        const m = matchFilenameToReference(item.originalName, p.references);
        if (m) {
          const renamedFile = new File([item.file], m.targetFilename, {
            type: item.file.type,
          });
          newlyMatched.push({
            refNumber: m.ref.refNumber,
            file: renamedFile,
            targetFilename: m.targetFilename,
            originalName: item.originalName,
            previewUrl: item.previewUrl,
            matchType: m.matchType,
          });
        } else {
          stillUnmatched.push(item);
        }
      }
      if (newlyMatched.length > 0) {
        setQueuedByRef((prev) => {
          const next = new Map(prev);
          for (const q of newlyMatched) next.set(q.refNumber, q);
          return next;
        });
        setUnmatchedImages(stillUnmatched);
      }
    }
  };

  const handleCoverSelect = (file: File) => {
    setCoverFile(file);
    setRemoveCover(false);
    setCoverPreview(URL.createObjectURL(file));
  };

  const addBulkImages = async (filesInput: FileList | File[]) => {
    const imageFiles = Array.from(filesInput).filter((f) =>
      isImageFilename(f.name)
    );
    if (imageFiles.length === 0) return;

    setImportingState({ active: true, total: imageFiles.length });
    // Yield a frame so the prominent import loader renders immediately
    await new Promise((r) => setTimeout(r, 40));

    const refs: ReferenceItem[] = parsed?.references || [];
    let matchedCount = 0;
    let smartRenamedCount = 0;
    const newUnmatched: UnmatchedImage[] = [];
    const newMatched: QueuedRefImage[] = [];

    for (const file of imageFiles) {
      const previewUrl = URL.createObjectURL(file);

      if (refs.length > 0) {
        const m = matchFilenameToReference(file.name, refs);
        if (m) {
          const renamedFile = new File([file], m.targetFilename, {
            type: file.type,
          });
          newMatched.push({
            refNumber: m.ref.refNumber,
            file: renamedFile,
            targetFilename: m.targetFilename,
            originalName: file.name,
            previewUrl,
            matchType: m.matchType,
          });
          matchedCount++;
          if (file.name.toLowerCase() !== m.targetFilename.toLowerCase()) {
            smartRenamedCount++;
          }
          continue;
        }
      } else {
        // User dropped images BEFORE uploading the .md report — still extract ref number smartly!
        const extracted = extractRefNumberFromFilename(file.name);
        if (extracted !== null) {
          const targetFilename = canonicalRefFilename(extracted, file.name);
          const renamedFile = new File([file], targetFilename, {
            type: file.type,
          });
          newMatched.push({
            refNumber: extracted,
            file: renamedFile,
            targetFilename,
            originalName: file.name,
            previewUrl,
            matchType:
              file.name.toLowerCase() === targetFilename.toLowerCase()
                ? "exact"
                : "smart",
          });
          matchedCount++;
          if (file.name.toLowerCase() !== targetFilename.toLowerCase()) {
            smartRenamedCount++;
          }
          continue;
        }
      }

      newUnmatched.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        originalName: file.name,
        previewUrl,
        detectedNumber: extractRefNumberFromFilename(file.name),
      });
    }

    setQueuedByRef((prev) => {
      const next = new Map(prev);
      for (const item of newMatched) {
        next.set(item.refNumber, item);
      }
      return next;
    });

    if (newUnmatched.length > 0) {
      setUnmatchedImages((prev) => [...prev, ...newUnmatched]);
    }

    setLastImportSummary({
      matched: matchedCount,
      smartRenamed: smartRenamedCount,
      unmatched: newUnmatched.length,
    });
    setImportingState({ active: false, total: 0 });
  };

  const assignFileToRef = (refNumber: number, file: File) => {
    const targetFilename = canonicalRefFilename(refNumber, file.name);
    const renamedFile = new File([file], targetFilename, { type: file.type });
    setQueuedByRef((prev) => {
      const next = new Map(prev);
      next.set(refNumber, {
        refNumber,
        file: renamedFile,
        targetFilename,
        originalName: file.name,
        previewUrl: URL.createObjectURL(renamedFile),
        matchType: "manual",
      });
      return next;
    });
  };

  const assignUnmatchedToRef = (unmatchedId: string, refNumber: number) => {
    const item = unmatchedImages.find((u) => u.id === unmatchedId);
    if (!item) return;
    const targetFilename = canonicalRefFilename(refNumber, item.originalName);
    const renamedFile = new File([item.file], targetFilename, {
      type: item.file.type,
    });
    setQueuedByRef((prev) => {
      const next = new Map(prev);
      next.set(refNumber, {
        refNumber,
        file: renamedFile,
        targetFilename,
        originalName: item.originalName,
        previewUrl: item.previewUrl,
        matchType: "manual",
      });
      return next;
    });
    setUnmatchedImages((prev) => prev.filter((u) => u.id !== unmatchedId));
  };

  const removeQueuedRefImage = (refNumber: number) => {
    setQueuedByRef((prev) => {
      const next = new Map(prev);
      next.delete(refNumber);
      return next;
    });
  };

  const removeUnmatchedImage = (id: string) => {
    setUnmatchedImages((prev) => prev.filter((u) => u.id !== id));
  };

  const clearAllQueued = () => {
    setQueuedByRef(new Map());
    setUnmatchedImages([]);
    setLastImportSummary(null);
  };

  const deleteServerImage = async (refNumber: number, filename: string) => {
    if (!initialFigure) return;
    const res = await fetch(
      `/api/figures/${initialFigure.id}/images?filename=${encodeURIComponent(
        filename
      )}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setExistingByRef((prev) => {
        const next = new Map(prev);
        next.delete(refNumber);
        return next;
      });
    }
  };

  const matchStats = useMemo(() => {
    const refs = parsed?.references || [];
    let matched = 0;
    let queuedForRefs = 0;
    for (const r of refs) {
      const hasQueued = queuedByRef.has(r.refNumber);
      const hasExisting = existingByRef.has(r.refNumber);
      if (hasQueued) queuedForRefs++;
      if (hasQueued || hasExisting) matched++;
    }
    const missing = Math.max(0, refs.length - matched);
    const percent =
      refs.length > 0 ? Math.round((matched / refs.length) * 100) : 0;
    return {
      total: refs.length,
      matched,
      missing,
      queuedForRefs,
      percent,
    };
  }, [parsed, queuedByRef, existingByRef]);

  const filteredRefs = useMemo(() => {
    const refs = parsed?.references || [];
    const q = refSearch.trim().toLowerCase();
    return refs.filter((ref) => {
      const isQueued = queuedByRef.has(ref.refNumber);
      const isExisting = existingByRef.has(ref.refNumber);
      const isMatched = isQueued || isExisting;

      if (refFilter === "missing" && isMatched) return false;
      if (refFilter === "matched" && !isMatched) return false;
      if (refFilter === "queued" && !isQueued) return false;

      if (!q) return true;
      return (
        String(ref.refNumber).includes(q) ||
        ref.bookTitle.toLowerCase().includes(q) ||
        ref.source.toLowerCase().includes(q) ||
        ref.topic.toLowerCase().includes(q)
      );
    });
  }, [parsed, queuedByRef, existingByRef, refFilter, refSearch]);

  const handleSubmit = async (submitStatus?: "published" | "draft") => {
    setError("");
    if (!markdownContent.trim()) {
      setError("يرجى رفع ملف التقرير (Markdown) أو كتابة المحتوى أولاً.");
      return;
    }

    const finalStatus = submitStatus || status;
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.set("markdownContent", markdownContent);
      fd.set("title", title.trim() || parsed?.title || "تقرير تاريخي");
      fd.set(
        "displayName",
        displayName.trim() || parsed?.displayName || "شخصية تاريخية"
      );
      fd.set("subtitle", subtitle.trim());
      fd.set("slug", slugify(slug.trim() || parsed?.slug || displayName));
      fd.set("era", era.trim());
      fd.set("section", section);
      fd.set("category", category.trim() || "دراسة تحقيقية");
      fd.set("youtubeUrl", youtubeUrl.trim());
      fd.set("instagramUrl", instagramUrl.trim());
      fd.set("tiktokUrl", tiktokUrl.trim());
      fd.set("facebookUrl", facebookUrl.trim());
      fd.set("shortCode", shortCode.trim().toLowerCase());
      fd.set("summary", summary.trim());
      fd.set("status", finalStatus);
      fd.set("featured", String(featured));

      if (coverFile) {
        fd.set("coverImage", coverFile);
      } else if (removeCover) {
        fd.set("removeCover", "true");
      }

      for (const item of queuedByRef.values()) {
        fd.append("images", item.file, item.targetFilename);
      }

      const url =
        mode === "create"
          ? "/api/figures"
          : `/api/figures/${initialFigure!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      setUploadProgress(5);
      const { ok, data } = await new Promise<{
        ok: boolean;
        data: { error?: string; figure?: FigureDetail };
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(method, url);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.min(92, Math.round((ev.loaded / ev.total) * 92));
            setUploadProgress(pct);
          }
        };
        xhr.onload = () => {
          setUploadProgress(100);
          try {
            const parsedJson = JSON.parse(xhr.responseText || "{}") as {
              error?: string;
              figure?: FigureDetail;
            };
            resolve({
              ok: xhr.status >= 200 && xhr.status < 300,
              data: parsedJson,
            });
          } catch {
            resolve({
              ok: false,
              data: { error: "استجابة غير صالحة من الخادم" },
            });
          }
        };
        xhr.onerror = () => reject(new Error("network"));
        xhr.send(fd);
      });

      if (!ok) {
        setError(data.error || "تعذّر حفظ التقرير");
        setSubmitting(false);
        setUploadProgress(0);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("حدث خطأ أثناء رفع الملفات. يرجى المحاولة مجدداً.");
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  return (
    <div className="min-h-dvh pb-24">
      {/* Prominent Centered Save & Upload Loader Overlay */}
      {submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 text-center"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--accent-gold)",
            }}
          >
            <div
              className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: "var(--accent-gold-soft)",
                color: "var(--accent-burgundy)",
              }}
            >
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <div>
              <h3 className="font-editorial text-xl font-bold">
                {uploadProgress < 92
                  ? "جارٍ رفع ملفات التقرير وصور الوثائق..."
                  : "جارٍ الحفظ وتوليد نسخ WebP السريعة..."}
              </h3>
              <p
                className="mt-1 text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                {queuedByRef.size > 0
                  ? `يتم الآن رفع ${queuedByRef.size} صورة وثيقة ومطابقتها مع التقرير`
                  : "يرجى الانتظار لحظات حتى يكتمل الحفظ"}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                <span style={{ color: "var(--ink-secondary)" }}>التقدّم</span>
                <span style={{ color: "var(--accent-burgundy)" }}>
                  {uploadProgress}%
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${uploadProgress}%`,
                    background:
                      "linear-gradient(to left, var(--accent-burgundy), var(--accent-gold))",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
          borderColor: "var(--border-warm)",
        }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 h-15">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:opacity-80"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor: "var(--border-warm)",
              }}
            >
              <ArrowRight className="w-4 h-4" />
            </Link>
            <h1 className="font-editorial text-lg sm:text-xl font-bold truncate">
              {mode === "create"
                ? "إضافة ملف تحقيقي جديد"
                : `تعديل: ${initialFigure?.displayName}`}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit("draft")}
              className="rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor: "var(--border-warm)",
              }}
            >
              حفظ كمسودة
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit("published")}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-burgundy)",
                color: "#FFFDF8",
              }}
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{submitting ? "جارٍ الحفظ..." : "حفظ ونشر"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {error && (
          <div className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {/* STEP 1: Upload .md report */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-warm)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className="text-xs font-bold"
                style={{ color: "var(--accent-gold)" }}
              >
                الخطوة ١
              </span>
              <h2 className="font-editorial text-xl font-bold">
                ملف الدراسة التوثيقية (Markdown .md)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowRawEditor((v) => !v)}
              className="text-xs font-semibold underline cursor-pointer"
              style={{ color: "var(--accent-burgundy)" }}
            >
              {showRawEditor
                ? "إخفاء محرر النص"
                : "تعديل أو لصق Markdown يدوياً"}
            </button>
          </div>

          <div
            onClick={() => mdInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) void handleMarkdownFileSelect(file);
            }}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors hover:border-[var(--accent-gold)]"
            style={{
              backgroundColor: "var(--bg-page)",
              borderColor: "var(--border-strong)",
            }}
          >
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleMarkdownFileSelect(f);
              }}
            />
            <FileText
              className="w-8 h-8 mb-2"
              style={{ color: "var(--accent-burgundy)" }}
            />
            <p className="text-sm font-bold">
              {mdFileName
                ? `تم تحميل: ${mdFileName}`
                : mode === "edit"
                ? "اضغط أو اسحب ملف .md جديد لتحديث نص التقرير"
                : "اضغط أو اسحب ملف التقرير (.md) هنا"}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
              يتم استخراج العنوان والملخص والمحاور وجدول الوثائق [1]–[N] تلقائياً
            </p>
          </div>

          {parsed && (
            <div
              className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-gold-soft)",
                color: "var(--ink-primary)",
              }}
            >
              <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
              <span>
                تم تحليل التقرير بنجاح: <strong>{parsed.toc.length}</strong>{" "}
                محاور رئيسية • <strong>{parsed.references.length}</strong> وثيقة
                في جدول المصادر • وقت قراءة تقديري{" "}
                <strong>{parsed.readingTime} دقيقة</strong>
              </span>
            </div>
          )}

          {showRawEditor && (
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                محتوى التقرير (Markdown)
              </label>
              <textarea
                rows={12}
                value={markdownContent}
                onChange={(e) => setMarkdownContent(e.target.value)}
                placeholder="الصق محتوى ملف التقرير التوثيقي هنا..."
                className="w-full rounded-xl border p-3.5 font-mono text-xs leading-relaxed outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>
          )}
        </section>

        {/* STEP 2: Metadata & Cover Photo */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-warm)",
          }}
        >
          <div>
            <span
              className="text-xs font-bold"
              style={{ color: "var(--accent-gold)" }}
            >
              الخطوة ٢
            </span>
            <h2 className="font-editorial text-xl font-bold">
              بيانات الملف والقسم والصورة البارزة
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                القسم الرئيسي في الموقع
              </label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value as SectionKey)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              >
                {SECTIONS.map((sec) => (
                  <option key={sec.key} value={sec.key}>
                    {sec.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                الاسم المختصر (للشخصية / الحدث / المعركة)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="مثال: المغيرة بن شعبة الثقفي"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                الرابط المختصر (Slug — بالإنجليزية أو العربية)
              </label>
              <input
                type="text"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="al-mughira-ibn-shuba-al-thaqafi"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                عنوان التقرير الكامل
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="المغيرة بن شعبة الثقفي: دراسة تحقيقية في السيرة والمواقف والمتون"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                العنوان الفرعي
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="قراءة نقدية مترابطة من داخل أمهات المصادر"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                الحقبة الزمنية (اختياري)
              </label>
              <input
                type="text"
                value={era}
                onChange={(e) => setEra(e.target.value)}
                placeholder="مثال: القرن الأول الهجري (23 ق.هـ – 50 هـ)"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                التصنيف الفرعي
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="دراسة تحقيقية"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                رابط حلقة يوتيوب (اختياري — يظهر مشغّل الفيديو في صفحة المصادر)
              </label>
              <input
                type="url"
                dir="ltr"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                رمز الرابط المختصر للفيديو (مثال: anas → /r/anas)
              </label>
              <input
                type="text"
                dir="ltr"
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="anas"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>

            <div className="md:col-span-2 rounded-2xl border p-3.5 space-y-2.5" style={{ borderColor: "var(--border-warm)", backgroundColor: "var(--bg-page)" }}>
              <p className="text-xs font-bold" style={{ color: "var(--accent-gold)" }}>
                روابط المقاطع القصيرة لهذا الملف (اختياري — Shorts / Reels)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    مقطع إنستغرام (Reel)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/reel/..."
                    className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-warm)",
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    مقطع تيك توك (TikTok)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={tiktokUrl}
                    onChange={(e) => setTiktokUrl(e.target.value)}
                    placeholder="https://tiktok.com/@.../video/..."
                    className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-warm)",
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    مقطع فيسبوك (Reel/Video)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder="https://facebook.com/reel/..."
                    className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-warm)",
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                ملخص البطاقة في الصفحة الرئيسية
              </label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-warm)",
                }}
              />
            </div>
          </div>

          {/* Cover Image Upload + Status */}
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t"
            style={{ borderColor: "var(--border-warm)" }}
          >
            <div>
              <label className="block text-xs font-semibold mb-2">
                صورة الغلاف / الشخصية (اختياري — يُعرض إطار مخطوطة أنيق عند
                تركها فارغة)
              </label>
              <div className="flex items-center gap-3">
                <div
                  className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  {coverPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverPreview}
                      alt="غلاف"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="w-6 h-6 opacity-40" />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleCoverSelect(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-warm)",
                    }}
                  >
                    اختيار صورة غلاف
                  </button>
                  {coverPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setCoverFile(null);
                        setCoverPreview(null);
                        setRemoveCover(true);
                      }}
                      className="rounded-xl border px-3 py-2 text-xs font-semibold text-red-600 cursor-pointer"
                      style={{ borderColor: "var(--border-warm)" }}
                    >
                      إزالة
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center gap-3">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === "published"}
                    onChange={() => setStatus("published")}
                  />
                  منشور فوراً للقرّاء
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === "draft"}
                    onChange={() => setStatus("draft")}
                  />
                  حفظ كمسودة
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                تثبيت الشخصية في مقدمة الصفحة الرئيسية (مميزة)
              </label>
            </div>
          </div>
        </section>

        {/* STEP 3: Smart Bulk Document Evidence Importer */}
        <section
          className="rounded-2xl border p-5 sm:p-6 space-y-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-warm)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span
                className="text-xs font-bold"
                style={{ color: "var(--accent-gold)" }}
              >
                الخطوة ٣ — الاستيراد الذكي للوثائق
              </span>
              <h2 className="font-editorial text-xl sm:text-2xl font-bold">
                صور الوثائق وصفحات الكتب المصوّرة
              </h2>
              <p
                className="text-xs sm:text-sm mt-1"
                style={{ color: "var(--ink-secondary)" }}
              >
                اسحب جميع صورك دفعة واحدة بأي تسمية رقمية — يتعرّف النظام تلقائياً على رقم الوثيقة ويحولها إلى اسم نظيف.
              </p>
            </div>

            {(queuedByRef.size > 0 || unmatchedImages.length > 0) && (
              <button
                type="button"
                onClick={clearAllQueued}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-500/10 cursor-pointer"
                style={{ borderColor: "var(--border-warm)" }}
              >
                <X className="w-3.5 h-3.5" />
                <span>مسح الصور المجهّزة ({queuedByRef.size + unmatchedImages.length})</span>
              </button>
            )}
          </div>

          {/* Crystal-Clear Auto-Naming Examples Guide */}
          <div
            className="rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            style={{
              backgroundColor: "var(--bg-page)",
              borderColor: "var(--border-warm)",
            }}
          >
            <div className="flex items-start gap-2.5">
              <Sparkles
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: "var(--accent-gold)" }}
              />
              <div className="space-y-1">
                <p className="font-bold" style={{ color: "var(--ink-primary)" }}>
                  الربط التلقائي الذكي للأسماء (بدون إعادة تسمية يدوية):
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    "ref_01.jpg",
                    "ref_06_g1_الكتاب.jpg",
                    "01.png",
                    "1.jpg",
                    "doc_03.webp",
                  ].map((sample) => (
                    <code
                      key={sample}
                      dir="ltr"
                      className="rounded-md border px-1.5 py-0.5 text-[11px] font-mono"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-warm)",
                        color: "var(--accent-burgundy)",
                      }}
                    >
                      {sample}
                    </code>
                  ))}
                  <ArrowLeft
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: "var(--accent-gold)" }}
                  />
                  <span className="font-bold text-green-700">
                    تُربط وتُحفظ تلقائياً كـ 1.jpg، 6.jpg...
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Big Live Match Progress Meter */}
          {matchStats.total > 0 && (
            <div
              className="rounded-2xl border p-4 space-y-3"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor:
                  matchStats.missing === 0
                    ? "rgba(22, 163, 74, 0.4)"
                    : "var(--border-strong)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1"
                    style={{
                      backgroundColor: "rgba(22, 163, 74, 0.14)",
                      color: "#15803d",
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      مطابقة: {matchStats.matched} / {matchStats.total}
                    </span>
                  </span>

                  {matchStats.missing > 0 && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1"
                      style={{
                        backgroundColor: "var(--accent-gold-soft)",
                        color: "var(--accent-burgundy)",
                      }}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>مفقودة: {matchStats.missing}</span>
                    </span>
                  )}

                  {unmatchedImages.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-3 py-1 text-orange-800">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>غير مرتبطة: {unmatchedImages.length}</span>
                    </span>
                  )}
                </div>

                <span
                  className="text-sm font-bold tabular-nums"
                  style={{
                    color:
                      matchStats.missing === 0
                        ? "#15803d"
                        : "var(--accent-burgundy)",
                  }}
                >
                  {matchStats.percent}% مكتمل
                </span>
              </div>

              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${matchStats.percent}%`,
                    backgroundColor:
                      matchStats.missing === 0
                        ? "#16a34a"
                        : "var(--accent-burgundy)",
                  }}
                />
              </div>
            </div>
          )}

          {/* Bulk Dropzone with Prominent Processing Loader */}
          <div
            onClick={() => !importingState.active && bulkImagesInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsBulkDragOver(true);
            }}
            onDragLeave={() => setIsBulkDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsBulkDragOver(false);
              if (e.dataTransfer.files?.length) {
                void addBulkImages(e.dataTransfer.files);
              }
            }}
            className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition-all"
            style={{
              backgroundColor: isBulkDragOver
                ? "var(--accent-gold-soft)"
                : "var(--bg-page)",
              borderColor: isBulkDragOver
                ? "var(--accent-burgundy)"
                : "var(--border-strong)",
            }}
          >
            <input
              ref={bulkImagesInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void addBulkImages(e.target.files);
                  e.target.value = "";
                }
              }}
            />

            {importingState.active ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2
                  className="w-9 h-9 animate-spin"
                  style={{ color: "var(--accent-burgundy)" }}
                />
                <p className="text-sm font-bold">
                  جارٍ تحليل ومطابقة {importingState.total} صورة ذكياً...
                </p>
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  استخراج أرقام الوثائق (مثل ref_01 ← 1) وتجهيز المعاينة
                </p>
              </div>
            ) : (
              <>
                <div
                  className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: "var(--accent-gold-soft)",
                    color: "var(--accent-burgundy)",
                  }}
                >
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm sm:text-base font-bold">
                  {isBulkDragOver
                    ? "أفلت الصور الآن للربط التلقائي الفوري!"
                    : "اسحب وأفلت كل صور الوثائق هنا (أو اضغط لتحديدها دفعة واحدة)"}
                </p>
                <p
                  className="mt-1.5 text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  يدعم JPG و PNG و WEBP • يمكنك أيضاً سحب صورة واحدة وإفلاتها مباشرةً فوق أي وثيقة في الجدول أدناه
                </p>
              </>
            )}
          </div>

          {/* Instant Import Feedback Banner */}
          {lastImportSummary && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-semibold"
              style={{
                backgroundColor:
                  lastImportSummary.unmatched > 0
                    ? "rgba(249, 115, 22, 0.1)"
                    : "rgba(22, 163, 74, 0.1)",
                borderColor:
                  lastImportSummary.unmatched > 0
                    ? "rgba(249, 115, 22, 0.4)"
                    : "rgba(22, 163, 74, 0.35)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
                <span>
                  نتيجة الاستيراد الأخير:{" "}
                  <strong>{lastImportSummary.matched}</strong> صورة طُوبقت بنجاح
                  {lastImportSummary.smartRenamed > 0 && (
                    <>
                      {" "}
                      (منها{" "}
                      <strong>{lastImportSummary.smartRenamed}</strong> حُوّلت
                      ذكياً إلى أرقام نظيفة مثل{" "}
                      <code dir="ltr">ref_01 → 1.jpg</code>)
                    </>
                  )}
                  {lastImportSummary.unmatched > 0 && (
                    <>
                      {" "}
                      •{" "}
                      <span className="text-orange-800">
                        {lastImportSummary.unmatched} صورة تحتاج ربطاً يدوياً
                        أدناه
                      </span>
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLastImportSummary(null)}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Unmatched Images Recovery Section (Zero Silent Failures!) */}
          {unmatchedImages.length > 0 && (
            <div className="rounded-2xl border border-orange-500/40 bg-orange-500/8 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0" />
                  <h3 className="text-xs sm:text-sm font-bold text-orange-900">
                    صور لم تُربط تلقائياً ({unmatchedImages.length}) — اختر رقم
                    الوثيقة لربطها فوراً
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {unmatchedImages.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border p-2.5"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-warm)",
                    }}
                  >
                    <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={item.originalName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p
                        dir="ltr"
                        className="text-[11px] font-mono font-semibold truncate text-right"
                        title={item.originalName}
                      >
                        {item.originalName}
                      </p>
                      <p className="text-[11px] text-orange-800">
                        {item.detectedNumber !== null
                          ? `الرقم ${item.detectedNumber} غير موجود في جدول هذا التقرير`
                          : "لم يُعثر على رقم وثيقة في اسم الملف"}
                      </p>
                      {parsed && parsed.references.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (num > 0) assignUnmatchedToRef(item.id, num);
                          }}
                          className="w-full rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none"
                          style={{
                            backgroundColor: "var(--bg-page)",
                            borderColor: "var(--border-strong)",
                          }}
                        >
                          <option value="" disabled>
                            — اربط هذه الصورة بوثيقة —
                          </option>
                          {parsed.references.map((r) => {
                            const taken =
                              queuedByRef.has(r.refNumber) ||
                              existingByRef.has(r.refNumber);
                            return (
                              <option key={r.refNumber} value={r.refNumber}>
                                [{r.refNumber}] {taken ? "✓" : "⚠ مفقودة —"}{" "}
                                {r.bookTitle.slice(0, 35)}
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeUnmatchedImage(item.id)}
                      className="p-1.5 text-red-600 cursor-pointer shrink-0"
                      title="إزالة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reference Matching Matrix with Filter Tabs & Per-Row Drop */}
          {parsed && parsed.references.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {/* Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: "all",
                        label: `الكل (${matchStats.total})`,
                      },
                      {
                        id: "missing",
                        label: `مفقودة (${matchStats.missing})`,
                      },
                      {
                        id: "matched",
                        label: `مطابقة (${matchStats.matched})`,
                      },
                      ...(matchStats.queuedForRefs > 0
                        ? [
                            {
                              id: "queued" as const,
                              label: `جاهزة للرفع (${matchStats.queuedForRefs})`,
                            },
                          ]
                        : []),
                    ] as { id: RefFilter; label: string }[]
                  ).map((tab) => {
                    const active = refFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRefFilter(tab.id)}
                        className="rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? "var(--accent-burgundy)"
                            : "var(--bg-page)",
                          borderColor: active
                            ? "var(--accent-burgundy)"
                            : "var(--border-warm)",
                          color: active ? "#FFFDF8" : "var(--ink-secondary)",
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Filter Search */}
                {parsed.references.length > 8 && (
                  <div className="relative sm:w-56">
                    <Search
                      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
                      style={{ color: "var(--ink-muted)" }}
                    />
                    <input
                      type="text"
                      value={refSearch}
                      onChange={(e) => setRefSearch(e.target.value)}
                      placeholder="بحث برقم الوثيقة أو الكتاب..."
                      className="w-full rounded-xl border py-1.5 pr-8 pl-3 text-xs outline-none focus:border-[var(--accent-gold)]"
                      style={{
                        backgroundColor: "var(--bg-page)",
                        borderColor: "var(--border-warm)",
                      }}
                    />
                  </div>
                )}
              </div>

              {filteredRefs.length === 0 ? (
                <div
                  className="rounded-xl border p-6 text-center text-xs"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                    color: "var(--ink-muted)",
                  }}
                >
                  لا توجد وثائق في هذا التصفية.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pl-1">
                  {filteredRefs.map((ref) => {
                    const queued = queuedByRef.get(ref.refNumber);
                    const existing = existingByRef.get(ref.refNumber);
                    const preview = queued?.previewUrl || existing?.url || null;
                    const displayFilename =
                      queued?.targetFilename ||
                      existing?.filename ||
                      ref.filename;
                    const isMatched = Boolean(preview);
                    const isRowDragOver = dragOverRefNum === ref.refNumber;
                    const wasSmartRenamed =
                      queued &&
                      queued.originalName.toLowerCase() !==
                        queued.targetFilename.toLowerCase();

                    return (
                      <div
                        key={ref.refNumber}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverRefNum(ref.refNumber);
                        }}
                        onDragLeave={() => setDragOverRefNum(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverRefNum(null);
                          const dropped = e.dataTransfer.files?.[0];
                          if (dropped && isImageFilename(dropped.name)) {
                            assignFileToRef(ref.refNumber, dropped);
                          }
                        }}
                        className="flex items-center gap-3 rounded-xl border p-2.5 transition-all"
                        style={{
                          backgroundColor: isRowDragOver
                            ? "var(--accent-gold-soft)"
                            : "var(--bg-page)",
                          borderColor: isRowDragOver
                            ? "var(--accent-burgundy)"
                            : isMatched
                            ? "rgba(22, 163, 74, 0.35)"
                            : "var(--border-warm)",
                        }}
                      >
                        {/* Mini Thumbnail */}
                        <div
                          className="h-13 w-16 shrink-0 overflow-hidden rounded-lg border flex items-center justify-center"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border-warm)",
                          }}
                        >
                          {preview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={preview}
                              alt={displayFilename}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <FileImage className="w-4 h-4 opacity-35" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-xs font-bold tabular-nums shrink-0"
                              style={{ color: "var(--accent-burgundy)" }}
                            >
                              [{ref.refNumber}]
                            </span>
                            <span className="text-xs font-semibold truncate">
                              {ref.bookTitle}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <code
                              dir="ltr"
                              className="rounded px-1.5 py-0.5 font-mono font-bold"
                              style={{ backgroundColor: "var(--bg-subtle)" }}
                            >
                              {displayFilename}
                            </code>

                            {queued ? (
                              <span className="inline-flex items-center gap-0.5 text-green-700 font-bold">
                                {queued.matchType === "smart" && (
                                  <Sparkles className="w-3 h-3" />
                                )}
                                {queued.matchType === "smart"
                                  ? "مطابقة ذكية"
                                  : queued.matchType === "manual"
                                  ? "ربط يدوي"
                                  : "جاهزة للرفع"}
                              </span>
                            ) : existing ? (
                              <span className="text-green-700 font-semibold">
                                ✓ مرفوعة
                              </span>
                            ) : (
                              <span
                                className="font-semibold"
                                style={{ color: "var(--accent-gold)" }}
                              >
                                ⚠ مفقودة
                              </span>
                            )}
                          </div>

                          {wasSmartRenamed && (
                            <p
                              dir="ltr"
                              className="mt-0.5 text-[10px] font-mono truncate text-right"
                              style={{ color: "var(--ink-muted)" }}
                              title={`الملف الأصلي: ${queued.originalName} → سيُحفظ باسم ${queued.targetFilename}`}
                            >
                              {queued.originalName}
                            </p>
                          )}
                        </div>

                        {/* Quick per-row upload or remove */}
                        <div className="flex items-center gap-1 shrink-0">
                          <label
                            className="rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer hover:opacity-80"
                            style={{
                              backgroundColor: "var(--bg-surface)",
                              borderColor: "var(--border-warm)",
                            }}
                          >
                            {isMatched ? "استبدال" : "رفع"}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  assignFileToRef(ref.refNumber, f);
                                  e.target.value = "";
                                }
                              }}
                            />
                          </label>
                          {queued ? (
                            <button
                              type="button"
                              onClick={() =>
                                removeQueuedRefImage(ref.refNumber)
                              }
                              className="p-1 text-red-600 cursor-pointer"
                              title="إزالة من القائمة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : existing && mode === "edit" ? (
                            <button
                              type="button"
                              onClick={() =>
                                deleteServerImage(
                                  ref.refNumber,
                                  existing.filename
                                )
                              }
                              className="p-1 text-red-600 cursor-pointer"
                              title="حذف الصورة من الخادم"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : queuedByRef.size > 0 ? (
            <div
              className="rounded-xl border p-4 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-gold-soft)",
                borderColor: "var(--accent-gold)",
              }}
            >
              تم تجهيز <strong>{queuedByRef.size}</strong> صورة مرقّمة تلقائياً —
              بمجرد رفع ملف التقرير (Markdown) في الخطوة ١ سيتم ربطها بجدول
              الوثائق فوراً!
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
