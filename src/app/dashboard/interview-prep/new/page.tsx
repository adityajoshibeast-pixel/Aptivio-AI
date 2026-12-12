import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { InterviewSetup } from "@/components/interview-prep/interview-setup";

export const metadata: Metadata = {
  title: "Set Up an Interview",
  description: "Prepare a personalized interview practice session.",
};

export default function NewInterviewPage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <InterviewSetup />
      </DashboardShell>
    </ProtectedRoute>
  );
}
