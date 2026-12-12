import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { updateUserSkillSchema } from "@/lib/validations/skill";

const uuidSchema = z.string().uuid("Invalid skill record ID.");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;

    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: "Invalid skill record ID." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = updateUserSkillSchema.safeParse(body);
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

    // Verify ownership explicitly
    const { data: existing, error: fetchError } = await supabase
      .from("user_skills")
      .select("id, firebase_uid")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Failed to look up skill record." },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Skill record not found." },
        { status: 404 }
      );
    }

    if (existing.firebase_uid !== verified.uid) {
      return NextResponse.json(
        { error: "You do not have permission to update this skill." },
        { status: 403 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.proficiencyLevel !== undefined) {
      updates.proficiency_level = parsed.data.proficiencyLevel;
    }
    if (parsed.data.skillType !== undefined) {
      updates.skill_type = parsed.data.skillType;
    }
    if (parsed.data.yearsOfExperience !== undefined) {
      updates.years_of_experience = parsed.data.yearsOfExperience;
    }

    const { data: updated, error: updateError } = await supabase
      .from("user_skills")
      .update(updates)
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .select(
        "id, firebase_uid, skill_id, custom_skill_name, normalized_skill_name, proficiency_level, skill_type, years_of_experience, created_at, updated_at, skills(id, name, skill_categories(id, name, slug))"
      )
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: "Failed to update skill." },
        { status: 500 }
      );
    }

    const skillObj = Array.isArray(updated.skills)
      ? updated.skills[0]
      : updated.skills;
    const catObj = skillObj?.skill_categories
      ? Array.isArray(skillObj.skill_categories)
        ? skillObj.skill_categories[0]
        : skillObj.skill_categories
      : null;

    return NextResponse.json({
      skill: {
        id: updated.id,
        firebase_uid: updated.firebase_uid,
        skill_id: updated.skill_id,
        custom_skill_name: updated.custom_skill_name,
        normalized_skill_name: updated.normalized_skill_name,
        proficiency_level: updated.proficiency_level,
        skill_type: updated.skill_type,
        years_of_experience: updated.years_of_experience,
        created_at: updated.created_at,
        updated_at: updated.updated_at,
        display_name:
          skillObj?.name || updated.custom_skill_name || "Custom Skill",
        category_name: catObj?.name || "Custom",
        is_custom: !updated.skill_id,
      },
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error updating skill." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;

    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: "Invalid skill record ID." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    const { data: existing, error: fetchError } = await supabase
      .from("user_skills")
      .select("id, firebase_uid")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Failed to look up skill record." },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Skill record not found." },
        { status: 404 }
      );
    }

    if (existing.firebase_uid !== verified.uid) {
      return NextResponse.json(
        { error: "You do not have permission to delete this skill." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await supabase
      .from("user_skills")
      .delete()
      .eq("id", id)
      .eq("firebase_uid", verified.uid);

    if (deleteError) {
      return NextResponse.json(
        { error: "Failed to delete skill." },
        { status: 500 }
      );
    }

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected error deleting skill." },
      { status: 500 }
    );
  }
}
