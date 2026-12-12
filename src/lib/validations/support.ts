import { z } from "zod";

export const SUPPORT_CATEGORIES = [
  "Account",
  "Resume Studio",
  "AI Assistant",
  "Opportunities",
  "Billing",
  "Technical Issue",
  "Other",
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 254,
  subjectMin: 3,
  subjectMax: 160,
  messageMin: 15,
  messageMax: 4000,
} as const;

export const supportSubmissionSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(SUPPORT_LIMITS.fullNameMin, "Please enter your full name (at least 2 characters).")
    .max(SUPPORT_LIMITS.fullNameMax, `Full name must be ${SUPPORT_LIMITS.fullNameMax} characters or fewer.`),
  email: z
    .string()
    .trim()
    .max(SUPPORT_LIMITS.emailMax, `Email address must be ${SUPPORT_LIMITS.emailMax} characters or fewer.`)
    .email("Please enter a valid email address."),
  subject: z
    .string()
    .trim()
    .min(SUPPORT_LIMITS.subjectMin, "Please enter a brief subject (at least 3 characters).")
    .max(SUPPORT_LIMITS.subjectMax, `Subject must be ${SUPPORT_LIMITS.subjectMax} characters or fewer.`),
  category: z.enum(SUPPORT_CATEGORIES, {
    message: "Please select a valid support category.",
  }),
  message: z
    .string()
    .trim()
    .min(SUPPORT_LIMITS.messageMin, `Please share a bit more detail (at least ${SUPPORT_LIMITS.messageMin} characters).`)
    .max(SUPPORT_LIMITS.messageMax, `Message must be ${SUPPORT_LIMITS.messageMax} characters or fewer.`),
  // Hidden honeypot field — legitimate users never fill it.
  website: z.string().max(200).optional(),
});

export type SupportSubmissionValues = z.infer<typeof supportSubmissionSchema>;
