import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedInterviewSession } from "@/lib/interview/ownership";
import { getOwnedResume } from "@/lib/resume/ownership";
import { isInterviewWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/interview/request";
import { updateInterviewSessionSchema } from "@/lib/validations/interview";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error } = await getOwnedInterviewSession(verified.uid, id);
    if (error) return NextResponse.json({ error: "Failed to load interview session." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });

    const supabase = getSupabaseAdmin();
    const [questionsResult, answersResult] = await Promise.all([
      supabase.from("interview_questions").select("*").eq("session_id", id).order("question_order", { ascending: true }),
      supabase.from("interview_answers").select("*").eq("session_id", id),
    ]);
    if (questionsResult.error || answersResult.error) {
      return NextResponse.json({ error: "Failed to load interview progress." }, { status: 500 });
    }
    const answersByQuestion = new Map((answersResult.data || []).map((answer) => [answer.question_id, answer]));
    const questions = (questionsResult.data || []).map((question) => ({
      ...question,
      answer: answersByQuestion.get(question.id) || null,
    }));
    return NextResponse.json({ session: { ...session, questions } });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading interview session." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error: lookupError } = await getOwnedInterviewSession(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    if (session.status !== "draft") return NextResponse.json({ error: "Only draft interview sessions can be edited." }, { status: 409 });
    const { count: questionCount, error: questionsError } = await getSupabaseAdmin()
      .from("interview_questions").select("id", { count: "exact", head: true }).eq("session_id", id);
    if (questionsError) return NextResponse.json({ error: "Failed to verify interview setup state." }, { status: 500 });
    if (questionCount) return NextResponse.json({ error: "A session with generated questions cannot change its setup." }, { status: 409 });

    const parsed = updateInterviewSessionSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    if (parsed.data.resumeId) {
      const { resume, error } = await getOwnedResume(verified.uid, parsed.data.resumeId);
      if (error) return NextResponse.json({ error: "Failed to verify selected resume." }, { status: 500 });
      if (!resume) return NextResponse.json({ error: "Selected resume not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.jobTitle !== undefined) updates.job_title = parsed.data.jobTitle;
    if (parsed.data.companyName !== undefined) updates.company_name = parsed.data.companyName || null;
    if (parsed.data.jobDescription !== undefined) updates.job_description = parsed.data.jobDescription || null;
    if (parsed.data.additionalInstructions !== undefined) updates.additional_instructions = parsed.data.additionalInstructions || null;
    if (parsed.data.interviewType !== undefined) updates.interview_type = parsed.data.interviewType;
    if (parsed.data.difficulty !== undefined) updates.difficulty = parsed.data.difficulty;
    if (parsed.data.questionCount !== undefined) updates.question_count = parsed.data.questionCount;
    if (parsed.data.resumeId !== undefined) updates.resume_id = parsed.data.resumeId;
    const { data, error } = await getSupabaseAdmin().from("interview_sessions").update(updates)
      .eq("id", id).eq("firebase_uid", verified.uid).eq("status", "draft").select("*").single();
    if (error) return NextResponse.json({ error: "Failed to update interview session." }, { status: 500 });
    return NextResponse.json({ session: data });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error updating interview session." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid interview session ID." }, { status: 400 });
    const { session, error: lookupError } = await getOwnedInterviewSession(verified.uid, id);
    if (lookupError) return NextResponse.json({ error: "Failed to verify interview ownership." }, { status: 500 });
    if (!session) return NextResponse.json({ error: "Interview session not found." }, { status: 404 });
    const { error } = await getSupabaseAdmin().from("interview_sessions")
      .delete().eq("id", id).eq("firebase_uid", verified.uid);
    if (error) return NextResponse.json({ error: "Failed to delete interview session." }, { status: 500 });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error deleting interview session." }, { status: 500 });
  }
}
