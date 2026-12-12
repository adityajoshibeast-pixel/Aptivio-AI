import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedResume } from "@/lib/resume/ownership";

const idSchema = z.string().uuid();

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid resume record ID." }, { status: 400 });
    }
    const { resume, error } = await getOwnedResume(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to verify resume." }, { status: 500 });
    if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

    const { data, error: insertError } = await getSupabaseAdmin()
      .from("resumes")
      .insert({
        firebase_uid: verified.uid,
        title: `${resume.title} (Copy)`.slice(0, 160),
        template_id: resume.template_id,
        resume_data: resume.resume_data,
        target_role: resume.target_role,
      })
      .select("*")
      .single();
    if (insertError) return NextResponse.json({ error: "Failed to duplicate resume." }, { status: 500 });
    return NextResponse.json({ resume: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unexpected error duplicating resume." }, { status: 500 });
  }
}
