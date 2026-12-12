import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NewApplicationPageContent } from "@/components/application-tracker/new-application-page-content";

export const metadata: Metadata = {
  title: "Add Application",
  description: "Save an opportunity to your application tracker.",
};

export default function NewApplicationPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading application form...</div>}>
        <DashboardShell>
          <NewApplicationPageContent />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
