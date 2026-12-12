import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SkillsManager } from "@/components/skills/skills-manager";

export const metadata: Metadata = {
  title: "My Skills",
  description: "Search, add, and manage your Aptivio AI skill profile.",
};

export default function SkillsPage() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
            Loading skills...
          </div>
        }
      >
        <DashboardShell>
          <SkillsManager />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
