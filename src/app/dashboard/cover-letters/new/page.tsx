import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CoverLetterEditor } from "@/components/cover-letters/cover-letter-editor";

export const metadata: Metadata = {
  title: "New Cover Letter",
  description: "Create a personalized cover letter.",
};

export default function NewCoverLetterPage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <CoverLetterEditor />
      </DashboardShell>
    </ProtectedRoute>
  );
}
