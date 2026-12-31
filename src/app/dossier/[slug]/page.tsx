import { redirect } from "next/navigation";

export default async function DossierRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/figure/${encodeURIComponent(decodeURIComponent(slug))}`);
}
