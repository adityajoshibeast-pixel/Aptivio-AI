import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { updateResumeSchema } from "@/lib/validations/resume";
import { getOwnedResume } from "@/lib/resume/ownership";

const idSchema = z.string().uuid("Invalid resume record ID.");

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid resume record ID." }, { status: 400 });
    }
    const { resume, error } = await getOwnedResume(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load resume." }, { status: 500 });
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    return NextResponse.json({ resume });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading resume." }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid resume record ID." }, { status: 400 });
    }
    const { resume, error: lookupError } = await getOwnedResume(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify resume." }, { status: 500 });
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

    const body = await request.json().catch(() => null);
    const parsed = updateResumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.templateId !== undefined) updates.template_id = parsed.data.templateId;
    if (parsed.data.targetRole !== undefined) updates.target_role = parsed.data.targetRole;
    if (parsed.data.resumeData !== undefined) updates.resume_data = parsed.data.resumeData;
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ resume });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("resumes")
      .update(updates)
      .eq("id", id)
      .eq("firebase_uid", verified.uid)
      .select("*")
      .single();
    if (error) {
      if (
        error.code === "23514" &&
        typeof error.message === "string" &&
        error.message.includes("resumes_template_id_check")
      ) {
        console.error(
          "[PATCH /api/resumes/[id]] Template check constraint rejected update; apply supabase/migrations/005_resume_template_registry.sql.",
          { code: error.code }
        );
        return NextResponse.json(
          {
            error:
              "This template requires database migration 005_resume_template_registry.sql to be applied before it can be saved. Please apply that migration in Supabase or keep using a legacy template.",
            code: "TEMPLATE_MIGRATION_REQUIRED",
          },
          { status: 409 }
        );
      }
      if (error.code === "PGRST205" || error.code === "42P01") {
        return NextResponse.json(
          {
            error:
              "Resume database migration is missing. Apply supabase/migrations/004_phase4_resume_studio.sql.",
          },
          { status: 503 }
        );
      }
      console.error("[PATCH /api/resumes/[id]] Database update failed.", {
        code: error.code,
      });
      return NextResponse.json({ error: "Failed to save resume." }, { status: 500 });
    }
    return NextResponse.json({ resume: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error saving resume." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid resume record ID." }, { status: 400 });
    }
    const { resume, error: lookupError } = await getOwnedResume(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify resume." }, { status: 500 });
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

    const { error } = await getSupabaseAdmin()
      .from("resumes")
      .delete()
      .eq("id", id)
      .eq("firebase_uid", verified.uid);
    if (error) return NextResponse.json({ error: "Failed to delete resume." }, { status: 500 });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error deleting resume." }, { status: 500 });
  }
}
