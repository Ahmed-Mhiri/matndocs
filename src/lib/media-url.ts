export type ClientImageVariant = "thumb" | "mob" | "view" | "orig";

export function buildMediaUrl(
  slug: string,
  filename: string,
  variant: ClientImageVariant,
  mtime: number
): string {
  const base = `/api/media/${encodeURIComponent(slug)}/${encodeURIComponent(
    filename
  )}?v=${variant}`;
  return mtime > 0 ? `${base}&t=${mtime}` : base;
}
