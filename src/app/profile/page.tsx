import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProfileOverview } from "@/components/profile/profile-overview";

export const metadata: Metadata = {
  title: "My Profile",
  description: "View and edit your Aptivio AI profile.",
};

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
            Loading profile...
          </div>
        }
      >
        <DashboardShell>
          <ProfileOverview />
        </DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}

