import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-6 manuscript-bg text-center">
      <div
        className="max-w-md rounded-3xl border p-8 shadow-lg"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        <BookOpen
          className="mx-auto w-10 h-10 mb-3"
          style={{ color: "var(--accent-burgundy)" }}
        />
        <h1 className="font-editorial text-3xl font-bold">الصفحة غير موجودة</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--ink-muted)" }}>
          ربما تم حذف هذه الدراسة أو لم تُنشر للعامة بعد.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          style={{
            backgroundColor: "var(--accent-burgundy)",
            color: "#FFFDF8",
          }}
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى الرئيسية</span>
        </Link>
      </div>
    </div>
  );
}
