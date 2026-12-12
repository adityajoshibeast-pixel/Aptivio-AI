import { z } from "zod";

const optionalText = z.string().trim().max(2000).optional().default("");
const idText = z.string().trim().min(1).max(100).optional().default("");

export const educationEntrySchema = z.object({
  id: idText,
  institution: z.string().trim().min(1).max(160),
  degree: z.string().trim().max(160).optional().default(""),
  field: z.string().trim().max(160).optional().default(""),
  startDate: z.string().trim().max(40).optional().default(""),
  endDate: z.string().trim().max(40).optional().default(""),
  description: optionalText,
});

export const experienceEntrySchema = z.object({
  id: idText,
  company: z.string().trim().min(1).max(160),
  position: z.string().trim().min(1).max(160),
  location: z.string().trim().max(160).optional().default(""),
  startDate: z.string().trim().max(40).optional().default(""),
  endDate: z.string().trim().max(40).optional().default(""),
  current: z.boolean().optional().default(false),
  description: optionalText,
});

export const projectEntrySchema = z.object({
  id: idText,
  name: z.string().trim().min(1).max(160),
  role: z.string().trim().max(160).optional().default(""),
  link: z.string().trim().max(500).optional().default(""),
  startDate: z.string().trim().max(40).optional().default(""),
  endDate: z.string().trim().max(40).optional().default(""),
  description: optionalText,
});

export const certificationEntrySchema = z.object({
  id: idText,
  name: z.string().trim().min(1).max(160),
  issuer: z.string().trim().max(160).optional().default(""),
  issueDate: z.string().trim().max(40).optional().default(""),
  credentialId: z.string().trim().max(160).optional().default(""),
  link: z.string().trim().max(500).optional().default(""),
});

export const achievementEntrySchema = z.object({
  id: idText,
  title: z.string().trim().min(1).max(160),
  date: z.string().trim().max(40).optional().default(""),
  description: optionalText,
});

export const languageEntrySchema = z.object({
  id: idText,
  name: z.string().trim().min(1).max(100),
  proficiency: z.enum(["Native", "Fluent", "Professional", "Conversational", "Basic"]),
});

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be under 80 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Please enter a valid email address."),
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
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
