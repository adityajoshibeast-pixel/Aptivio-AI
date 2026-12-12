import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { InterviewPrepDashboard } from "@/components/interview-prep/interview-prep-dashboard";

export const metadata: Metadata = {
  title: "Interview Preparation",
  description: "Practice interviews and get constructive feedback.",
};

export default function InterviewPrepPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading Interview Preparation...</div>}>
        <DashboardShell>
          <InterviewPrepDashboard />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
