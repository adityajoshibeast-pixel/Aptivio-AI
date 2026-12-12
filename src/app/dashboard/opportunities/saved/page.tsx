import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SavedOpportunities } from "@/components/opportunities/saved-opportunities";

export default function SavedOpportunitiesPage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <SavedOpportunities />
      </DashboardShell>
    </ProtectedRoute>
  );
}
