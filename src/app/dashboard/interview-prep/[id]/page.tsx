import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { InterviewPractice } from "@/components/interview-prep/interview-practice";

export const metadata: Metadata = {
  title: "Interview Practice",
  description: "Practice interview questions and review coaching feedback.",
};

export default async function InterviewSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ProtectedRoute>
      <DashboardShell>
        <InterviewPractice sessionId={id} />
      </DashboardShell>
    </ProtectedRoute>
  );
}
