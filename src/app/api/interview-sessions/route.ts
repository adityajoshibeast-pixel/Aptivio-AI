import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthVerificationError, verifyFirebaseToken } from "@/lib/server/verify-firebase-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getOwnedResume } from "@/lib/resume/ownership";
import { interviewSessionConfigSchema, interviewStatusSchema } from "@/lib/validations/interview";
import { isInterviewWriteRateLimited, readJsonBody, RequestBodyError } from "@/lib/interview/request";

const dateSchema = z.string().date();

export async function GET(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    const params = request.nextUrl.searchParams;
    const status = params.get("status");
    const from = params.get("from");
    const to = params.get("to");
    const q = (params.get("q") || "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().slice(0, 100);
    const limit = Number(params.get("limit") || "20");
    const offset = Number(params.get("offset") || "0");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
      return NextResponse.json({ error: "Invalid interview pagination." }, { status: 400 });
    }
    if (status && !interviewStatusSchema.safeParse(status).success) {
      return NextResponse.json({ error: "Invalid interview status." }, { status: 400 });
    }
    if ((from && !dateSchema.safeParse(from).success) || (to && !dateSchema.safeParse(to).success)) {
      return NextResponse.json({ error: "Dates must use YYYY-MM-DD format." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    let query = supabase.from("interview_sessions").select("*")
      .eq("firebase_uid", verified.uid).order("created_at", { ascending: false });
    if (status) query = query.eq("status", status);
    if (q) {
      const like = `%${q}%`;
      query = query.or(`job_title.ilike.${like},company_name.ilike.${like}`);
    }
    if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
    if (to) {
      const until = new Date(`${to}T00:00:00.000Z`);
      until.setUTCDate(until.getUTCDate() + 1);
      query = query.lt("created_at", until.toISOString());
    }
    const [
      sessionsResult,
      totalResult,
      completedResult,
      scoresResult,
    ] = await Promise.all([
      query.range(offset, offset + limit - 1),
      supabase.from("interview_sessions").select("id", { count: "exact", head: true }).eq("firebase_uid", verified.uid),
      supabase.from("interview_sessions").select("id", { count: "exact", head: true })
        .eq("firebase_uid", verified.uid).eq("status", "completed"),
      supabase.from("interview_sessions").select("overall_score")
        .eq("firebase_uid", verified.uid).eq("status", "completed").not("overall_score", "is", null)
        .range(0, 9999),
    ]);
    if (sessionsResult.error || totalResult.error || completedResult.error || scoresResult.error) {
      return NextResponse.json({ error: "Failed to load interview sessions." }, { status: 500 });
    }
    const scores = (scoresResult.data || [])
      .map((row) => Number(row.overall_score))
      .filter((score) => Number.isFinite(score));
    const averageScore = scores.length >= 2
      ? Number((scores.reduce((total, score) => total + score, 0) / scores.length).toFixed(1))
      : null;
    return NextResponse.json({
      sessions: sessionsResult.data || [],
      hasMore: (sessionsResult.data || []).length === limit,
      stats: {
        total: totalResult.count || 0,
        completed: completedResult.count || 0,
        averageScore,
        scoredSessions: scores.length,
      },
    });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error loading interview sessions." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const verified = await verifyFirebaseToken(request);
    if (isInterviewWriteRateLimited(verified.uid)) {
      return NextResponse.json({ error: "Too many changes. Please wait before trying again." }, { status: 429 });
    }
    const parsed = interviewSessionConfigSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Validation failed." }, { status: 400 });
    const supabase = getSupabaseAdmin();
    if (parsed.data.resumeId) {
      const { resume, error } = await getOwnedResume(verified.uid, parsed.data.resumeId);
      if (error) return NextResponse.json({ error: "Failed to verify selected resume." }, { status: 500 });
      if (!resume) return NextResponse.json({ error: "Selected resume not found." }, { status: 404 });
    }

    const userName = verified.name?.trim();
    const emailName = verified.email?.split("@")[0]?.trim();
    const fullName = userName && userName.length >= 2
      ? userName
      : emailName && emailName.length >= 2 ? emailName : "Aptivio Member";
    const email = verified.email?.trim() || `${verified.uid}@firebase.local`;
    const { error: profileError } = await supabase.from("user_profiles").upsert({
      firebase_uid: verified.uid,
      full_name: fullName,
      email,
      country: "",
      city: "",
    }, { onConflict: "firebase_uid", ignoreDuplicates: true });
    if (profileError) return NextResponse.json({ error: "Failed to prepare profile records." }, { status: 500 });

    const { data, error } = await supabase.from("interview_sessions").insert({
      firebase_uid: verified.uid,
      job_title: parsed.data.jobTitle,
      company_name: parsed.data.companyName || null,
      job_description: parsed.data.jobDescription || null,
      additional_instructions: parsed.data.additionalInstructions || null,
      interview_type: parsed.data.interviewType,
      difficulty: parsed.data.difficulty,
      question_count: parsed.data.questionCount,
      resume_id: parsed.data.resumeId || null,
      status: "draft",
    }).select("*").single();
    if (error) return NextResponse.json({ error: "Failed to create interview session." }, { status: 500 });
    return NextResponse.json({ session: data }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthVerificationError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Unexpected error creating interview session." }, { status: 500 });
  }
}
