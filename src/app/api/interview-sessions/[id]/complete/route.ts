import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateInterviewReport } from "@/lib/interview/ai";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { assertEmptyRequestBody, isInterviewAiRateLimited, RequestBodyError } from "@/lib/interview/request";
import type { InterviewAnswerRecord, InterviewQuestionRecord } from "@/types";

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
    const { session, error: sessionError } = await getOwnedInterviewSession(verified.uid, id);
    if (sessionError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status === "completed" && session.final_report) {
      return NextResponse.json({ report: session.final_report, overallScore: session.overall_score, reused: true });
    }
    if (session.status !== "in_progress") return NextResponse.json({ error: "Start the interview before completing it." }, { status: 409 });

    const supabase = getSupabaseAdmin();
    const [{ data: questions, error: questionError }, { data: answers, error: answerError }] = await Promise.all([
      supabase.from("interview_questions").select("*").eq("session_id", id).order("question_order", { ascending: true }),
      supabase.from("interview_answers").select("*").eq("session_id", id).not("answered_at", "is", null),
    ]);
    if (questionError || answerError) return NextResponse.json({ error: "Failed to load interview results." }, { status: 500 });
    const answerByQuestion = new Map((answers || []).map((answer) => [answer.question_id, answer as InterviewAnswerRecord]));
    const answered = (questions || []).flatMap((question) => {
      const answer = answerByQuestion.get(question.id);
      return answer ? [{ question: question as InterviewQuestionRecord, answer }] : [];
    });
    if (!answered.length) return NextResponse.json({ error: "Submit at least one answer before completing this interview." }, { status: 400 });
    const unevaluated = answered.filter(({ answer }) => !answer.evaluation || answer.score === null)
      .map(({ question }) => question.question_order);
    if (unevaluated.length) {
      return NextResponse.json({
        error: "Evaluate each submitted answer before generating the final report.",
        questionOrders: unevaluated,
      }, { status: 409 });
    }

    const report = await generateInterviewReport(session, answered);
    const overallScore = report.overallPerformanceScore;
    const { data: updated, error: updateError } = await supabase.from("interview_sessions").update({
      status: "completed",
      overall_score: overallScore,
      final_report: report,
      completed_at: new Date().toISOString(),
    }).eq("id", id).eq("firebase_uid", verified.uid).eq("status", "in_progress")
      .select("id").maybeSingle();
    if (updateError) return NextResponse.json({ error: "Failed to save the final interview report." }, { status: 500 });
    if (!updated) {
      const { session: latest } = await getOwnedInterviewSession(verified.uid, id);
      if (latest?.status === "completed" && latest.final_report) {
        return NextResponse.json({ report: latest.final_report, overallScore: latest.overall_score, reused: true });
      }
      return NextResponse.json({ error: "Interview state changed while completing. Reload and try again." }, { status: 409 });
    }
    return NextResponse.json({ report, overallScore, reused: false });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unable to complete interview and generate the report. Your answers remain saved." }, { status: 502 });
  }
}
