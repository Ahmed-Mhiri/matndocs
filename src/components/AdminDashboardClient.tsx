"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileImage,
  LogOut,
  PlayCircle,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { getSectionMeta } from "@/lib/sections";
import type { FigureSummary, SiteSettings } from "@/lib/types";
import { BrandLogoMark } from "./BrandLogo";

interface AdminDashboardClientProps {
  initialFigures: FigureSummary[];
  initialSettings: SiteSettings;
}

export function AdminDashboardClient({
  initialFigures,
  initialSettings,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [figures, setFigures] = useState<FigureSummary[]>(initialFigures);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string>("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const publishedCount = figures.filter((f) => f.status === "published").length;
  const draftCount = figures.length - publishedCount;
  const totalImages = figures.reduce((acc, f) => acc + f.availableImagesCount, 0);

  const togglePublish = async (fig: FigureSummary) => {
    setBusyId(fig.id);
    const nextStatus = fig.status === "published" ? "draft" : "published";
    try {
      const res = await fetch(`/api/figures/${fig.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setFigures((prev) =>
          prev.map((f) =>
            f.id === fig.id ? { ...f, status: nextStatus } : f
          )
        );
        showToast(
          nextStatus === "published"
            ? `تم نشر «${fig.displayName}» بنجاح`
            : `تم تحويل «${fig.displayName}» إلى مسودة`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (fig: FigureSummary) => {
    const ok = window.confirm(
      `هل أنت متأكد من حذف «${fig.displayName}» مع جميع صور الوثائق المرتبطة بها؟ لا يمكن التراجع عن هذا الإجراء.`
    );
    if (!ok) return;
    setBusyId(fig.id);
    try {
      const res = await fetch(`/api/figures/${fig.id}`, { method: "DELETE" });
      if (res.ok) {
        setFigures((prev) => prev.filter((f) => f.id !== fig.id));
        showToast(`تم حذف «${fig.displayName}»`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSettingsOpen(false);
        showToast("تم حفظ إعدادات الموقع بنجاح");
        router.refresh();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Admin Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 92%, transparent)",
          borderColor: "var(--border-warm)",
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 h-16">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogoMark size={38} />
            <div className="min-w-0">
              <h1 className="font-editorial text-lg font-bold truncate">
                لوحة الإدارة
              </h1>
              <p className="text-[11px] truncate" style={{ color: "var(--ink-muted)" }}>
                {settings.siteTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer hover:opacity-85"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor: "var(--border-warm)",
              }}
            >
              <Settings className="w-3.5 h-3.5" style={{ color: "var(--accent-gold)" }} />
              <span className="hidden sm:inline">إعدادات الموقع</span>
            </button>

            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold hover:opacity-85"
              style={{
                backgroundColor: "var(--bg-page)",
                borderColor: "var(--border-warm)",
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">عرض الموقع</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-500/10 cursor-pointer"
              style={{ borderColor: "var(--border-warm)" }}
              title="تسجيل الخروج"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 space-y-7">
        {/* Toast notification */}
        {toast && (
          <div
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-xl"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            {toast}
          </div>
        )}

        {/* Action Banner + Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold">
              ملفات الموسوعة والتقارير التحقيقية
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: "var(--ink-muted)" }}>
              ارفع ملفات الشخصيات أو الأحداث أو المعارك أو التحقيقات (Markdown) مع صور صفحات الكتب ليُنشر مباشرةً.
            </p>
          </div>
          <Link
            href="/admin/new"
            className="inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold shadow-md transition-transform hover:scale-[1.02]"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة ملف جديد</span>
          </Link>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: "إجمالي الملفات", value: figures.length },
            { label: "منشورة للعامة", value: publishedCount },
            { label: "مسودات", value: draftCount },
            { label: "الوثائق المصوّرة المرفوعة", value: totalImages },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-warm)",
              }}
            >
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {stat.label}
              </p>
              <p
                className="mt-1 font-editorial text-2xl sm:text-3xl font-bold tabular-nums"
                style={{ color: "var(--ink-primary)" }}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Figures List */}
        {figures.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-warm)",
            }}
          >
            <p className="font-editorial text-xl font-bold">
              لم تضف أي شخصية تاريخية بعد
            </p>
            <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
              اضغط على «إضافة شخصية جديدة» لرفع ملف Markdown وصور الصفحات.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {figures.map((fig) => {
              const allMatched =
                fig.referencesCount > 0 &&
                fig.availableImagesCount >= fig.referencesCount;
              return (
                <div
                  key={fig.id}
                  className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-shadow hover:shadow-md"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-warm)",
                  }}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {/* Thumbnail */}
                    <div
                      className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border flex items-center justify-center font-editorial text-xl font-bold"
                      style={{
                        borderColor: "var(--border-strong)",
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--accent-burgundy)",
                      }}
                    >
                      {fig.coverThumb || fig.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={fig.coverThumb || fig.coverImage!}
                          alt={fig.displayName}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        "❖"
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-editorial text-lg font-bold leading-snug">
                          {fig.displayName}
                        </h3>
                        <span
                          className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border-warm)",
                            color: "var(--accent-burgundy)",
                          }}
                        >
                          {getSectionMeta(fig.section).shortTitle}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor:
                              fig.status === "published"
                                ? "rgba(22, 163, 74, 0.14)"
                                : "var(--accent-gold-soft)",
                            color:
                              fig.status === "published"
                                ? "#15803d"
                                : "var(--accent-gold)",
                          }}
                        >
                          {fig.status === "published" ? "منشور" : "مسودة"}
                        </span>
                        {fig.youtubeUrl && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: "var(--accent-gold-soft)",
                              color: "var(--accent-gold)",
                            }}
                          >
                            <PlayCircle className="w-3 h-3" />
                            فيديو
                          </span>
                        )}
                      </div>

                      <p
                        className="text-xs sm:text-sm truncate mt-0.5"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {fig.title}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{
                            color: allMatched ? "#15803d" : "var(--accent-gold)",
                          }}
                        >
                          {allMatched ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          <FileImage className="w-3.5 h-3.5" />
                          <span>
                            {fig.availableImagesCount} / {fig.referencesCount} صورة وثيقة
                          </span>
                        </span>
                        <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          /figure/{fig.slug}
                        </span>
                        {fig.shortCode && (
                          <span className="font-mono text-[11px] font-semibold" style={{ color: "var(--accent-gold)" }}>
                            /r/{fig.shortCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === fig.id}
                      onClick={() => togglePublish(fig)}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                      style={{
                        backgroundColor: "var(--bg-page)",
                        borderColor: "var(--border-warm)",
                      }}
                    >
                      {fig.status === "published" ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>إخفاء</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>نشر</span>
                        </>
                      )}
                    </button>

                    <Link
                      href={
                        fig.status === "draft"
                          ? `/admin/preview/${encodeURIComponent(fig.slug)}`
                          : `/figure/${encodeURIComponent(fig.slug)}`
                      }
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold hover:opacity-85"
                      style={{
                        backgroundColor: "var(--bg-page)",
                        borderColor: "var(--border-warm)",
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </Link>

                    <Link
                      href={`/admin/edit/${fig.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--accent-gold-soft)",
                        color: "var(--accent-burgundy)",
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل والصور</span>
                    </Link>

                    <button
                      type="button"
                      disabled={busyId === fig.id}
                      onClick={() => handleDelete(fig)}
                      className="inline-flex items-center justify-center rounded-xl border p-2 text-red-600 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                      style={{ borderColor: "var(--border-warm)" }}
                      title="حذف الشخصية"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Site Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-bold">
                إعدادات هوية الموقع
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                style={{ backgroundColor: "var(--bg-subtle)" }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3.5 max-h-[75vh] overflow-y-auto pl-1">
              <div>
                <label className="block text-xs font-semibold mb-1">اسم الموقع والقناة</label>
                <input
                  type="text"
                  required
                  value={settings.siteTitle}
                  onChange={(e) =>
                    setSettings({ ...settings, siteTitle: e.target.value })
                  }
                  className="w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الشعار اللفظي المختصر (Tagline)</label>
                <input
                  type="text"
                  value={settings.brandTagline}
                  onChange={(e) =>
                    setSettings({ ...settings, brandTagline: e.target.value })
                  }
                  placeholder="التاريخ بالوثيقة والنص الحرفي"
                  className="w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">العنوان الفرعي للرئيسية</label>
                <input
                  type="text"
                  value={settings.siteSubtitle}
                  onChange={(e) =>
                    setSettings({ ...settings, siteSubtitle: e.target.value })
                  }
                  className="w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الوصف المختصر (SEO)</label>
                <textarea
                  rows={2}
                  value={settings.siteDescription}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      siteDescription: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                  }}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">الدومين الرسمي (Domain)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.siteDomain}
                    onChange={(e) =>
                      setSettings({ ...settings, siteDomain: e.target.value })
                    }
                    placeholder="muhaqqaq.com"
                    className="w-full rounded-xl border px-3.5 py-2 text-sm font-mono outline-none focus:border-[var(--accent-gold)]"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-warm)",
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">رابط قناة يوتيوب</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={settings.youtubeChannelUrl}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        youtubeChannelUrl: e.target.value,
                      })
                    }
                    placeholder="https://youtube.com/@..."
                    className="w-full rounded-xl border px-3.5 py-2 text-sm font-mono outline-none focus:border-[var(--accent-gold)]"
                    style={{
                      backgroundColor: "var(--bg-page)",
                      borderColor: "var(--border-warm)",
                    }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ borderColor: "var(--border-warm)", backgroundColor: "var(--bg-page)" }}>
                <p className="text-xs font-bold" style={{ color: "var(--accent-burgundy)" }}>
                  حسابات المقاطع القصيرة والتواصل (اختياري — تظهر تلقائياً فور إضافتها)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">إنستغرام (Reels)</label>
                    <input
                      type="url"
                      dir="ltr"
                      value={settings.instagramUrl}
                      onChange={(e) =>
                        setSettings({ ...settings, instagramUrl: e.target.value })
                      }
                      placeholder="https://instagram.com/..."
                      className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-warm)",
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">تيك توك (TikTok)</label>
                    <input
                      type="url"
                      dir="ltr"
                      value={settings.tiktokUrl}
                      onChange={(e) =>
                        setSettings({ ...settings, tiktokUrl: e.target.value })
                      }
                      placeholder="https://tiktok.com/@..."
                      className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-warm)",
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">فيسبوك (Facebook)</label>
                    <input
                      type="url"
                      dir="ltr"
                      value={settings.facebookUrl}
                      onChange={(e) =>
                        setSettings({ ...settings, facebookUrl: e.target.value })
                      }
                      placeholder="https://facebook.com/..."
                      className="w-full rounded-xl border px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent-gold)]"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-warm)",
                      }}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">نص التذييل (Footer)</label>
                <input
                  type="text"
                  value={settings.footerText}
                  onChange={(e) =>
                    setSettings({ ...settings, footerText: e.target.value })
                  }
                  className="w-full rounded-xl border px-3.5 py-2 text-sm outline-none focus:border-[var(--accent-gold)]"
                  style={{
                    backgroundColor: "var(--bg-page)",
                    borderColor: "var(--border-warm)",
                  }}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{ borderColor: "var(--border-warm)" }}
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-xl px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--accent-burgundy)",
                    color: "#FFFDF8",
                  }}
                >
                  {savingSettings ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
