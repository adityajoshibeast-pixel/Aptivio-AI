"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { authorizedFetch } from "@/lib/api-client";
import { useAuth } from "@/hooks/useAuth";

interface NotificationCountResponse {
  unreadCount: number;
}

export function NotificationBell() {
  const { user, loading } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      setLoadError(false);
      return;
    }
    try {
      const result = await authorizedFetch<NotificationCountResponse>("/api/notifications?limit=1");
      setUnreadCount(result.unreadCount);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [user]);

  useEffect(() => {
    if (loading || !user) return;
    void refresh();
    const intervalId = window.setInterval(() => void refresh(), 60_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("aptivio:notifications-updated", refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("aptivio:notifications-updated", refresh);
    };
  }, [loading, refresh, user]);

  return (
    <Link
      href="/dashboard/notifications"
      aria-label={loadError ? "Notifications, unread count unavailable" : unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      title={loadError ? "Unread notification count is unavailable" : "Notifications"}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#172554]"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-none text-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
      {loadError && <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-500" />}
    </Link>
  );
}
