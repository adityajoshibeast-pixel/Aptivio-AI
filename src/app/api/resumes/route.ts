import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  AuthVerificationError,
  verifyFirebaseToken,
} from "@/lib/server/verify-firebase-token";
import { createResumeSchema } from "@/lib/validations/resume";
import { createDefaultResumeData } from "@/lib/resume/defaults";

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const supabase = getSupabaseAdmin();
    const { searchParams } = request.nextUrl;
    const limit = Math.min(Math.max(Number(searchParams.get("limit") || "50"), 1), 100);
    const offset = Math.max(Number(searchParams.get("offset") || "0"), 0);

    const { data, error } = await supabase
      .from("resumes")
      .select("*")
      .eq("firebase_uid", verified.uid)
      .order("updated_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      if (error.code === "PGRST205" || error.code === "42P01") {
        return NextResponse.json(
          {
            error:
              "Resume database migration is missing. Apply supabase/migrations/004_phase4_resume_studio.sql.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: "Failed to load resumes." }, { status: 500 });
    }
    return NextResponse.json({ resumes: data || [] });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error loading resumes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const body = await request.json().catch(() => null);
    const parsed = createResumeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const fallbackName =
      verified.name?.trim() ||
      verified.email?.split("@")[0] ||
      "Aptivio Member";
    const fallbackEmail =
      verified.email?.trim() ||
      `${verified.uid}@firebase.local`;
    const { error: profileError } = await supabase
      .from("user_profiles")
      .upsert({
        firebase_uid: verified.uid,
        full_name: fallbackName,
        email: fallbackEmail,
        country: "",
        city: "",
      }, { onConflict: "firebase_uid", ignoreDuplicates: true });
    if (profileError) {
      return NextResponse.json({ error: "Failed to prepare profile records." }, { status: 500 });
    }

    const resumeData = parsed.data.resumeData || createDefaultResumeData();
    const { data, error } = await supabase
      .from("resumes")
      .insert({
        firebase_uid: verified.uid,
        title: parsed.data.title,
        template_id: parsed.data.templateId,
        target_role: parsed.data.targetRole || null,
        resume_data: resumeData,
      })
      .select("*")
      .single();

    if (error) {
      if (
        error.code === "23514" &&
        typeof error.message === "string" &&
        error.message.includes("resumes_template_id_check")
      ) {
        console.error(
          "[POST /api/resumes] Template check constraint rejected insert; apply supabase/migrations/005_resume_template_registry.sql.",
          { code: error.code }
        );
        return NextResponse.json(
          {
            error:
              "This template requires database migration 005_resume_template_registry.sql to be applied before it can be saved.",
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
      console.error("[POST /api/resumes] Database insert failed.", {
        code: error.code,
      });
      return NextResponse.json(
        { error: "Failed to create resume. Check the Supabase migration and database constraints." },
        { status: 500 }
      );
    }
    return NextResponse.json({ resume: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error creating resume." }, { status: 500 });
  }
}
