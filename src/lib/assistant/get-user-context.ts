import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { DbUserProfile, UserSkillRecord } from "@/types";

export interface AuthenticatedUserContext {
  profile: DbUserProfile | null;
  skills: UserSkillRecord[];
}

export async function getAuthenticatedUserContext(
  firebaseUid: string
): Promise<AuthenticatedUserContext> {
  const supabase = getSupabaseAdmin();
  const [profileResult, skillsResult] = await Promise.all([
    supabase
      .from("user_profiles")
      .select(
        "firebase_uid, full_name, email, country, city, phone, age_range, headline, created_at, updated_at"
      )
      .eq("firebase_uid", firebaseUid)
      .maybeSingle(),
    supabase
      .from("user_skills")
      .select(
        "id, firebase_uid, skill_id, custom_skill_name, normalized_skill_name, proficiency_level, skill_type, years_of_experience, created_at, updated_at, skills(id, name, skill_categories(id, name, slug))"
      )
      .eq("firebase_uid", firebaseUid)
      .order("created_at", { ascending: false }),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (skillsResult.error) throw skillsResult.error;

  return {
    profile: (profileResult.data as DbUserProfile | null) || null,
    skills: formatSkills(skillsResult.data as unknown[]),
  };
}

function formatSkills(rows: unknown[]): UserSkillRecord[] {
  return (rows || []).map((raw) => {
    const row = raw as {
      id: string;
      firebase_uid: string;
      skill_id: string | null;
      custom_skill_name: string | null;
      normalized_skill_name: string;
      proficiency_level: UserSkillRecord["proficiency_level"];
      skill_type: UserSkillRecord["skill_type"];
      years_of_experience: number | null;
      created_at: string;
      updated_at: string;
      skills:
        | {
            name: string;
            skill_categories:
              | { name: string }
              | { name: string }[]
              | null;
          }
        | {
            name: string;
            skill_categories:
              | { name: string }
              | { name: string }[]
              | null;
          }[]
        | null;
    };
    const skillObj = Array.isArray(row.skills) ? row.skills[0] : row.skills;
    const categoryObj = skillObj?.skill_categories
      ? Array.isArray(skillObj.skill_categories)
        ? skillObj.skill_categories[0]
        : skillObj.skill_categories
      : null;

    return {
      id: row.id,
      firebase_uid: row.firebase_uid,
      skill_id: row.skill_id,
      custom_skill_name: row.custom_skill_name,
      normalized_skill_name: row.normalized_skill_name,
      proficiency_level: row.proficiency_level,
      skill_type: row.skill_type,
      years_of_experience: row.years_of_experience,
      created_at: row.created_at,
      updated_at: row.updated_at,
      display_name: skillObj?.name || row.custom_skill_name || "Custom Skill",
      category_name: categoryObj?.name || "Custom",
      is_custom: !row.skill_id,
    };
  });
}
