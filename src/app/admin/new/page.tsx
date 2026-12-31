import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/auth";
import { AdminFigureEditor } from "@/components/AdminFigureEditor";

export const dynamic = "force-dynamic";

export default async function AdminNewFigurePage() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
  return <AdminFigureEditor mode="create" />;
}
