import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) as cnt FROM figures")
      .get() as { cnt: number };
    return NextResponse.json({
      ok: true,
      dossiers: row.cnt,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "db error" },
      { status: 500 }
    );
  }
}
