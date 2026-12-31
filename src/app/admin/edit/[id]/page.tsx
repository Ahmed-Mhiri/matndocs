import { notFound, redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/auth";
import { getFigureById } from "@/lib/db";
import { AdminFigureEditor } from "@/components/AdminFigureEditor";

export const dynamic = "force-dynamic";

export default async function AdminEditFigurePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }

  const { id } = await params;
  const figure = getFigureById(Number(id));
  if (!figure) notFound();

  return <AdminFigureEditor mode="edit" initialFigure={figure} />;
}
