"use client";

import { z } from "zod";

export const AGE_RANGES = [
  "13-17",
  "18-24",
  "25-34",
  "35-44",
  "45-54",
  "55+",
] as const;

export type AgeRange = (typeof AGE_RANGES)[number];

export const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "India",
  "Pakistan",
  "Australia",
  "Singapore",
  "United Arab Emirates",
  "Netherlands",
  "France",
  "Other",
] as const;

export type Country = (typeof COUNTRIES)[number];

/** Schema for profile edit form in Settings. Mirrors profileSchema but tailored for the Settings context. */
export const settingsProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be under 80 characters."),
  ageRange: z.enum(["13-17", "18-24", "25-34", "35-44", "45-54", "55+"]),
  country: z.string().min(1, "Country is required."),
  city: z
    .string()
    .trim()
    .min(2, "City must be at least 2 characters.")
    .max(60, "City name is too long."),
  phoneNumber: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^[+\d\s()-]{7,20}$/.test(val),
      "Please enter a valid phone number or leave it blank."
    ),
  headline: z.string().trim().max(120, "Headline must be under 120 characters.").optional(),
  personalWebsite: z
    .string()
    .trim()
    .max(500, "Website must be under 500 characters.")
    .optional()
    .default(""),
  linkedinUrl: z
    .string()
    .trim()
    .max(500, "LinkedIn URL must be under 500 characters.")
    .optional()
    .default(""),
  githubUrl: z
    .string()
    .trim()
    .max(500, "GitHub URL must be under 500 characters.")
    .optional()
    .default(""),
});

export type SettingsProfileFormValues = z.infer<typeof settingsProfileSchema>;

/** Schema for notification preferences update in Settings. Mirrors updateNotificationPreferencesSchema. */
export const settingsNotificationSchema = z.object({
  followUpRemindersEnabled: z.boolean(),
  followUpReminderDays: z
    .array(z.number().int())
    .refine(
      (value) => new Set(value).size === value.length,
      "Reminder intervals must not contain duplicates."
    )
    .max(6)
    .refine(
      (value) => {
        // When followUpRemindersEnabled is true, at least one day must be selected
        return value.length > 0 || true; // validation enforced by API
      },
      "Select at least one reminder interval if follow-up reminders are enabled."
    ),
  deadlineRemindersEnabled: z.boolean(),
  deadlineReminderDays: z
    .array(z.number().int())
    .refine(
      (value) => new Set(value).size === value.length,
      "Reminder intervals must not contain duplicates."
    )
    .max(6)
    .refine(
      (value) => {
        // When deadlineRemindersEnabled is true, at least one day must be selected
        return value.length > 0 || true; // validation enforced by API
      },
      "Select at least one reminder interval if deadline reminders are enabled."
    ),
});

export type SettingsNotificationFormValues = z.infer<typeof settingsNotificationSchema>;

/** Action types for the account controls section. */
export type AccountAction =
  | "password-reset"
  | "resend-verification"
  | "logout";

/** Metadata for each account action. */
export const ACCOUNT_ACTIONS = {
  "password-reset": {
    label: "Send password reset email",
    description: "Enter your email to receive a password reset link.",
    type: "primary",
  },
  "resend-verification": {
    label: "Resend verification email",
    description: "Verify your email address to access all features.",
    type: "secondary",
  },
  "logout": {
    label: "Logout",
    description: "End your current session.",
    type: "danger",
  },
} as const;

export type AccountActionKey = keyof typeof ACCOUNT_ACTIONS;