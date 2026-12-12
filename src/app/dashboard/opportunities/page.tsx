import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { OpportunityRadar } from "@/components/opportunities/opportunity-radar";
import { OfficialSourceDirectory } from "@/components/opportunities/official-source-directory";
import { RecommendedOpportunities } from "@/components/opportunities/recommended-opportunities";
import { ProviderPermissionsPanel } from "@/components/opportunities/provider-permissions-panel";

export default function OpportunitiesPage() {
  return (
    <ProtectedRoute>
      <DashboardShell>
        <div className="min-w-0 space-y-6">
          <OpportunityRadar />
          <RecommendedOpportunities />
          <OfficialSourceDirectory />
          <ProviderPermissionsPanel />
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}
