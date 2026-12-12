"use client";

import { z } from "zod";

export const PROFICIENCY_LEVELS = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
] as const;

export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

export const SKILL_TYPES = ["Strength", "Interested"] as const;

export type SkillType = (typeof SKILL_TYPES)[number];

/**
 * Normalizes a skill name to prevent duplicates caused by casing or extra whitespace.
 * Matches the normalization used in the Supabase seed (002_seed_skills.sql) and
 * the `normalizeSkillName` utility in `src/lib/validations/skill.ts`.
 */
export function normalizeSkillName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** All normalized skill names from the seeded catalogue (migration 002). */
export const ALL_CATALOGUE_SKILL_NAMES = [
  "typescript",
  "javascript",
  "python",
  "sql",
  "react",
  "nextjs",
  "data analysis",
  "product management",
  "figma",
  "communication",
] as const;

/** Curated career paths keyed by normalized skill names from the catalogue. */
export type CareerPathId = typeof CAREER_PATHS[0]["id"];

export interface SkillMatch {
  normalized_skill_name: string;
  proficiency: ProficiencyLevel;
}

export interface PathMatchResult {
  strengths: SkillMatch[];
  interested: SkillMatch[];
  gaps: string[]; // normalized skill names needed
  readiness: number; // 0-100
}

/** The 6 curated career paths using the seeded skill catalogue. */
export const CAREER_PATHS = [
  {
    id: "software-engineer",
    title: "Software Engineer",
    headline: "Build scalable web applications and services",
    icon: "Code",
    requiredSkills: ["typescript", "javascript", "python", "sql"] as const,
    interestedSkills: ["nextjs", "data analysis"] as const,
    description:
      "Develop, test, and maintain software applications using modern languages and frameworks.",
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    headline: "Create responsive, accessible user interfaces",
    icon: "Layout",
    requiredSkills: ["typescript", "javascript", "react"] as const,
    interestedSkills: ["nextjs", "figma"] as const,
    description:
      "Build beautiful, performant, and accessible web interfaces using React and modern CSS.",
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    headline: "Analyze data to drive business insights",
    icon: "TrendingUp",
    requiredSkills: ["python", "sql", "data analysis"] as const,
    interestedSkills: ["javascript", "typescript"] as const,
    description:
      "Clean, analyze, and visualize data to uncover trends and support decision-making.",
  },
  {
    id: "product-manager",
    title: "Product Manager",
    headline: "Guide product strategy and delivery",
    icon: "Briefcase",
    requiredSkills: ["product management", "communication"] as const,
    interestedSkills: ["figma", "typescript"] as const,
    description:
      "Define product vision, prioritize features, and bridge business and technical teams.",
  },
  {
    id: "devops-engineer",
    title: "DevOps Engineer",
    headline: "Build and maintain deployment pipelines",
    icon: "Server",
    requiredSkills: ["python", "sql", "javascript"] as const,
    interestedSkills: ["data analysis"] as const,
    description:
      "Automate deployment, monitoring, and infrastructure management for reliable software delivery.",
  },
  {
    id: "ui-ux-designer",
    title: "UI/UX Designer",
    headline: "Design intuitive user experiences and interfaces",
    icon: "Brush",
    requiredSkills: ["figma", "communication"] as const,
    interestedSkills: ["product management", "typescript"] as const,
    description:
      "Create user-centered designs through research, prototyping, and usability testing.",
  },
] as const;

/** Get all career paths. */
export function getCareerPaths() {
  return CAREER_PATHS;
}

/** Find a career path by its ID. */
export function findPathById(id: string): (typeof CAREER_PATHS)[number] | undefined {
  return CAREER_PATHS.find((path) => path.id === id);
}

/** Match user's existing skills against a career path. */
export function matchPath(
  userSkills: {
    normalized_skill_name: string;
    skill_type: SkillType;
    proficiency_level: ProficiencyLevel;
  }[] = [],
  path: (typeof CAREER_PATHS)[number]
): PathMatchResult {
  const strengths = userSkills.filter(
    (s) => s.skill_type === "Strength" && (path.requiredSkills as readonly string[]).includes(s.normalized_skill_name)
  );
  const interested = userSkills.filter(
    (s) => s.skill_type === "Interested" && (path.interestedSkills as readonly string[]).includes(s.normalized_skill_name)
  );

  const requiredHave = new Set(strengths.map((s) => s.normalized_skill_name));
  const gaps = path.requiredSkills.filter(
    (skill) => !requiredHave.has(skill)
  );

  const readiness =
    path.requiredSkills.length > 0
      ? Math.round((requiredHave.size / path.requiredSkills.length) * 100)
      : 100;

  return {
    strengths: strengths.map((s) => ({
      normalized_skill_name: s.normalized_skill_name,
      proficiency: s.proficiency_level,
    })),
    interested: interested.map((s) => ({
      normalized_skill_name: s.normalized_skill_name,
      proficiency: s.proficiency_level,
    })),
    gaps,
    readiness,
  };
}

/** Get learning recommendation links for interested skills not yet in the path. */
export function getLearningRecommendations(
  userSkills: {
    normalized_skill_name: string;
    skill_type: SkillType;
    proficiency_level: ProficiencyLevel;
  }[] = [],
  path: (typeof CAREER_PATHS)[number]
) {
  // Skills user is interested in that are not already core to this path
  const extraInterested = userSkills.filter(
    (s) =>
      s.skill_type === "Interested" &&
      !(path.requiredSkills as readonly string[]).includes(s.normalized_skill_name) &&
      !(path.interestedSkills as readonly string[]).includes(s.normalized_skill_name)
  );

  const recommendations: Array<{
    skill: string;
    url: string;
    description: string;
  }> = [];

  for (const skill of extraInterested) {
    recommendations.push({
      skill: skill.normalized_skill_name,
      url: `/skills?focus=${skill.normalized_skill_name}`,
      description: `Learn ${skill.normalized_skill_name} for ${path.title}`,
    });
  }

  return recommendations;
}

/** Compute overall progress across all career paths. */
export function computeOverallProgress(
  userSkills: {
    normalized_skill_name: string;
    skill_type: SkillType;
    proficiency_level: ProficiencyLevel;
  }[] = []
) {
  if (userSkills.length === 0) {
    return { averageReadiness: 0, pathsMatched: 0, totalPaths: CAREER_PATHS.length };
  }

  const pathResults = CAREER_PATHS.map((path) => matchPath(userSkills, path));
  const avgReadiness = Math.round(
    pathResults.reduce((sum, r) => sum + r.readiness, 0) / pathResults.length
  );
  const pathsMatched = pathResults.filter((r) => r.readiness >= 60).length;

  return { averageReadiness: avgReadiness, pathsMatched, totalPaths: CAREER_PATHS.length };
}

/** Get actionable gap items (skills to add via POST /api/user-skills). */
export function getGapActions(
  userSkills: {
    normalized_skill_name: string;
    skill_type: SkillType;
    proficiency_level: ProficiencyLevel;
  }[] = []
) {
  const actions: Array<{
    skill: string;
    pathId: string;
    pathTitle: string;
    suggestedProficiency: ProficiencyLevel;
  }> = [];

  const alreadyAdded = new Set(
    userSkills.map((s) => s.normalized_skill_name)
  );

  for (const path of CAREER_PATHS) {
    const match = matchPath(userSkills, path);
    for (const gap of match.gaps) {
      if (!alreadyAdded.has(gap)) {
        actions.push({
          skill: gap,
          pathId: path.id,
          pathTitle: path.title,
          suggestedProficiency: "Beginner",
        });
      }
    }
  }

  // Deduplicate by skill name (first occurrence wins)
  const seen = new Set<string>();
  const unique: Array<typeof actions[0]> = [];
  for (const a of actions) {
    if (!seen.has(a.skill)) {
      seen.add(a.skill);
      unique.push(a);
    }
  }
  return unique;
}

/** Schema for career path form input (if adding skills manually). */
export const addSkillSchema = z.object({
  skillName: z
    .string()
    .trim()
    .min(2, "Skill name must be at least 2 characters.")
    .refine(
      (name) => (ALL_CATALOGUE_SKILL_NAMES as readonly string[]).includes(normalizeSkillName(name)),
      "Skill not found in the catalogue. Add it as a custom skill instead."
    ),
  proficiencyLevel: z.enum(PROFICIENCY_LEVELS),
  skillType: z.enum(SKILL_TYPES),
});

export type AddSkillInput = z.infer<typeof addSkillSchema>;