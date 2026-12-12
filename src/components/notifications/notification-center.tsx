"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, Check, Clock3, Loader2, Settings2 } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { formatApplicationDate } from "@/lib/application-tracker/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { NotificationRecord } from "@/types";

interface NotificationListResponse {
  notifications: NotificationRecord[];
  total: number;
  unreadCount: number;
  hasMore: boolean;
}

function notificationTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function NotificationCenter() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (offset = 0, append = false) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      limit: "20",
      offset: String(offset),
      unreadOnly: String(unreadOnly),
    });
    try {
      const result = await authorizedFetch<NotificationListResponse>(`/api/notifications?${params}`);
      setNotifications((current) => append ? [...current, ...result.notifications] : result.notifications);
      setUnreadCount(result.unreadCount);
      setHasMore(result.hasMore);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateReadState = async (notification: NotificationRecord) => {
    setBusyId(notification.id);
    setError("");
    try {
      await authorizedFetch(`/api/notifications/${notification.id}`, {
        method: "PATCH",
        body: JSON.stringify({ read: !notification.read_at }),
      });
      window.dispatchEvent(new Event("aptivio:notifications-updated"));
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not update this notification.");
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setBusyId("all");
    setError("");
    try {
      await authorizedFetch("/api/notifications/read-all", { method: "POST" });
      window.dispatchEvent(new Event("aptivio:notifications-updated"));
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not mark notifications as read.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            {unreadCount} unread {unreadCount === 1 ? "notification" : "notifications"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/notifications/preferences">
            <Button variant="outline"><Settings2 className="h-4 w-4" />Preferences</Button>
          </Link>
          <Button variant="outline" onClick={() => void markAllRead()} disabled={unreadCount === 0 || busyId !== null}>
            {busyId === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Mark all as read
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Reminders are generated daily from your saved application dates.</p>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(event) => setUnreadOnly(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#7557E8] focus:ring-[#7557E8]"
          />
          Unread only
        </label>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <section aria-label="Notification history" className="space-y-3">
        {loading && notifications.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center px-6 py-12 text-center">
            {unreadOnly ? <BellOff className="h-8 w-8 text-slate-400" /> : <Bell className="h-8 w-8 text-[#7557E8]" />}
            <h2 className="mt-3 text-lg font-semibold text-[#172554]">
              {unreadOnly ? "You’re all caught up" : "No notifications yet"}
            </h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              {unreadOnly
                ? "There are no unread reminders. New application reminders will appear here."
                : "Add follow-up dates or deadlines to your applications to receive reminders here."}
            </p>
            <Link href="/dashboard/applications" className="mt-4">
              <Button variant="outline">Open Application Tracker</Button>
            </Link>
          </CardContent></Card>
        ) : (
          notifications.map((notification) => (
            <Card key={notification.id} className={notification.read_at ? "" : "border-violet-200 bg-violet-50/40"}>
              <CardContent className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
                <div className="flex min-w-0 gap-3">
                  <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${notification.category === "follow_up" ? "bg-amber-100 text-amber-700" : "bg-sky-100 text-sky-700"}`}>
                    <Clock3 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-[#172554]">{notification.title}</h2>
                      {!notification.read_at && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">Unread</span>}
                      {notification.resolved_at && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Resolved</span>}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{notification.body}</p>
                    {notification.application ? (
                      <Link
                        href={`/dashboard/applications/${notification.application.id}`}
                        className="mt-2 inline-flex text-sm font-medium text-[#6344D4] hover:underline"
                      >
                        {notification.application.role_title} · {notification.application.company_name}
                      </Link>
                    ) : (
                      <p className="mt-2 text-xs text-slate-500">Related application is no longer available.</p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">
                      {notification.category === "follow_up" ? "Follow-up" : "Deadline"}: {formatApplicationDate(notification.source_date)}
                      {" · "}{notificationTime(notification.created_at)}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId !== null}
                  onClick={() => void updateReadState(notification)}
                  aria-label={notification.read_at ? "Mark as unread" : "Mark as read"}
                >
                  {busyId === notification.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {notification.read_at ? "Mark unread" : "Mark read"}
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      {hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" disabled={loading} onClick={() => void load(notifications.length, true)}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
