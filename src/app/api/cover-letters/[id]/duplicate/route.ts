import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getOwnedCoverLetter } from "@/lib/cover-letter/ownership";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isCoverLetterWriteRateLimited } from "@/lib/cover-letter/request";

const idSchema = z.string().uuid("Invalid cover letter ID.");

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isCoverLetterWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid cover letter ID." }, { status: 400 });
    const { coverLetter, error } = await getOwnedCoverLetter(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load cover letter." }, { status: 500 });
    if (!coverLetter) return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    const { data, error: insertError } = await getSupabaseAdmin().from("cover_letters").insert({
      firebase_uid: verified.uid,
      title: `${coverLetter.title} (Copy)`.slice(0, 160),
      company_name: coverLetter.company_name,
      job_title: coverLetter.job_title,
      job_description: coverLetter.job_description,
      resume_id: coverLetter.resume_id,
      tone: coverLetter.tone,
      content: coverLetter.content,
      status: "draft",
    }).select("*").single();
    if (insertError) return NextResponse.json({ error: "Failed to duplicate cover letter." }, { status: 500 });
    return NextResponse.json({ coverLetter: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error duplicating cover letter." }, { status: 500 });
  }
}
