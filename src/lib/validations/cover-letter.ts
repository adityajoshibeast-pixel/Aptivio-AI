import { z } from "zod";

export const coverLetterStatusSchema = z.enum([
  "draft",
  "ready",
  "submitted",
  "archived",
]);

export const coverLetterToneSchema = z.enum([
  "Professional",
  "Formal",
  "Confident",
  "Concise",
  "Enthusiastic",
]);

export const coverLetterContentSchema = z.object({
  greeting: z.string().trim().max(500),
  paragraphs: z.array(z.string().trim().max(6000)).max(30),
  closing: z.string().trim().max(1000),
}).superRefine((content, ctx) => {
  const length = content.greeting.length + content.closing.length +
    content.paragraphs.reduce((total, paragraph) => total + paragraph.length, 0);
  if (length > 24000) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Cover letter content must be under 24,000 characters." });
  }
});

const commonFields = {
  title: z.string().trim().min(1).max(160),
  companyName: z.string().trim().max(160).nullable().optional(),
  jobTitle: z.string().trim().max(160).nullable().optional(),
  jobDescription: z.string().trim().max(12000).nullable().optional(),
  resumeId: z.string().uuid().nullable().optional(),
  tone: coverLetterToneSchema.default("Professional"),
  content: coverLetterContentSchema,
  status: coverLetterStatusSchema.default("draft"),
};

export const createCoverLetterSchema = z.object(commonFields);
export const updateCoverLetterSchema = z.object({
  title: commonFields.title.optional(),
  companyName: commonFields.companyName,
  jobTitle: commonFields.jobTitle,
  jobDescription: commonFields.jobDescription,
  resumeId: commonFields.resumeId,
  tone: coverLetterToneSchema.optional(),
  content: coverLetterContentSchema.optional(),
  status: coverLetterStatusSchema.optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export const generateCoverLetterSchema = z.object({
  title: z.string().trim().max(160).optional(),
  jobTitle: z.string().trim().min(1).max(160),
  companyName: z.string().trim().max(160).optional().default(""),
  jobDescription: z.string().trim().max(12000).optional().default(""),
  resumeId: z.string().uuid().nullable().optional(),
  skills: z.string().trim().max(3000).optional().default(""),
  experience: z.string().trim().max(5000).optional().default(""),
  education: z.string().trim().max(3000).optional().default(""),
  projects: z.string().trim().max(3000).optional().default(""),
  achievements: z.string().trim().max(3000).optional().default(""),
  additionalInstructions: z.string().trim().max(2000).optional().default(""),
  tone: coverLetterToneSchema.default("Professional"),
});

export const improveCoverLetterSchema = z.object({
  action: z.enum([
    "improve-writing",
    "concise",
    "professional",
    "job-alignment",
    "grammar",
    "rewrite-selection",
  ]),
  section: z.enum(["greeting", "paragraph", "closing"]).default("paragraph"),
  paragraphIndex: z.number().int().min(0).max(29).optional(),
  selectedText: z.string().trim().min(1).max(6000).optional(),
});

export type CoverLetterInput = z.infer<typeof createCoverLetterSchema>;
