import { NextResponse } from "next/server";
import { getFigureByShortCode, getSiteSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

function resolvePublicOrigin(req: Request): string {
  const envUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (envUrl) {
    return envUrl.startsWith("http")
      ? envUrl.replace(/\/+$/, "")
      : `https://${envUrl.replace(/\/+$/, "")}`;
  }

  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0")) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  const host = req.headers.get("host")?.trim();
  if (host && !host.startsWith("0.0.0.0")) {
    const proto = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
    return `${proto}://${host}`;
  }

  const domain = (getSiteSettings().siteDomain || "").trim();
  if (domain) {
    return domain.startsWith("http")
      ? domain.replace(/\/+$/, "")
      : `https://${domain.replace(/\/+$/, "")}`;
  }

  return new URL(req.url).origin;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const match = getFigureByShortCode(decodeURIComponent(code));
  const origin = resolvePublicOrigin(req);

  if (!match) {
    return NextResponse.redirect(new URL("/", origin), 302);
  }

  return NextResponse.redirect(
    new URL(`/figure/${encodeURIComponent(match.slug)}`, origin),
    302
  );
}
