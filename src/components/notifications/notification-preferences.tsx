"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { ApiError, authorizedFetch } from "@/lib/api-client";
import { ALLOWED_REMINDER_DAYS, DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/notifications/preferences";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { NotificationPreferences } from "@/types";

const intervalLabels: Record<number, string> = {
  0: "On the date",
  1: "1 day before",
  3: "3 days before",
  7: "7 days before",
  14: "14 days before",
  30: "30 days before",
};

function IntervalOptions({
  values,
  disabled,
  onChange,
}: {
  values: number[];
  disabled: boolean;
  onChange: (days: number[]) => void;
}) {
  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {ALLOWED_REMINDER_DAYS.map((day) => (
        <label key={day} className={`flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm ${disabled ? "opacity-50" : ""}`}>
          <input
            type="checkbox"
            checked={values.includes(day)}
            disabled={disabled}
            onChange={(event) => onChange(
              event.target.checked
                ? [...values, day].sort((a, b) => b - a)
                : values.filter((value) => value !== day)
            )}
            className="h-4 w-4 rounded border-slate-300 text-[#7557E8] focus:ring-[#7557E8]"
          />
          {intervalLabels[day]}
        </label>
      ))}
    </div>
  );
}

export function NotificationPreferences() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await authorizedFetch<{ preferences: NotificationPreferences }>("/api/notifications/preferences");
        if (active) setPreferences(result.preferences);
      } catch (requestError) {
        if (active) {
          setLoadFailed(true);
          setError(requestError instanceof ApiError ? requestError.message : "Could not load notification preferences.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const save = async () => {
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const result = await authorizedFetch<{ preferences: NotificationPreferences }>("/api/notifications/preferences", {
        method: "PUT",
        body: JSON.stringify(preferences),
      });
      setPreferences(result.preferences);
      setSaved(true);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Could not save notification preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link href="/dashboard/notifications" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-[#172554]">
            <ArrowLeft className="h-4 w-4" />Back to notifications
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[#172554]">Reminder preferences</h1>
          <p className="mt-1 text-sm text-slate-500">Choose which in-app application reminders you receive.</p>
        </div>
        <Button variant="violet" onClick={() => void save()} disabled={saving || loading || loadFailed}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save preferences
        </Button>
      </header>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {saved && <p role="status" className="text-sm font-medium text-emerald-700">Your reminder preferences have been saved.</p>}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading preferences...</div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Follow-up reminders</CardTitle></CardHeader>
            <CardContent>
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preferences.followUpRemindersEnabled}
                  onChange={(event) => setPreferences((current) => ({ ...current, followUpRemindersEnabled: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#7557E8] focus:ring-[#7557E8]"
                />
                <span><strong>Send in-app follow-up reminders</strong><span className="mt-1 block text-xs text-slate-500">Overdue reminders remain active until the follow-up is completed or its date changes.</span></span>
              </label>
              <IntervalOptions
                values={preferences.followUpReminderDays}
                disabled={!preferences.followUpRemindersEnabled}
                onChange={(days) => setPreferences((current) => ({ ...current, followUpReminderDays: days }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Application deadlines</CardTitle></CardHeader>
            <CardContent>
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preferences.deadlineRemindersEnabled}
                  onChange={(event) => setPreferences((current) => ({ ...current, deadlineRemindersEnabled: event.target.checked }))}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#7557E8] focus:ring-[#7557E8]"
                />
                <span><strong>Send in-app deadline reminders</strong><span className="mt-1 block text-xs text-slate-500">Expired deadlines and applications marked offered, rejected, or withdrawn are excluded.</span></span>
              </label>
              <IntervalOptions
                values={preferences.deadlineReminderDays}
                disabled={!preferences.deadlineRemindersEnabled}
                onChange={(days) => setPreferences((current) => ({ ...current, deadlineReminderDays: days }))}
              />
            </CardContent>
          </Card>

          <p className="text-xs text-slate-500">Email delivery is not enabled. These settings apply to in-app notifications only.</p>
        </div>
      )}
    </div>
  );
}
