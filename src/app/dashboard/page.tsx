import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Aptivio AI career intelligence dashboard.",
};

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
            Loading dashboard...
          </div>
        }
      >
        <DashboardShell>
          <DashboardOverview />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}

