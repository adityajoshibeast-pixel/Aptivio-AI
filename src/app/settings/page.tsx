import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsPage } from "@/components/settings/settings-page";

export const metadata: Metadata = {
  title: "Settings",
  description: "View and edit your Aptivio AI settings.",
};

export default function SettingsPageContainer() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
            Loading settings...
          </div>
        }
      >
        <DashboardShell>
          <SettingsPage />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}