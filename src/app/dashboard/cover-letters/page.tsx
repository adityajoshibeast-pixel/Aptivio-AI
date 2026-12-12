import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CoverLetterStudio } from "@/components/cover-letters/cover-letter-studio";

export const metadata: Metadata = {
  title: "Cover Letter Studio",
  description: "Create and manage accurate, personalized cover letters.",
};

export default function CoverLettersPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading Cover Letter Studio...</div>}>
        <DashboardShell>
          <CoverLetterStudio />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
