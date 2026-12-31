import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSiteSettings, listFigures } from "@/lib/db";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }

  const figures = listFigures({ includeDrafts: true });
  const settings = getSiteSettings();

  return (
    <AdminDashboardClient
      initialFigures={figures}
      initialSettings={settings}
    />
  );
}
