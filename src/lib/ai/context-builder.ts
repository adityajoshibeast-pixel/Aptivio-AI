import type { DbUserProfile, UserSkillRecord } from "@/types";

export function buildCareerContext(
  profile: DbUserProfile | null,
  skills: UserSkillRecord[]
): string {
  if (!profile && skills.length === 0) {
    return "The user's profile and skill inventory are not available yet.";
  }

  const strengths = skills.filter((skill) => skill.skill_type === "Strength");
  const interests = skills.filter((skill) => skill.skill_type === "Interested");

  const formatSkills = (items: UserSkillRecord[]) =>
    items.length
      ? items
          .map((skill) => {
            const experience =
              skill.years_of_experience !== null
                ? `, approximately ${skill.years_of_experience} years of experience`
                : "";
            return `${skill.display_name} (${skill.category_name}, ${skill.proficiency_level}${experience}, self-reported)`;
          })
          .join("; ")
      : "None saved";

  const profileDetails = profile
    ? [
        `Name: ${profile.full_name || "Not provided"}`,
        `Country: ${profile.country || "Not provided"}`,
        `City: ${profile.city || "Not provided"}`,
        `Age range: ${profile.age_range || "Not provided"}`,
        `Headline: ${profile.headline || "Not provided"}`,
      ].join("\n")
    : "Profile: Not available";

  return `Verified user context (minimum necessary for career guidance):
${profileDetails}

Saved strengths:
${formatSkills(strengths)}

Saved interests:
${formatSkills(interests)}

Interpretation guidance:
- These skills are self-reported and not independently verified.
- Do not present missing profile fields as user preferences.
- Prefer the latest explicitly saved profile information if it conflicts with older conversation context.
- The saved profile is current; conversation history may contain older or conversational preferences.
- Before asking for personal or career context, check whether it is already represented here or in recent conversation.
- Ask only for missing information that materially affects the user's current question.
- Never invent education, interests, goals, projects, work experience, qualifications or achievements.
- For an age range of 13-17, provide age-appropriate guidance and avoid unsafe employment suggestions.`;
}
