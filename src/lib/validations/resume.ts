import { z } from "zod";
import {
  achievementEntrySchema,
  certificationEntrySchema,
  educationEntrySchema,
  experienceEntrySchema,
  languageEntrySchema,
  projectEntrySchema,
} from "./profile";
import { isPersistedResumeTemplateId } from "@/features/resume-studio/templates/registry";

const resumeTemplateIdSchema = z
  .string()
  .refine(isPersistedResumeTemplateId, "Unknown resume template.");

export const resumeSectionSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().trim().min(1).max(100),
  enabled: z.boolean(),
  order: z.number().int().min(0).max(100),
  custom: z.boolean().optional(),
  content: z.string().max(10000).optional(),
});

export const resumeDataSchema = z.object({
  personalDetails: z.object({
    fullName: z.string().trim().max(120).default(""),
    email: z.string().trim().max(200).default(""),
    phone: z.string().trim().max(40).default(""),
    location: z.string().trim().max(200).default(""),
    headline: z.string().trim().max(200).default(""),
    website: z.string().trim().max(500).default(""),
    linkedin: z.string().trim().max(500).default(""),
    github: z.string().trim().max(500).default(""),
  }),
  professionalSummary: z.string().max(5000).default(""),
  education: z.array(educationEntrySchema).max(50).default([]),
  experience: z.array(experienceEntrySchema).max(50).default([]),
  projects: z.array(projectEntrySchema).max(50).default([]),
  certifications: z.array(certificationEntrySchema).max(50).default([]),
  achievements: z.array(achievementEntrySchema).max(50).default([]),
  languages: z.array(languageEntrySchema).max(50).default([]),
  skills: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    proficiency: z.string().trim().max(40).default(""),
    years: z.number().nullable().optional(),
  })).max(200).default([]),
  sections: z.array(resumeSectionSchema).max(30).default([]),
  customSections: z.array(z.object({
    id: z.string().min(1).max(100),
    title: z.string().trim().min(1).max(100),
    content: z.string().max(10000).default(""),
  })).max(20).default([]),
  includePhoto: z.boolean().optional().default(false),
});

export const createResumeSchema = z.object({
  title: z.string().trim().min(1).max(160),
  templateId: resumeTemplateIdSchema.default("modern-professional"),
  targetRole: z.string().trim().max(160).nullable().optional(),
  resumeData: resumeDataSchema.optional(),
});

export const updateResumeSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  templateId: resumeTemplateIdSchema.optional(),
  targetRole: z.string().trim().max(160).nullable().optional(),
  resumeData: resumeDataSchema.optional(),
});

export const generateResumeSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  targetRole: z.string().trim().min(1).max(160),
  templateId: resumeTemplateIdSchema.default("modern-professional"),
  additionalInstructions: z.string().trim().max(2000).optional(),
});

export const analyzeResumeSchema = z.object({
  resumeData: resumeDataSchema,
  jobDescription: z.string().trim().max(10000).optional(),
  targetRole: z.string().trim().max(160).optional(),
});
