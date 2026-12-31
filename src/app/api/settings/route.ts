import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSiteSettings, updateSiteSettings } from "@/lib/db";
import type { SiteSettings } from "@/lib/types";

export async function GET() {
  return NextResponse.json({ settings: getSiteSettings() });
}

export async function PUT(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }
  const body = (await req.json()) as Partial<SiteSettings>;
  updateSiteSettings(body);
  revalidatePath("/", "layout");
  return NextResponse.json({ settings: getSiteSettings() });
}
