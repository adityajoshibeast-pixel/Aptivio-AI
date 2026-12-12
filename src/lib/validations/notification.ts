import { z } from "zod";
import { ALLOWED_REMINDER_DAYS } from "@/lib/notifications/preferences";

const reminderDaysSchema = z.array(
  z.number().int().refine((value) =>
    (ALLOWED_REMINDER_DAYS as readonly number[]).includes(value)
  )
).max(ALLOWED_REMINDER_DAYS.length).refine(
  (days) => new Set(days).size === days.length,
  "Reminder intervals must not contain duplicates."
);

export const notificationListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  unreadOnly: z.enum(["true", "false"]).transform((value) => value === "true").prefault("false"),
});

export const updateNotificationReadSchema = z.object({
  read: z.boolean(),
}).strict();

export const updateNotificationPreferencesSchema = z.object({
  followUpRemindersEnabled: z.boolean(),
  followUpReminderDays: reminderDaysSchema,
  deadlineRemindersEnabled: z.boolean(),
  deadlineReminderDays: reminderDaysSchema,
}).strict().superRefine((preferences, context) => {
  if (preferences.followUpRemindersEnabled && preferences.followUpReminderDays.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["followUpReminderDays"],
      message: "Choose at least one follow-up reminder interval or disable follow-up reminders.",
    });
  }
  if (preferences.deadlineRemindersEnabled && preferences.deadlineReminderDays.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deadlineReminderDays"],
      message: "Choose at least one deadline reminder interval or disable deadline reminders.",
    });
  }
});

export type UpdateNotificationPreferencesInput = z.infer<typeof updateNotificationPreferencesSchema>;
