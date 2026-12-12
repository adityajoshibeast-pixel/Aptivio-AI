import type { NotificationPreferences } from "@/types";

export const ALLOWED_REMINDER_DAYS = [0, 1, 3, 7, 14, 30] as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  followUpRemindersEnabled: true,
  followUpReminderDays: [1, 0],
  deadlineRemindersEnabled: true,
  deadlineReminderDays: [7, 1, 0],
};

export function toNotificationPreferences(record: {
  follow_up_reminders_enabled: boolean;
  follow_up_reminder_days: number[];
  deadline_reminders_enabled: boolean;
  deadline_reminder_days: number[];
}): NotificationPreferences {
  return {
    followUpRemindersEnabled: record.follow_up_reminders_enabled,
    followUpReminderDays: record.follow_up_reminder_days,
    deadlineRemindersEnabled: record.deadline_reminders_enabled,
    deadlineReminderDays: record.deadline_reminder_days,
  };
}

export function toNotificationPreferencesDatabaseFields(
  preferences: NotificationPreferences
) {
  return {
    follow_up_reminders_enabled: preferences.followUpRemindersEnabled,
    follow_up_reminder_days: preferences.followUpReminderDays,
    deadline_reminders_enabled: preferences.deadlineRemindersEnabled,
    deadline_reminder_days: preferences.deadlineReminderDays,
  };
}
