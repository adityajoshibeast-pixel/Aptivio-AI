// Settings validations tests
// Uses Node.js built-in test runner (node --test)
// See package.json: "test:validation-schemas": "node --test src/lib/validations/schemas.test.mjs"

// Plain JavaScript (no TypeScript syntax)

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import z from "zod";

// --- Settings profile schema ---

const settingsProfileSchema = z.object({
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

describe("settings profile schema", () => {
  it("should accept valid data", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex Morgan",
      ageRange: "25-34",
      country: "United States",
      city: "London",
      headline: "Product Manager",
    });
    assert.strictEqual(result.success, true);
  });

  it("should reject missing fullName", () => {
    const result = settingsProfileSchema.safeParse({
      ageRange: "25-34",
      country: "United States",
      city: "London",
    });
    assert.strictEqual(result.success, false);
  });

  it("should reject invalid ageRange", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex",
      ageRange: "99-99",
      country: "United States",
      city: "London",
    });
    assert.strictEqual(result.success, false);
  });

  it("should reject empty country", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex",
      ageRange: "25-34",
      country: "",
      city: "London",
    });
    assert.strictEqual(result.success, false);
  });

  it("should reject invalid phone", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex",
      ageRange: "25-34",
      country: "United States",
      city: "London",
      phoneNumber: "invalid-phone",
    });
    assert.strictEqual(result.success, false);
  });

  it("should accept valid phone", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex",
      ageRange: "25-34",
      country: "United States",
      city: "London",
      phoneNumber: "+44 20 7946 0958",
    });
    assert.strictEqual(result.success, true);
  });

  it("should accept valid website URLs", () => {
    const result = settingsProfileSchema.safeParse({
      fullName: "Alex",
      ageRange: "25-34",
      country: "United States",
      city: "London",
      personalWebsite: "https://example.com",
      linkedinUrl: "https://linkedin.com/in/alex",
      githubUrl: "https://github.com/alex",
    });
    assert.strictEqual(result.success, true);
  });
});

// --- Settings notification schema ---

const settingsNotificationSchema = z.object({
  followUpRemindersEnabled: z.boolean(),
  followUpReminderDays: z
    .array(z.number().int())
    .refine(
      (value) => new Set(value).size === value.length,
      "Reminder intervals must not contain duplicates."
    )
    .max(6),
  deadlineRemindersEnabled: z.boolean(),
  deadlineReminderDays: z
    .array(z.number().int())
    .refine(
      (value) => new Set(value).size === value.length,
      "Reminder intervals must not contain duplicates."
    )
    .max(6),
);

describe("settings notification schema", () => {
  it("should accept valid data", () => {
    const result = settingsNotificationSchema.safeParse({
      followUpRemindersEnabled: true,
      followUpReminderDays: [1, 0],
      deadlineRemindersEnabled: true,
      deadlineReminderDays: [7, 1, 0],
    });
    assert.strictEqual(result.success, true);
  });

  it("should reject duplicate days", () => {
    const result = settingsNotificationSchema.safeParse({
      followUpRemindersEnabled: true,
      followUpReminderDays: [1, 1, 0],
    });
    assert.strictEqual(result.success, false);
  });

  it("should accept empty days when not enforced at schema level", () => {
    // Schema allows empty arrays; API-level validation enforces at least one
    const result = settingsNotificationSchema.safeParse({
      followUpRemindersEnabled: true,
      followUpReminderDays: [],
      deadlineRemindersEnabled: false,
      deadlineReminderDays: [],
    });
    assert.strictEqual(result.success, true);
  });
});
