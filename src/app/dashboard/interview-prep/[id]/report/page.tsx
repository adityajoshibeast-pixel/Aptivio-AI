import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { InterviewReport } from "@/components/interview-prep/interview-report";

export const metadata: Metadata = {
  title: "Interview Practice Report",
  description: "Review interview answers and coaching feedback.",
};

export default async function InterviewReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <DashboardShell>
        <InterviewReport sessionId={id} />
      </DashboardShell>
    </ProtectedRoute>
  );
}
