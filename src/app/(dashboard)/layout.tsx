import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { CloudRecordsProvider } from "@/context/CloudRecordsContext";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute><CloudRecordsProvider><DashboardShell>{children}</DashboardShell></CloudRecordsProvider></ProtectedRoute>;
}
