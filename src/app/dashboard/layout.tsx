import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");
  return <DashboardShell admin={admin}>{children}</DashboardShell>;
}
