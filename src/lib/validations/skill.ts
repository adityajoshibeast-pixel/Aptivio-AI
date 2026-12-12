import { z } from "zod";

export const PROFICIENCY_LEVELS = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
] as const;

export const SKILL_TYPES = ["Strength", "Interested"] as const;

export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];
export type SkillType = (typeof SKILL_TYPES)[number];

/**
 * Normalizes a skill name to prevent duplicates caused by casing or extra whitespace.
 */
export function normalizeSkillName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export const createUserSkillSchema = z
  .object({
    skillId: z.string().uuid("Invalid catalogue skill ID.").nullable().optional(),
    customSkillName: z
      .string()
      .trim()
      .max(80, "Skill name must be under 80 characters.")
      .nullable()
      .optional(),
    proficiencyLevel: z.enum(PROFICIENCY_LEVELS, {
      error: "Please select a proficiency level.",
    }),
    skillType: z.enum(SKILL_TYPES, {
      error: "Please select Strength or Interested.",
    }),
    yearsOfExperience: z
      .union([z.number(), z.string(), z.null(), z.undefined()])
      .transform((val) => {
        if (val === null || val === undefined || val === "") return null;
        const num = typeof val === "number" ? val : Number(val);
        return Number.isFinite(num) ? num : NaN;
      })
      .refine(
        (val) => val === null || (!Number.isNaN(val) && val >= 0 && val <= 60),
        "Years of experience must be between 0 and 60."
      ),
  })
  .refine(
    (data) => {
      const hasCatalogue = Boolean(data.skillId);
      const hasCustom = Boolean(data.customSkillName && data.customSkillName.trim().length > 0);
      return hasCatalogue !== hasCustom;
    },
    {
      message:
        "Provide either a catalogue skill or a custom skill name, not both.",
      path: ["customSkillName"],
    }
  );

export const updateUserSkillSchema = z.object({
  proficiencyLevel: z.enum(PROFICIENCY_LEVELS).optional(),
  skillType: z.enum(SKILL_TYPES).optional(),
  yearsOfExperience: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const num = typeof val === "number" ? val : Number(val);
      return Number.isFinite(num) ? num : NaN;
    })
    .refine(
      (val) => val === null || (!Number.isNaN(val) && val >= 0 && val <= 60),
      "Years of experience must be between 0 and 60."
    )
    .optional(),
});

export type CreateUserSkillInput = z.infer<typeof createUserSkillSchema>;
export type UpdateUserSkillInput = z.infer<typeof updateUserSkillSchema>;
