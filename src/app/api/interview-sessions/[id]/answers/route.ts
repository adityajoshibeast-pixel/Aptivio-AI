import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { isInterviewWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/interview/request";
import { submitInterviewAnswerSchema } from "@/lib/validations/interview";

const idSchema = z.string().uuid();

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error: sessionError } = await getOwnedInterviewSession(verified.uid, id);
    if (sessionError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status !== "in_progress") return NextResponse.json({ error: "This interview is not accepting answers." }, { status: 409 });

    const parsed = submitInterviewAnswerSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    const supabase = getSupabaseAdmin();
    const [{ data: question, error: questionError }, { data: answer, error: answerError }] = await Promise.all([
      supabase.from("interview_questions").select("id").eq("id", parsed.data.questionId).eq("session_id", id).maybeSingle(),
      supabase.from("interview_answers").select("*").eq("question_id", parsed.data.questionId).eq("session_id", id).maybeSingle(),
    ]);
    if (questionError || answerError) return NextResponse.json({ error: "Failed to load the answer record." }, { status: 500 });
    if (!question || !answer) return NextResponse.json({ error: "Question not found in this interview." }, { status: 404 });

    const changed = answer.answer_text !== parsed.data.answerText;
    const { data, error } = await supabase.from("interview_answers").update({
      answer_text: parsed.data.answerText,
      answered_at: new Date().toISOString(),
      ...(changed ? { evaluation: null, score: null } : {}),
    }).eq("id", answer.id).eq("session_id", id).select("*").single();
    if (error) return NextResponse.json({ error: "Failed to save interview answer." }, { status: 500 });
    return NextResponse.json({ answer: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error saving interview answer." }, { status: 500 });
  }
}
