import { Suspense } from "react";
import type { Metadata } from "next";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NotificationCenter } from "@/components/notifications/notification-center";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Review application follow-up and deadline reminders.",
};

export default function NotificationsPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Loading notifications...</div>}>
        <DashboardShell><NotificationCenter /></DashboardShell>
      </Suspense>
    </ProtectedRoute>
  );
}
