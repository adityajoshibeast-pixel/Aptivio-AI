import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeStudio } from "@/components/resumes/resume-studio";

export const metadata: Metadata = {
  title: "Resume Studio",
  description: "Create and manage professional resumes.",
};

export default function ResumesPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading Resume Studio...</div>}>
        <DashboardShell>
          <ResumeStudio />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
