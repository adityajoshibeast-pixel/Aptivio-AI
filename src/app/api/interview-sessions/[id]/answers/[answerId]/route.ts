import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { isInterviewWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/interview/request";
import { updateInterviewAnswerSchema } from "@/lib/validations/interview";

const idSchema = z.string().uuid();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; answerId: string }> }
) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id, answerId } = await context.params;
    if (!idSchema.safeParse(id).success || !idSchema.safeParse(answerId).success) {
      return NextResponse.json({ error: "Invalid interview session or answer ID." }, { status: 400 });
    }
    const { session, error: sessionError } = await getOwnedInterviewSession(verified.uid, id);
    if (sessionError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status !== "in_progress") return NextResponse.json({ error: "This interview is not accepting edits." }, { status: 409 });
    const parsed = updateInterviewAnswerSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });

    const supabase = getSupabaseAdmin();
    const { data: existing, error: lookupError } = await supabase.from("interview_answers").select("*")
      .eq("id", answerId).eq("session_id", id).maybeSingle();
    if (lookupError) return NextResponse.json({ error: "Failed to load interview answer." }, { status: 500 });
    if (!existing) return NextResponse.json({ error: "Interview answer not found." }, { status: 404 });
    if (existing.answer_text === parsed.data.answerText) return NextResponse.json({ answer: existing });

    const { data, error } = await supabase.from("interview_answers").update({
      answer_text: parsed.data.answerText,
      answered_at: null,
      evaluation: null,
      score: null,
    }).eq("id", answerId).eq("session_id", id)
      .eq("answer_text", existing.answer_text)
      .select("*").maybeSingle();
    if (error) return NextResponse.json({ error: "Failed to save interview answer draft." }, { status: 500 });
    if (!data) {
      const { data: latest, error: latestError } = await supabase.from("interview_answers").select("*")
        .eq("id", answerId).eq("session_id", id).maybeSingle();
      if (latestError) return NextResponse.json({ error: "Failed to verify current interview answer." }, { status: 500 });
      if (latest?.answer_text === parsed.data.answerText) return NextResponse.json({ answer: latest });
      return NextResponse.json({ error: "The answer changed during saving. Reload and try again." }, { status: 409 });
    }
    return NextResponse.json({ answer: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error saving interview answer draft." }, { status: 500 });
  }
}
