import { z } from "zod";

export const applicationStatusSchema = z.enum([
  "saved",
  "preparing",
  "applied",
  "assessment",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
]);

export const applicationWorkArrangementSchema = z.enum([
  "Remote",
  "Hybrid",
  "On-site",
  "Not specified",
]);

export const applicationEmploymentTypeSchema = z.enum([
  "Full-time",
  "Part-time",
  "Internship",
  "Apprenticeship",
  "Other",
]);

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const applicationDate = z.string().date().nullable().optional();
const applicationUrl = z.string().trim().max(2048).url().refine((value) => {
  const parsed = new URL(value);
  return (parsed.protocol === "http:" || parsed.protocol === "https:") &&
    !parsed.username && !parsed.password;
}, "Enter a valid HTTP or HTTPS URL without embedded credentials.").nullable().optional();

const applicationFields = {
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(1).max(160),
  companyWebsite: applicationUrl,
  opportunityUrl: applicationUrl,
  jobDescription: optionalText(12000),
  location: optionalText(200),
  workArrangement: applicationWorkArrangementSchema.nullable().optional(),
  employmentType: applicationEmploymentTypeSchema.nullable().optional(),
  salaryRange: optionalText(160),
  applicationStatus: applicationStatusSchema,
  applicationDeadline: applicationDate,
  appliedAt: applicationDate,
  nextFollowUpAt: applicationDate,
  linkedResumeId: z.string().uuid().nullable().optional(),
  linkedCoverLetterId: z.string().uuid().nullable().optional(),
  personalNotes: optionalText(8000),
};

export const createApplicationSchema = z.object(applicationFields).strict();

export const updateApplicationSchema = z.object({
  ...applicationFields,
  companyName: applicationFields.companyName.optional(),
  roleTitle: applicationFields.roleTitle.optional(),
  applicationStatus: applicationStatusSchema.optional(),
}).partial().strict().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const applicationListQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  status: applicationStatusSchema.optional(),
  employmentType: applicationEmploymentTypeSchema.optional(),
  workArrangement: applicationWorkArrangementSchema.optional(),
  sort: z.enum(["created_at", "applied_at", "next_follow_up_at", "application_deadline"]).default("created_at"),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});

export const applicationEventTypeSchema = z.enum([
  "interview_scheduled",
  "assessment_received",
  "follow_up_completed",
  "note_added",
]);

export const createApplicationEventSchema = z.object({
  eventType: applicationEventTypeSchema,
  description: z.string().trim().min(1).max(2000),
}).strict();

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
