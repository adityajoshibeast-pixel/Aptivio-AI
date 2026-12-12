import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { evaluateInterviewAnswer } from "@/lib/interview/ai";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { isInterviewAiRateLimited, readJsonBody, RequestBodyError } from "@/lib/interview/request";
import {
  evaluateInterviewAnswerSchema,
  InterviewEvaluationResponseError,
  safeIssueReceivedType,
} from "@/lib/validations/interview";

const idSchema = z.string().uuid();

function formatValidationIssues(issues: Array<{
  code: string;
  path: Array<PropertyKey>;
  maximumLength?: number | null;
  expectedType?: string | null;
  receivedType?: string | null;
}>): string {
  return JSON.stringify(issues.map((issue) => ({
    path: issue.path.map(String).join(".") || "<root>",
    code: issue.code,
    maximumLength: issue.maximumLength ?? null,
    expectedType: issue.expectedType ?? null,
    receivedType: issue.receivedType ?? null,
  })));
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewAiRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Interview AI request limit reached. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error: sessionError } = await getOwnedInterviewSession(verified.uid, id);
    if (sessionError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status !== "in_progress") return NextResponse.json({ error: "This interview is not accepting evaluations." }, { status: 409 });

    const parsed = evaluateInterviewAnswerSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    const supabase = getSupabaseAdmin();
    const [{ data: question, error: questionError }, { data: answer, error: answerError }] = await Promise.all([
      supabase.from("interview_questions").select("*")
        .eq("id", parsed.data.questionId).eq("session_id", id).maybeSingle(),
      supabase.from("interview_answers").select("*")
        .eq("question_id", parsed.data.questionId).eq("session_id", id).maybeSingle(),
    ]);
    if (questionError || answerError) return NextResponse.json({ error: "Failed to load interview answer." }, { status: 500 });
    if (!question || !answer) return NextResponse.json({ error: "Question or answer not found in this interview." }, { status: 404 });
    if (!answer.answer_text.trim() || !answer.answered_at) {
      return NextResponse.json({ error: "Submit an answer before requesting feedback." }, { status: 400 });
    }
    if (answer.evaluation) return NextResponse.json({ evaluation: answer.evaluation, score: answer.score, reused: true });

    const evaluation = await evaluateInterviewAnswer(session, question, answer.answer_text);
    const { data: saved, error: saveError } = await supabase.from("interview_answers").update({
      evaluation,
      score: evaluation.overallScore,
    }).eq("id", answer.id)
      .eq("session_id", id)
      .eq("answer_text", answer.answer_text)
      .eq("answered_at", answer.answered_at)
      .is("evaluation", null)
      .select("evaluation,score").maybeSingle();
    if (saveError) return NextResponse.json({ error: "Failed to save interview feedback." }, { status: 500 });
    if (!saved) return NextResponse.json({ error: "The answer changed during evaluation. Submit it again to get current feedback." }, { status: 409 });
    return NextResponse.json({ evaluation: saved.evaluation, score: saved.score, reused: false });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof InterviewEvaluationResponseError) {
      console.error("[interview-evaluate] AI response validation failed", formatValidationIssues(error.issues));
    } else if (error instanceof z.ZodError) {
      console.error("[interview-evaluate] AI response validation failed", formatValidationIssues(error.issues.map((issue) => ({
        code: issue.code,
        path: issue.path,
        maximumLength: "maximum" in issue && typeof issue.maximum === "number"
          ? issue.maximum
          : null,
        expectedType: "expected" in issue && typeof issue.expected === "string"
          ? issue.expected
          : null,
        receivedType: safeIssueReceivedType(issue),
      }))));
    } else {
      console.error("[interview-evaluate] failed", error instanceof Error ? error.message : "Unknown error");
    }
    return NextResponse.json({ error: "Unable to evaluate this answer. Your answer is saved and can be evaluated again." }, { status: 502 });
  }
}
