import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedCoverLetter } from "@/lib/cover-letter/ownership";
import { isCoverLetterWriteRateLimited, RequestBodyError, readJsonBody } from "@/lib/cover-letter/request";
import { updateCoverLetterSchema } from "@/lib/validations/cover-letter";

const idSchema = z.string().uuid("Invalid cover letter ID.");

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error } = await getOwnedCoverLetter(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load cover letter." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    return NextResponse.json({ coverLetter });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading cover letter." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error: lookupError } = await getOwnedCoverLetter(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify cover letter ownership." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });

    const parsed = updateCoverLetterSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    if (parsed.data.resumeId) {
      const { data: resume, error } = await getSupabaseAdmin().from("resumes")
        .select("id").eq("id", parsed.data.resumeId).eq("firebase_uid", verified.uid).maybeSingle();
      if (error) return NextResponse.json({ error: "Failed to verify selected resume." }, { status: 500 });
      if (!resume) return NextResponse.json({ error: "Selected resume not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.companyName !== undefined) updates.company_name = parsed.data.companyName || null;
    if (parsed.data.jobTitle !== undefined) updates.job_title = parsed.data.jobTitle || null;
    if (parsed.data.jobDescription !== undefined) updates.job_description = parsed.data.jobDescription || null;
    if (parsed.data.resumeId !== undefined) updates.resume_id = parsed.data.resumeId;
    if (parsed.data.tone !== undefined) updates.tone = parsed.data.tone;
    if (parsed.data.content !== undefined) updates.content = parsed.data.content;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    const { data, error } = await getSupabaseAdmin().from("cover_letters")
      .update(updates).eq("id", id).eq("firebase_uid", verified.uid).select("*").single();
    if (error) return NextResponse.json({ error: "Failed to save cover letter." }, { status: 500 });
    return NextResponse.json({ coverLetter: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error saving cover letter." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error: lookupError } = await getOwnedCoverLetter(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify cover letter ownership." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    const { error } = await getSupabaseAdmin().from("cover_letters")
      .delete().eq("id", id).eq("firebase_uid", verified.uid);
    if (error) return NextResponse.json({ error: "Failed to delete cover letter." }, { status: 500 });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error deleting cover letter." }, { status: 500 });
  }
}
