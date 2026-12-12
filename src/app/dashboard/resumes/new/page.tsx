import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ResumeEditor } from "@/components/resumes/resume-editor";

export const metadata: Metadata = {
  title: "New Resume",
  description: "Create a new Aptivio AI resume.",
};

export default function NewResumePage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <ResumeEditor />
      </DashboardShell>
    </ProtectedRoute>
  );
}
