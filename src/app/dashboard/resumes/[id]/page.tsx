import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeEditor } from "@/components/resumes/resume-editor";

export const metadata: Metadata = {
  title: "Edit Resume",
  description: "Edit and export your resume.",
};

export default async function EditResumePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <DashboardShell>
        <ResumeEditor resumeId={id} />
      </DashboardShell>
    </ProtectedRoute>
  );
}
