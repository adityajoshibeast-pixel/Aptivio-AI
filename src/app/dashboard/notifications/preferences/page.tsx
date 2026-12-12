import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NotificationPreferences } from "@/components/notifications/notification-preferences";

export const metadata: Metadata = {
  title: "Reminder Preferences",
  description: "Manage your application reminder preferences.",
};

export default function NotificationPreferencesPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading reminder preferences...</div>}>
        <DashboardShell><NotificationPreferences /></DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
