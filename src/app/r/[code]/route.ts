import { NextResponse } from "next/server";
import { getFigureByShortCode } from "@/lib/db";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const match = getFigureByShortCode(decodeURIComponent(code));
  const origin = new URL(req.url).origin;

  if (!match) {
    return NextResponse.redirect(new URL("/", origin), 302);
  }

  return NextResponse.redirect(
    new URL(`/figure/${encodeURIComponent(match.slug)}`, origin),
    302
  );
}
