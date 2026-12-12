import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CoverLetterEditor } from "@/components/cover-letters/cover-letter-editor";

export const metadata: Metadata = {
  title: "Edit Cover Letter",
  description: "Edit and export your cover letter.",
};

export default async function EditCoverLetterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <DashboardShell>
        <CoverLetterEditor coverLetterId={id} />
      </DashboardShell>
    </ProtectedRoute>
  );
}
