import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ApplicationTrackerDashboard } from "@/components/application-tracker/application-tracker-dashboard";

export const metadata: Metadata = {
  title: "Application Tracker",
  description: "Track application status, dates, and next steps.",
};

export default function ApplicationsPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading Application Tracker...</div>}>
        <DashboardShell><ApplicationTrackerDashboard /></DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
