"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "كلمة المرور غير صحيحة");
        setLoading(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("حدث خطأ في الاتصال بالخادم");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 manuscript-bg">
      <div
        className="w-full max-w-md rounded-3xl border p-7 sm:p-8 shadow-xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        <div className="text-center mb-6">
          <div
            className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: "var(--accent-burgundy-soft)",
              borderColor: "var(--border-strong)",
              color: "var(--accent-burgundy)",
            }}
          >
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold">
            لوحة إدارة الأرشيف
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm" style={{ color: "var(--ink-muted)" }}>
            أدخل كلمة مرور المدير لرفع التقارير وإدارة الشخصيات التاريخية
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold mb-1.5"
              style={{ color: "var(--ink-secondary)" }}
            >
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: "var(--ink-muted)" }}
              />
              <input
                id="password"
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border py-3 pr-10 pl-4 text-sm outline-none transition-colors focus:border-[var(--accent-gold)]"
                style={{
                  backgroundColor: "var(--bg-page)",
                  borderColor: "var(--border-strong)",
                }}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl py-3 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
            style={{
              backgroundColor: "var(--accent-burgundy)",
              color: "#FFFDF8",
            }}
          >
            {loading ? "جارٍ التحقق..." : "دخول إلى لوحة الإدارة"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
            style={{ color: "var(--ink-muted)" }}
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى الموقع الرئيسي</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
