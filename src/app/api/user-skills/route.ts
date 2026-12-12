import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import {
  createUserSkillSchema,
  normalizeSkillName,
} from "@/lib/validations/skill";

interface JoinedSkillRow {
  id: string;
  firebase_uid: string;
  skill_id: string | null;
  custom_skill_name: string | null;
  normalized_skill_name: string;
  proficiency_level: "Beginner" | "Intermediate" | "Advanced" | "Expert";
  skill_type: "Strength" | "Interested";
  years_of_experience: number | null;
  created_at: string;
  updated_at: string;
  skills:
    | {
        id: string;
        name: string;
        skill_categories:
          | { id: string; name: string; slug: string }
          | { id: string; name: string; slug: string }[]
          | null;
      }
    | {
        id: string;
        name: string;
        skill_categories:
          | { id: string; name: string; slug: string }
          | { id: string; name: string; slug: string }[]
          | null;
      }[]
    | null;
}

function formatUserSkill(row: JoinedSkillRow) {
  const skillObj = Array.isArray(row.skills) ? row.skills[0] : row.skills;
  const catObj = skillObj?.skill_categories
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
    category_name: catObj?.name || "Custom",
    is_custom: !row.skill_id,
  };
}

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("user_skills")
      .select(
        "id, firebase_uid, skill_id, custom_skill_name, normalized_skill_name, proficiency_level, skill_type, years_of_experience, created_at, updated_at, skills(id, name, skill_categories(id, name, slug))"
      )
      .eq("firebase_uid", verified.uid)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load saved skills." },
        { status: 500 }
      );
    }

    const skills = ((data || []) as unknown as JoinedSkillRow[]).map(
      formatUserSkill
    );

    return NextResponse.json({ skills });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error loading skills." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = createUserSkillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Validation failed.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const {
      skillId,
      customSkillName,
      proficiencyLevel,
      skillType,
      yearsOfExperience,
    } = parsed.data;

    // Ensure parent user_profiles row exists for FK integrity
    const fallbackName =
      verified.name?.trim() ||
      verified.email?.split("@")[0] ||
      "Aptivio Member";
    const { error: profileError } = await supabase.from("user_profiles").upsert(
      {
        firebase_uid: verified.uid,
        full_name: fallbackName,
        email: verified.email || "",
      },
      { onConflict: "firebase_uid", ignoreDuplicates: true }
    );

    if (profileError) {
      return NextResponse.json(
        { error: "Failed to verify user profile record." },
        { status: 500 }
      );
    }

    let resolvedSkillId: string | null = null;
    let resolvedCustomName: string | null = null;
    let normalizedName = "";

    if (skillId) {
      const { data: catSkill, error: catError } = await supabase
        .from("skills")
        .select("id, name, normalized_name")
        .eq("id", skillId)
        .maybeSingle();

      if (catError) {
        return NextResponse.json(
          { error: "Failed to look up catalogue skill." },
          { status: 500 }
        );
      }
      if (!catSkill) {
        return NextResponse.json(
          { error: "Selected catalogue skill does not exist." },
          { status: 404 }
        );
      }

      resolvedSkillId = catSkill.id;
      normalizedName = normalizeSkillName(catSkill.name);
    } else if (customSkillName) {
      const trimmed = customSkillName.trim().replace(/\s+/g, " ");
      normalizedName = normalizeSkillName(trimmed);

      // Check if custom skill matches an existing catalogue skill
      const { data: matchingCatalogue } = await supabase
        .from("skills")
        .select("id")
        .eq("normalized_name", normalizedName)
        .maybeSingle();

      if (matchingCatalogue) {
        resolvedSkillId = matchingCatalogue.id;
        resolvedCustomName = null;
      } else {
        resolvedCustomName = trimmed;
      }
    }

    // Check for duplicate skill for this user
    const { data: duplicate } = await supabase
      .from("user_skills")
      .select("id")
      .eq("firebase_uid", verified.uid)
      .eq("normalized_skill_name", normalizedName)
      .maybeSingle();

    if (duplicate) {
      return NextResponse.json(
        { error: "You have already added this skill to your profile." },
        { status: 409 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from("user_skills")
      .insert({
        firebase_uid: verified.uid,
        skill_id: resolvedSkillId,
        custom_skill_name: resolvedCustomName,
        normalized_skill_name: normalizedName,
        proficiency_level: proficiencyLevel,
        skill_type: skillType,
        years_of_experience: yearsOfExperience ?? null,
      })
      .select(
        "id, firebase_uid, skill_id, custom_skill_name, normalized_skill_name, proficiency_level, skill_type, years_of_experience, created_at, updated_at, skills(id, name, skill_categories(id, name, slug))"
      )
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "You have already added this skill to your profile." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Failed to save skill." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { skill: formatUserSkill(inserted as unknown as JoinedSkillRow) },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error saving skill." },
      { status: 500 }
    );
  }
}
