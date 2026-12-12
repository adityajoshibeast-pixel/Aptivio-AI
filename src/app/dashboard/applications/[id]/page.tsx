import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ApplicationDetail } from "@/components/application-tracker/application-detail";

export const metadata: Metadata = {
  title: "Application Details",
  description: "Review and update an application.",
};

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading application...</div>}>
        <DashboardShell><ApplicationDetail applicationId={id} /></DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
