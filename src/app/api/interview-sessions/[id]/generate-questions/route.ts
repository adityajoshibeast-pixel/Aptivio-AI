import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateInterviewQuestions } from "@/lib/interview/ai";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { assertEmptyRequestBody, isInterviewAiRateLimited, RequestBodyError } from "@/lib/interview/request";

const idSchema = z.string().uuid();

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewAiRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Interview AI request limit reached. Please wait before trying again." }, { status: 429 });
    }
    await assertEmptyRequestBody(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error } = await getOwnedInterviewSession(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load interview session." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status === "completed") return NextResponse.json({ error: "Completed sessions cannot generate questions." }, { status: 409 });

    const supabase = getSupabaseAdmin();
    const { data: existing, error: questionsError } = await supabase.from("interview_questions")
      .select("*").eq("session_id", id).order("question_order", { ascending: true });
    if (questionsError) return NextResponse.json({ error: "Failed to load existing questions." }, { status: 500 });
    const currentQuestions = existing || [];
    if (currentQuestions.length < session.question_count) {
      const generated = await generateInterviewQuestions(verified.uid, session, currentQuestions);
      const existingOrders = new Set(currentQuestions.map((question) => question.question_order));
      const missingOrders = Array.from({ length: session.question_count }, (_, index) => index + 1)
        .filter((order) => !existingOrders.has(order));
      const rows = generated.map((item, index) => ({
        session_id: id,
        question_text: item.questionText,
        question_type: item.questionType,
        question_order: missingOrders[index],
        evaluation_criteria: item.evaluationCriteria,
      }));
      const { error: insertError } = await supabase.from("interview_questions")
        .upsert(rows, { onConflict: "session_id,question_order", ignoreDuplicates: true });
      if (insertError) return NextResponse.json({ error: "Failed to save generated questions." }, { status: 500 });
    }

    const { data: questions, error: finalQuestionsError } = await supabase.from("interview_questions")
      .select("*").eq("session_id", id).order("question_order", { ascending: true });
    if (finalQuestionsError) return NextResponse.json({ error: "Failed to load generated questions." }, { status: 500 });
    if ((questions || []).length !== session.question_count) {
      return NextResponse.json({ error: "Question generation is incomplete. Retry to finish this session setup." }, { status: 409 });
    }

    const answerRows = (questions || []).map((question) => ({
      question_id: question.id,
      session_id: id,
      answer_text: "",
    }));
    const { error: answerError } = await supabase.from("interview_answers")
      .upsert(answerRows, { onConflict: "question_id", ignoreDuplicates: true });
    if (answerError) return NextResponse.json({ error: "Failed to initialize answer records." }, { status: 500 });

    const { error: updateError } = await supabase.from("interview_sessions").update({
      status: "in_progress",
      started_at: session.started_at || new Date().toISOString(),
    })
      .eq("id", id).eq("firebase_uid", verified.uid).neq("status", "completed");
    if (updateError) return NextResponse.json({ error: "Failed to start interview session." }, { status: 500 });
    return NextResponse.json({ questions, reused: currentQuestions.length === session.question_count });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "The selected resume is unavailable.") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json({ error: "Unable to generate interview questions. Your session is saved and can be retried." }, { status: 502 });
  }
}
